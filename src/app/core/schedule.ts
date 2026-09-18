/**
 * CPM 전방/후방 패스. 이 앱의 심장이고, 틀려도 조용히 틀리는 유일한 부분이다.
 *
 * 결과는 전부 파생값이라 저장하지 않는다. 문서가 바뀌면 다시 계산한다.
 */

import {
  advanceWorkdays,
  finishOf,
  nextWorkday,
  prevWorkday,
  retreatWorkdays,
  startOf,
  workdaySlack,
  type WorkCalendar,
} from "./calendar";
import { compareDates, maxDate, minDate, type PlainDate } from "./date";
import { calendarOf, type CairnDoc, type Link } from "./doc";

export interface ActivitySchedule {
  es: PlainDate;
  ef: PlainDate;
  ls: PlainDate;
  lf: PlainDate;
  /** 근무일 단위. 달력일로 재면 주말이 여유로 잡힌다. 음수면 이미 늦었다. */
  totalFloat: number;
  critical: boolean;
  /** 착수 실적이 있어 ES 가 계획이 아니라 사실인가. */
  started: boolean;
  /** 종료 실적이 있어 EF 가 사실인가. 끝난 활동은 임계경로에 오르지 않는다 — 더 늦을 수 없다. */
  finished: boolean;
}

export type ScheduleAlert =
  /** 순환 의존. 순서를 정할 수 없어 이 활동들은 일정에서 빠진다. */
  | { kind: "cycle"; activityIds: string[] }
  /** 최종 착수일이 오늘보다 앞이다 — 이미 늦었다. */
  | { kind: "late"; activityId: string; days: number }
  /** 최종 착수일이 곧 온다. */
  | { kind: "start-soon"; activityId: string; days: number };

export interface ScheduleResult {
  byId: Record<string, ActivitySchedule>;
  /** 위상 정렬 순서. 사이클에 걸린 활동은 빠져 있다. */
  order: string[];
  projectStart: PlainDate;
  projectFinish: PlainDate;
  /** 총여유 0 이하인 활동을 위상 순서대로. */
  criticalPath: string[];
  cycles: string[][];
  alerts: ScheduleAlert[];
}

export interface ScheduleOptions {
  today?: PlainDate;
  /** 최종 착수일이 이 근무일 수 안으로 들어오면 임박으로 본다. */
  startSoonWithin?: number;
}

/** 음수 간격(리드)도 받는다. 후행이 선행보다 먼저 시작해도 되는 관계를 표현할 수 있다. */
function shiftWorkdays(cal: WorkCalendar, date: PlainDate, steps: number): PlainDate {
  return steps >= 0 ? advanceWorkdays(cal, date, steps) : retreatWorkdays(cal, date, -steps);
}

function groupBy(links: Link[], key: "from" | "to"): Map<string, Link[]> {
  const map = new Map<string, Link[]>();
  for (const l of links) {
    const k = l[key];
    const bucket = map.get(k);
    if (bucket) bucket.push(l);
    else map.set(k, [l]);
  }
  return map;
}

/**
 * 순환 의존을 찾는다(Tarjan). 크기 2 이상인 강결합 요소가 곧 사이클이다.
 * 사이클을 못 찾으면 위상 정렬이 조용히 일부 노드를 빠뜨린 채 끝나므로 반드시 먼저 본다.
 */
export function findCycles(nodes: string[], links: Link[]): string[][] {
  const adjacency = new Map<string, string[]>();
  for (const n of nodes) adjacency.set(n, []);
  for (const l of links) adjacency.get(l.from)?.push(l.to);

  const index = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  let counter = 0;

  const visit = (v: string): void => {
    index.set(v, counter);
    lowlink.set(v, counter);
    counter++;
    stack.push(v);
    onStack.add(v);

    for (const w of adjacency.get(v) ?? []) {
      if (!index.has(w)) {
        visit(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, index.get(w)!));
      }
    }

    if (lowlink.get(v) === index.get(v)) {
      const component: string[] = [];
      for (;;) {
        const w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
        if (w === v) break;
      }
      if (component.length > 1) cycles.push(component.reverse());
    }
  };

  for (const n of nodes) if (!index.has(n)) visit(n);
  return cycles;
}

/** Kahn. 입력 순서를 유지해 같은 문서면 같은 순서가 나오게 한다. */
function topologicalOrder(nodes: string[], links: Link[]): string[] {
  const indegree = new Map<string, number>(nodes.map((n) => [n, 0]));
  const outgoing = groupBy(links, "from");
  for (const l of links) indegree.set(l.to, (indegree.get(l.to) ?? 0) + 1);

  const queue = nodes.filter((n) => indegree.get(n) === 0);
  const order: string[] = [];
  for (let head = 0; head < queue.length; head++) {
    const n = queue[head];
    order.push(n);
    for (const l of outgoing.get(n) ?? []) {
      const left = (indegree.get(l.to) ?? 0) - 1;
      indegree.set(l.to, left);
      if (left === 0) queue.push(l.to);
    }
  }
  return order;
}

export function schedule(doc: CairnDoc, options: ScheduleOptions = {}): ScheduleResult {
  const cal = calendarOf(doc);
  const startSoonWithin = options.startSoonWithin ?? 7;

  // 해당없음으로 결정된 항목은 일정에 넣지 않는다. 미결정은 아직 빠질지 모르므로 남긴다.
  const active = doc.activities.filter((a) => a.adoption !== "na");
  const activeIds = new Set(active.map((a) => a.id));
  const activityById = new Map(active.map((a) => [a.id, a]));
  const links = doc.links.filter((l) => activeIds.has(l.from) && activeIds.has(l.to));

  const cycles = findCycles([...activeIds], links);
  const stuck = new Set(cycles.flat());
  const schedulable = active.filter((a) => !stuck.has(a.id)).map((a) => a.id);
  const schedulableSet = new Set(schedulable);
  const dag = links.filter((l) => schedulableSet.has(l.from) && schedulableSet.has(l.to));

  const order = topologicalOrder(schedulable, dag);
  const incoming = groupBy(dag, "to");
  const outgoing = groupBy(dag, "from");

  const projectStart = nextWorkday(cal, doc.project.anchor.start);
  const es: Record<string, PlainDate> = {};
  const ef: Record<string, PlainDate> = {};

  // ── 전방 패스 ────────────────────────────────────────────────────────────
  for (const id of order) {
    const a = activityById.get(id)!;
    let start = projectStart;
    if (a.constraint?.type === "SNET") start = maxDate(start, a.constraint.date);

    // FF/SF는 착수가 아니라 종료를 제약한다. 먼저 모아 뒀다가 EF를 잡은 뒤에 적용한다.
    let earliestFinish: PlainDate | undefined;
    for (const l of incoming.get(id) ?? []) {
      switch (l.type) {
        case "FS":
          start = maxDate(start, shiftWorkdays(cal, ef[l.from], 1 + l.lag));
          break;
        case "SS":
          start = maxDate(start, shiftWorkdays(cal, es[l.from], l.lag));
          break;
        case "FF": {
          const bound = shiftWorkdays(cal, ef[l.from], l.lag);
          earliestFinish = earliestFinish ? maxDate(earliestFinish, bound) : bound;
          break;
        }
        case "SF": {
          const bound = shiftWorkdays(cal, es[l.from], l.lag);
          earliestFinish = earliestFinish ? maxDate(earliestFinish, bound) : bound;
          break;
        }
      }
    }

    // 실적은 계획을 덮는다. 착수 실적이 있으면 선행·제약·근무일 스냅을 보지 않는다 — 그 날 시작한 것은
    // 사실이다. 종료 실적이 있으면 그 날 끝난 것이고, 후행은 거기서 출발한다(`0001-actuals.md`).
    if (a.actualStart) {
      start = a.actualStart;
      let finish = a.actualFinish ?? finishOf(cal, start, a.duration, a.basis);
      // 진행 중인 활동의 FF/SF 는 남은 일의 종료를 여전히 제약한다. 착수는 되짚지 않는다 — 이미 시작했다.
      if (!a.actualFinish && earliestFinish && compareDates(earliestFinish, finish) > 0) finish = earliestFinish;
      es[id] = start;
      ef[id] = finish;
      continue;
    }

    start = nextWorkday(cal, start);
    let finish = finishOf(cal, start, a.duration, a.basis);
    if (earliestFinish && compareDates(earliestFinish, finish) > 0) {
      // 종료가 밀리면 착수도 되짚어 다시 잡는다. 한 번만 훑고 지나가면 틀린다.
      start = nextWorkday(cal, startOf(cal, earliestFinish, a.duration, a.basis));
      finish = maxDate(earliestFinish, finishOf(cal, start, a.duration, a.basis));
    }
    // 착수 실적 없이 종료 실적만 있는 경우 — 끝난 날은 사실이니 그 날로 둔다
    if (a.actualFinish) finish = a.actualFinish;
    es[id] = start;
    ef[id] = finish;
  }

  const projectFinish = order.length > 0 ? maxDate(...order.map((id) => ef[id])) : projectStart;

  // ── 후방 패스 ────────────────────────────────────────────────────────────
  const ls: Record<string, PlainDate> = {};
  const lf: Record<string, PlainDate> = {};

  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    const a = activityById.get(id)!;
    // 후행이 없는 활동은 프로젝트 종료일까지 늦출 수 있다. 목표일은 프로젝트가 아니라
    // 활동의 deadline으로 건다 — 프로젝트 전체에 걸면 뒤에 붙은 후속 작업이 전부 지연으로 잡힌다.
    //
    // deadline은 **조이기만 한다.** 계획 종료보다 늦은 목표일은 여유를 만들지 않는다.
    // 늘려주면 목표일이 넉넉한 순간 임계경로가 통째로 사라져서, 이 앱이 하려는 말
    // ("이게 밀리면 다 밀린다")이 바로 죽는다.
    let finish = a.deadline ? minDate(projectFinish, a.deadline) : projectFinish;
    let latestStart: PlainDate | undefined;

    for (const l of outgoing.get(id) ?? []) {
      switch (l.type) {
        case "FS":
          finish = minDate(finish, shiftWorkdays(cal, ls[l.to], -(1 + l.lag)));
          break;
        case "FF":
          finish = minDate(finish, shiftWorkdays(cal, lf[l.to], -l.lag));
          break;
        case "SS": {
          const bound = shiftWorkdays(cal, ls[l.to], -l.lag);
          latestStart = latestStart ? minDate(latestStart, bound) : bound;
          break;
        }
        case "SF": {
          const bound = shiftWorkdays(cal, lf[l.to], -l.lag);
          latestStart = latestStart ? minDate(latestStart, bound) : bound;
          break;
        }
      }
    }

    let start = startOf(cal, finish, a.duration, a.basis);
    if (latestStart && compareDates(latestStart, start) < 0) start = latestStart;
    start = prevWorkday(cal, start);
    ls[id] = start;
    lf[id] = finishOf(cal, start, a.duration, a.basis);
  }

  // ── 총여유 · 경보 ────────────────────────────────────────────────────────
  const byId: Record<string, ActivitySchedule> = {};
  const criticalPath: string[] = [];
  const alerts: ScheduleAlert[] = cycles.map((activityIds) => ({ kind: "cycle", activityIds }));

  for (const id of order) {
    const a = activityById.get(id)!;
    const started = Boolean(a.actualStart);
    const finished = Boolean(a.actualFinish);
    const totalFloat = workdaySlack(cal, es[id], ls[id]);
    // 끝난 활동은 더 늦을 수 없다 — 임계경로는 앞으로 남은 일의 경로다
    const critical = !finished && totalFloat <= 0;
    byId[id] = { es: es[id], ef: ef[id], ls: ls[id], lf: lf[id], totalFloat, critical, started, finished };
    if (critical) criticalPath.push(id);
  }

  const today = options.today;
  if (today) {
    for (const id of order) {
      const a = activityById.get(id)!;
      // 끝났거나 이미 시작한 활동에 "착수 기한"은 없다
      if (a.status === "done" || a.actualStart) continue;
      const slack = workdaySlack(cal, today, ls[id]);
      if (slack < 0) alerts.push({ kind: "late", activityId: id, days: -slack });
      else if (a.status === "todo" && slack <= startSoonWithin) {
        alerts.push({ kind: "start-soon", activityId: id, days: slack });
      }
    }
  }

  return { byId, order, projectStart, projectFinish, criticalPath, cycles, alerts };
}

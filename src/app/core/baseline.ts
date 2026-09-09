/**
 * 계획 기준선 — "그때 이렇게 하기로 했는데, 지금은 어떤가".
 *
 * **파생값이 아니라 입력을 얼린다**(`doc.Baseline` 주석 참조). 그래서 여기에는 새 일정 계산이
 * 한 줄도 없다 — 얼려 둔 입력으로 `schedule()` 을 한 번 더 돌려 지금과 견줄 뿐이다. 기준선과
 * 지금이 **같은 계산기**를 지나므로, 나오는 델타는 언제나 "입력이 달라진 만큼"이다.
 *
 * 밀림은 **근무일**로 센다. 총여유와 같은 단위여야 "3일 밀렸는데 여유가 2일"이 말이 된다.
 * 금요일에서 월요일로 간 것을 사흘이라 부르면 주말이 지연으로 잡힌다.
 */

import { workdaySlack } from "./calendar";
import type { PlainDate } from "./date";
import { calendarOf, type Baseline, type BaselineActivity, type CairnDoc } from "./doc";
import { schedule, type ScheduleResult } from "./schedule";

export interface CaptureOptions {
  savedAt: PlainDate;
  /** "계약 시점" 같은 이름. 비우면 날짜로 부른다. */
  label?: string;
}

/**
 * 지금 계획을 기준선으로 얼린다.
 *
 * **해당없음으로 접은 활동은 담지 않는다.** 그것들은 지금 일정에도 없다 — 담아 두면 나중에
 * 채택했을 때 "원래 있던 일"로 보여서, 새로 들어온 일이 델타에서 사라진다.
 */
export function captureBaseline(doc: CairnDoc, options: CaptureOptions): Baseline {
  const active = doc.activities.filter((a) => a.adoption !== "na");
  const ids = new Set(active.map((a) => a.id));

  const activities: BaselineActivity[] = active.map((a) => {
    const frozen: BaselineActivity = {
      id: a.id,
      name: a.name,
      phaseId: a.phaseId,
      kind: a.kind,
      duration: a.duration,
      basis: a.basis,
    };
    if (a.constraint) frozen.constraint = { ...a.constraint };
    if (a.deadline) frozen.deadline = a.deadline;
    return frozen;
  });

  const baseline: Baseline = {
    savedAt: options.savedAt,
    anchor: { ...doc.project.anchor },
    calendarId: doc.project.calendarId,
    calendars: doc.calendars.map((c) => ({ ...c })),
    activities,
    links: doc.links.filter((l) => ids.has(l.from) && ids.has(l.to)).map((l) => ({ ...l })),
  };
  const label = options.label?.trim();
  if (label) baseline.label = label;
  return baseline;
}

/**
 * 기준선을 `schedule()` 이 받을 수 있는 문서 모양으로 편다.
 *
 * **저장하거나 화면에 그리라고 만든 문서가 아니다** — 단계·템플릿·게이트는 일정 계산에
 * 쓰이지 않으므로 비워 둔다. 여기서 나온 문서를 `validate` 에 넣지 말 것.
 */
export function baselineDoc(baseline: Baseline): CairnDoc {
  return {
    schemaVersion: 0,
    project: {
      name: "기준선",
      anchor: baseline.anchor,
      calendarId: baseline.calendarId,
    },
    template: [],
    phases: [],
    activities: baseline.activities.map((a) => ({
      ...a,
      // 기준선에는 해당없음이 애초에 담기지 않는다. 전부 살아 있는 일이다.
      adoption: "adopted" as const,
      status: "todo" as const,
    })),
    links: baseline.links,
    gates: [],
    calendars: baseline.calendars,
  };
}

/** `kept` = 양쪽에 다 있다 · `added` = 기준선 뒤에 들어왔다 · `removed` = 기준선에 있었는데 빠졌다. */
export type BaselineChange = "kept" | "added" | "removed";

export interface BaselineDates {
  es: PlainDate;
  ef: PlainDate;
  duration: number;
}

export interface BaselineRow {
  activityId: string;
  /** 지금 이름. 활동이 빠졌으면 기준선의 이름. */
  name: string;
  phaseId: string;
  change: BaselineChange;
  /** 기준선에서 순환에 걸려 일정이 안 나온 활동은 비어 있다. */
  base?: BaselineDates;
  current?: BaselineDates;
  /** 근무일. 양수면 밀렸고 음수면 당겨졌다. 양쪽 날짜가 다 있을 때만 채운다. */
  startShift?: number;
  finishShift?: number;
  /** 기간 자체가 늘었는가(근무일이 아니라 기간 값의 차이). */
  durationShift?: number;
}

export interface BaselineDiff {
  /** 화면과 보고서가 이 기준선을 부르는 이름. 라벨이 없으면 날짜. */
  label: string;
  savedAt: PlainDate;
  rows: BaselineRow[];
  baselineFinish: PlainDate;
  finish: PlainDate;
  /** 프로젝트 종료가 며칠(근무일) 밀렸는가. */
  finishShift: number;
  slipped: number;
  pulled: number;
  added: number;
  removed: number;
}

/**
 * 기준선과 지금을 견준다.
 *
 * 밀림을 재는 캘린더는 **지금 문서의 것**이다. 근무일이 무엇인지는 오늘의 사정이고,
 * 기준선을 잡을 때의 달력으로 오늘의 지연을 세면 읽는 사람이 아는 달력과 어긋난다.
 */
export function compareToBaseline(
  doc: CairnDoc,
  baseline: Baseline,
  result: ScheduleResult,
): BaselineDiff {
  const cal = calendarOf(doc);
  const baseResult = schedule(baselineDoc(baseline));
  const baseById = new Map(baseline.activities.map((a) => [a.id, a]));
  const nowById = new Map(doc.activities.map((a) => [a.id, a]));

  const datesOf = (
    id: string,
    from: ScheduleResult,
    duration: number | undefined,
  ): BaselineDates | undefined => {
    const s = from.byId[id];
    if (!s || duration === undefined) return undefined;
    return { es: s.es, ef: s.ef, duration };
  };

  const rows: BaselineRow[] = [];

  for (const frozen of baseline.activities) {
    const now = nowById.get(frozen.id);
    // 해당없음으로 접힌 활동은 일정에서 빠진다 — 기준선 기준으로는 없어진 것과 같다.
    const live = now && now.adoption !== "na" ? now : undefined;
    const base = datesOf(frozen.id, baseResult, frozen.duration);
    const current = live ? datesOf(frozen.id, result, live.duration) : undefined;

    const row: BaselineRow = {
      activityId: frozen.id,
      name: live?.name ?? frozen.name,
      phaseId: live?.phaseId ?? frozen.phaseId,
      change: live ? "kept" : "removed",
    };
    if (base) row.base = base;
    if (current) row.current = current;
    if (base && current) {
      row.startShift = workdaySlack(cal, base.es, current.es);
      row.finishShift = workdaySlack(cal, base.ef, current.ef);
      row.durationShift = current.duration - base.duration;
    }
    rows.push(row);
  }

  for (const a of doc.activities) {
    if (baseById.has(a.id) || a.adoption === "na") continue;
    const row: BaselineRow = {
      activityId: a.id,
      name: a.name,
      phaseId: a.phaseId,
      change: "added",
    };
    const current = datesOf(a.id, result, a.duration);
    if (current) row.current = current;
    rows.push(row);
  }

  return {
    label: baseline.label ?? baseline.savedAt,
    savedAt: baseline.savedAt,
    rows,
    baselineFinish: baseResult.projectFinish,
    finish: result.projectFinish,
    finishShift: workdaySlack(cal, baseResult.projectFinish, result.projectFinish),
    slipped: rows.filter((r) => (r.finishShift ?? 0) > 0).length,
    pulled: rows.filter((r) => (r.finishShift ?? 0) < 0).length,
    added: rows.filter((r) => r.change === "added").length,
    removed: rows.filter((r) => r.change === "removed").length,
  };
}

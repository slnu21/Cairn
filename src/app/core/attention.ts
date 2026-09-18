/**
 * "지금 챙길 것" — 오늘 화면의 알맹이.
 *
 * 일정표는 전부 보여주지만 **무엇부터 봐야 하는지**는 말해 주지 않는다. 이 모듈이 그 순위를 정한다.
 * 순서는 고민의 결과다: 이미 늦은 것 → 놓치면 그대로 밀리는 긴 리드타임 → 곧 착수 →
 * 아직 결정하지 않은 것 → 게이트 조건.
 *
 * 순수 함수다. 화면은 이 목록을 그리기만 한다.
 */

import { workdaySlack } from "./calendar";
import type { CoverageResult } from "./coverage";
import { compareDates, type PlainDate } from "./date";
import { ADOPTION_LABEL, BASIS_LABEL, TERM } from "./labels";
import { calendarOf, type CairnDoc } from "./doc";
import type { ScheduleResult } from "./schedule";

export type AttentionKind = "late" | "long-lead" | "start-soon" | "undecided" | "gate";

/** 3 = 지금 봐야 한다 · 2 = 곧 · 1 = 알아만 둬라 */
export type Severity = 1 | 2 | 3;

export interface AttentionItem {
  kind: AttentionKind;
  severity: Severity;
  activityId?: string;
  templateItemId?: string;
  title: string;
  detail: string;
  /** 오른쪽에 크게 뜨는 값 */
  value: string;
  valueLabel: string;
  /** 정렬 보조 — 이 항목이 걸린 날짜. */
  at: PlainDate;
}

export interface AttentionInput {
  doc: CairnDoc;
  result: ScheduleResult;
  coverage: CoverageResult;
  today: PlainDate;
  /** 리드타임이 긴 항목을 "지금"으로 올리는 문턱(근무일). */
  leadUrgentWithin?: number;
  /** 게이트를 목록에 올리는 문턱(근무일). */
  gateWithin?: number;
}

const DEFAULT_LEAD_URGENT = 14;
const DEFAULT_GATE_WITHIN = 25;

export function attention(input: AttentionInput): AttentionItem[] {
  const { doc, result, coverage, today } = input;
  const leadUrgentWithin = input.leadUrgentWithin ?? DEFAULT_LEAD_URGENT;
  const gateWithin = input.gateWithin ?? DEFAULT_GATE_WITHIN;
  const cal = calendarOf(doc);
  const activityById = new Map(doc.activities.map((a) => [a.id, a]));

  const items: AttentionItem[] = [];
  /** 한 활동이 두 번 올라오지 않게 한다. 먼저 잡힌 쪽이 더 급한 쪽이다. */
  const claimed = new Set<string>();

  // ── 1. 이미 늦었다 ────────────────────────────────────────────────────
  for (const alert of result.alerts) {
    if (alert.kind !== "late") continue;
    const a = activityById.get(alert.activityId);
    const s = result.byId[alert.activityId];
    if (!a || !s) continue;
    claimed.add(a.id);
    items.push({
      kind: "late",
      severity: 3,
      activityId: a.id,
      title: `${a.name} — ${TERM.latestStart}을 넘겼다`,
      detail:
        s.totalFloat <= 0
          ? "여유가 없는 구간이라 늦은 만큼 그대로 종료일이 밀린다."
          : `여유 ${s.totalFloat}일을 이미 다 썼다.`,
      value: `${alert.days}일`,
      valueLabel: "지연",
      at: s.ls,
    });
  }

  // ── 2. 외부 리드타임 — 놓치면 그대로 밀린다 ────────────────────────────
  for (const a of doc.activities) {
    if (claimed.has(a.id) || a.basis !== "calendardays") continue;
    if (a.status === "done" || a.adoption === "na" || a.actualStart) continue;
    const s = result.byId[a.id];
    if (!s) continue;
    const slack = workdaySlack(cal, today, s.ls);
    if (slack < 0) continue; // 지연은 위에서 잡았다
    claimed.add(a.id);
    items.push({
      kind: "long-lead",
      severity: slack <= leadUrgentWithin ? 3 : 2,
      activityId: a.id,
      title: `${a.name} — 리드타임 ${a.duration} ${BASIS_LABEL.calendardays}`,
      detail: `${a.party ? `${a.party}가 ` : ""}주말에도 흐르는 구간이다. ${TERM.latestStart}을 넘기면 넘긴 만큼 그대로 밀린다.`,
      value: s.ls,
      valueLabel: TERM.latestStart,
      at: s.ls,
    });
  }

  // ── 3. 곧 착수해야 한다 ───────────────────────────────────────────────
  for (const alert of result.alerts) {
    if (alert.kind !== "start-soon" || claimed.has(alert.activityId)) continue;
    const a = activityById.get(alert.activityId);
    const s = result.byId[alert.activityId];
    if (!a || !s) continue;
    claimed.add(a.id);
    items.push({
      kind: "start-soon",
      severity: 2,
      activityId: a.id,
      title: `${a.name} — 곧 착수`,
      detail: s.critical
        ? `${TERM.criticalPath} 위에 있다. 하루 늦으면 종료일도 하루 밀린다.`
        : `여유 ${s.totalFloat}일.`,
      value: `${alert.days}일`,
      valueLabel: "착수까지",
      at: s.ls,
    });
  }

  // ── 4. 아직 결정하지 않았다 ───────────────────────────────────────────
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const earliestInPhase = new Map<string, PlainDate>();
  for (const a of doc.activities) {
    const s = result.byId[a.id];
    if (!s) continue;
    const current = earliestInPhase.get(a.phaseId);
    if (!current || compareDates(s.es, current) < 0) earliestInPhase.set(a.phaseId, s.es);
  }

  for (const row of coverage.rows) {
    if (row.state !== "undecided") continue;
    const s = row.activityId ? result.byId[row.activityId] : undefined;
    const at = s?.es ?? earliestInPhase.get(row.phaseId) ?? today;
    items.push({
      kind: "undecided",
      severity: 2,
      activityId: row.activityId,
      templateItemId: row.templateItemId,
      title: `${row.name} — ${ADOPTION_LABEL.adopted} 여부가 ${ADOPTION_LABEL.undecided}이다`,
      detail: row.instantiated
        ? `${phaseName.get(row.phaseId) ?? row.phaseId} 단계에 자리는 있으나 ${ADOPTION_LABEL.adopted} 여부가 비어 있다. ${ADOPTION_LABEL.na}이면 사유가 필요하다.`
        : `${phaseName.get(row.phaseId) ?? row.phaseId} 단계 항목인데 프로젝트에 아직 없다.`,
      value: at,
      valueLabel: "필요 시점",
      at,
    });
  }

  // ── 5. 게이트 조건 ────────────────────────────────────────────────────
  for (const gate of doc.gates) {
    const a = activityById.get(gate.activityId);
    const s = result.byId[gate.activityId];
    if (!a || !s) continue;
    const required = gate.criteria.filter((c) => c.required);
    const unmet = required.filter((c) => !c.done);
    if (unmet.length === 0) continue;
    const slack = workdaySlack(cal, today, s.ef);
    if (slack > gateWithin) continue;
    items.push({
      kind: "gate",
      severity: slack < 0 ? 3 : 2,
      activityId: a.id,
      title: `${a.name} 게이트 — 조건 ${required.length - unmet.length}/${required.length}`,
      detail: `남은 조건: ${unmet.map((c) => c.text).join(" · ")}`,
      value: `${unmet.length}건`,
      valueLabel: "미충족",
      at: s.ef,
    });
  }

  return items.sort(
    (x, y) => y.severity - x.severity || compareDates(x.at, y.at) || x.title.localeCompare(y.title),
  );
}

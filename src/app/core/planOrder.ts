/**
 * 사람이 읽는 활동 순서 — 표 탭 · 일정표 · CSV · 엑셀 WBS · 일정표 그림이 **모두 이것을 쓴다**.
 *
 * 예전엔 `schedule().order`(위상 정렬)를 그대로 보였다. 그건 "선행이 후행보다 앞"만 지키는 계산용
 * 순서라 단계가 뒤섞이고 날짜도 뒤집혔다(2026-11-30 사용자: "csv 정렬이 이상하다").
 *
 * 기준: **단계 순서 → 시작일(ES) → 종료일(EF) → 위상 순서**. 마지막 기준 덕에 같은 날 시작하는
 * 선행·후행(마일스톤과 그 다음 활동 등)은 여전히 선행이 먼저 온다.
 * 일정이 없는 활동(해당없음·순환에 걸린 것)은 지금처럼 뺀다.
 */

import type { CairnDoc, Phase } from "./doc";
import type { ScheduleResult } from "./schedule";

export interface PlanGroup {
  phase: Phase;
  /** 이 단계의 활동 id, 보일 순서대로. 비어 있는 단계는 목록에 없다. */
  ids: string[];
}

export function planGroups(doc: CairnDoc, result: ScheduleResult): PlanGroup[] {
  const topo = new Map(result.order.map((id, i) => [id, i]));
  const phaseOf = new Map(doc.activities.map((a) => [a.id, a.phaseId]));
  return [...doc.phases]
    .sort((a, b) => a.order - b.order)
    .map((phase) => ({
      phase,
      ids: result.order
        .filter((id) => phaseOf.get(id) === phase.id && result.byId[id])
        .sort((a, b) => {
          const sa = result.byId[a];
          const sb = result.byId[b];
          return sa.es.localeCompare(sb.es) || sa.ef.localeCompare(sb.ef) || topo.get(a)! - topo.get(b)!;
        }),
    }))
    .filter((g) => g.ids.length > 0);
}

/** `planGroups` 를 한 줄로 편 것. */
export function planOrder(doc: CairnDoc, result: ScheduleResult): string[] {
  return planGroups(doc, result).flatMap((g) => g.ids);
}

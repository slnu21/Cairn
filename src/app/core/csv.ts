/**
 * 일정 표를 CSV 로 — 계획을 앱 밖(엑셀·보고서)으로 가져가는 가장 짧은 길.
 *
 * 인쇄용 간트가 생기기 전까지 "상사에게 보여 줄 것"은 이것이다. 표 탭과 같은 순서·같은 값을
 * 내고, 라벨은 `labels` 사전에서 읽는다(화면과 종이가 갈라지지 않게).
 *
 * 엑셀이 한글을 깨지 않게 UTF-8 BOM 을 붙이고 줄 끝은 CRLF 로 둔다.
 */

import type { CairnDoc } from "./doc";
import { ADOPTION_LABEL, BASIS_LABEL, SCHEDULE_COLUMN, STATUS_LABEL, TERM } from "./labels";
import { planOrder } from "./planOrder";
import type { ScheduleResult } from "./schedule";

export const CSV_BOM = "﻿";

/** 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고 안의 따옴표는 두 번 쓴다. 수식으로 읽힐 첫 글자는 막는다. */
export function csvField(value: string | number | undefined): string {
  let s = value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s) && typeof value === "string") s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function scheduleCsv(doc: CairnDoc, result: ScheduleResult): string {
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const byId = new Map(doc.activities.map((a) => [a.id, a]));
  const header = [
    "단계",
    "활동",
    "결정",
    "상태",
    "기간",
    "단위",
    SCHEDULE_COLUMN.es.label,
    SCHEDULE_COLUMN.ef.label,
    TERM.latestStart,
    TERM.float,
    TERM.criticalPath,
    TERM.owner,
    TERM.party,
    TERM.actualStart,
    TERM.actualFinish,
  ];
  // 단계 → 시작일 순(`core/planOrder`). 예전엔 위상 정렬 그대로라 단계가 뒤섞였다
  const rows = planOrder(doc, result).flatMap((id) => {
    const a = byId.get(id);
    const s = result.byId[id];
    if (!a || !s) return [];
    return [
      [
        phaseName.get(a.phaseId) ?? a.phaseId,
        a.name,
        ADOPTION_LABEL[a.adoption],
        STATUS_LABEL[a.status],
        a.duration,
        BASIS_LABEL[a.basis],
        s.es,
        s.ef,
        s.ls,
        s.totalFloat,
        s.critical ? "예" : "",
        a.owner,
        a.party,
        a.actualStart,
        a.actualFinish,
      ],
    ];
  });
  return CSV_BOM + [header, ...rows].map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}

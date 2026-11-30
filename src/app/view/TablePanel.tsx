/**
 * 점검판. 흐름 지도가 답하는 "언제·무엇과 이어지나" 대신
 * "계산이 정확히 어떻게 나왔나"를 보여준다. 숫자를 눈으로 확인하는 자리다.
 */

import type { BaselineDiff } from "../core/baseline";
import type { CoverageResult } from "../core/coverage";
import { undecidedRows } from "../core/coverage";
import type { CairnDoc } from "../core/doc";
import { ADOPTION_LABEL, BASIS_LABEL, SCHEDULE_COLUMN, TERM } from "../core/labels";
import { planOrder } from "../core/planOrder";
import type { ScheduleResult } from "../core/schedule";
import { T } from "./theme";

export interface TablePanelProps {
  doc: CairnDoc;
  result: ScheduleResult;
  coverage: CoverageResult;
  /** 기준선을 잡아 두지 않았으면 `null` — 그때는 기준 칸이 아예 생기지 않는다. */
  diff: BaselineDiff | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** 밀림은 부호를 살린다. 0 은 색도 굵기도 주지 않는다 — 눈이 갈 이유가 없다. */
function shiftLabel(days: number): string {
  return days > 0 ? `+${days}` : String(days);
}

const cell: React.CSSProperties = {
  padding: "5px 10px",
  borderBottom: `1px solid ${T.ruleFaint}`,
  whiteSpace: "nowrap",
};

const head: React.CSSProperties = {
  ...cell,
  textAlign: "left",
  color: T.ink2,
  fontSize: 11.5,
  fontWeight: 600,
  borderBottom: `1px solid ${T.rule}`,
  background: T.surfaceAlt,
  position: "sticky",
  top: 0,
};

export function TablePanel({ doc, result, coverage, diff, selectedId, onSelect }: TablePanelProps) {
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const phaseColor = new Map(doc.phases.map((p) => [p.id, p.color]));
  const baseRow = new Map((diff?.rows ?? []).map((r) => [r.activityId, r]));
  // 실적이 하나라도 있어야 열을 낸다 — 계획 단계에서 빈 열 둘은 소음이다
  const hasActuals = doc.activities.some((a) => a.actualStart);

  return (
    <div style={{ overflow: "auto", height: "100%", padding: "16px 24px 40px", background: T.paper }}>
      {diff && (
        <div
          style={{
            display: "flex",
            gap: 14,
            alignItems: "baseline",
            flexWrap: "wrap",
            marginBottom: 12,
            padding: "9px 14px",
            background: T.surface,
            border: `1px solid ${T.rule}`,
            borderRadius: 7,
            fontSize: 12.5,
            color: T.ink2,
          }}
        >
          <span>
            {TERM.baseline} <b style={{ color: T.ink }}>{diff.label}</b>{" "}
            <span style={{ color: T.ink3 }}>({diff.savedAt})</span> 대비
          </span>
          <span>
            종료 {diff.baselineFinish} → <b style={{ color: T.ink }}>{diff.finish}</b>{" "}
            <b style={{ color: diff.finishShift > 0 ? T.critical : diff.finishShift < 0 ? T.ok : T.ink3 }}>
              {shiftLabel(diff.finishShift)}일
            </b>
          </span>
          <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>
            밀림 {diff.slipped} · 당김 {diff.pulled} · 추가 {diff.added} · 빠짐 {diff.removed}
          </span>
        </div>
      )}
      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, overflow: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={head}>단계</th>
              <th style={head}>활동</th>
              <th style={head}>기간</th>
              {(["es", "ef", "ls", "lf"] as const).map((k) => (
                <th key={k} style={head}>
                  {SCHEDULE_COLUMN[k].label} <small style={{ fontWeight: 400, color: T.ink3 }}>{SCHEDULE_COLUMN[k].code}</small>
                </th>
              ))}
              <th style={{ ...head, textAlign: "right" }} title={TERM.floatHint}>{TERM.float}</th>
              <th style={head} title={TERM.criticalPathHint}>임계</th>
              {hasActuals && <th style={head}>{TERM.actualStart}</th>}
              {hasActuals && <th style={head}>{TERM.actualFinish}</th>}
              {diff && <th style={head}>기준 착수</th>}
              {diff && <th style={head}>기준 종료</th>}
              {diff && <th style={{ ...head, textAlign: "right" }}>밀림</th>}
            </tr>
          </thead>
          <tbody>
            {planOrder(doc, result).map((id) => {
              const a = doc.activities.find((x) => x.id === id)!;
              const s = result.byId[id];
              const b = baseRow.get(id);
              return (
                <tr
                  key={id}
                  onClick={() => onSelect(id)}
                  style={{ cursor: "pointer", background: id === selectedId ? T.actBg : undefined }}
                >
                  <td style={{ ...cell, color: T.ink3 }}>
                    <span
                      style={{
                        display: "inline-block",
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        background: phaseColor.get(a.phaseId),
                        marginRight: 7,
                      }}
                    />
                    {phaseName.get(a.phaseId)}
                  </td>
                  <td style={{ ...cell, fontWeight: s.critical ? 600 : 400 }}>
                    {a.name}
                    {a.adoption === "undecided" && (
                      <span style={{ color: T.critical, marginLeft: 8, fontSize: 11 }}>{ADOPTION_LABEL.undecided}</span>
                    )}
                  </td>
                  <td style={{ ...cell, color: T.ink2 }}>
                    {a.duration}
                    {a.basis === "calendardays" ? ` ${BASIS_LABEL.calendardays}` : "일"}
                  </td>
                  <td style={cell}>{s.es}</td>
                  <td style={cell}>{s.ef}</td>
                  <td style={{ ...cell, color: T.ink2 }}>{s.ls}</td>
                  <td style={{ ...cell, color: T.ink2 }}>{s.lf}</td>
                  <td
                    style={{
                      ...cell,
                      textAlign: "right",
                      color: s.totalFloat < 0 ? T.critical : s.totalFloat === 0 ? T.ink : T.ink2,
                      fontWeight: s.totalFloat <= 0 ? 600 : 400,
                    }}
                  >
                    {s.totalFloat}
                  </td>
                  <td style={{ ...cell, color: T.critical }}>{s.critical ? "●" : ""}</td>
                  {hasActuals && <td style={{ ...cell, color: T.ink2 }}>{a.actualStart ?? ""}</td>}
                  {hasActuals && <td style={{ ...cell, color: T.ink2 }}>{a.actualFinish ?? ""}</td>}
                  {diff && <td style={{ ...cell, color: T.ink3 }}>{b?.base?.es ?? "—"}</td>}
                  {diff && <td style={{ ...cell, color: T.ink3 }}>{b?.base?.ef ?? "—"}</td>}
                  {diff && (
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        color:
                          b?.change === "added"
                            ? T.ink3
                            : (b?.finishShift ?? 0) > 0
                              ? T.critical
                              : (b?.finishShift ?? 0) < 0
                                ? T.ok
                                : T.ink3,
                        fontWeight: (b?.finishShift ?? 0) !== 0 ? 600 : 400,
                      }}
                    >
                      {b?.change === "added"
                        ? "추가"
                        : b?.finishShift === undefined
                          ? "—"
                          : shiftLabel(b.finishShift)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {diff && diff.removed > 0 && (
        <>
          <h2 style={{ fontSize: 13, margin: "18px 0 8px", color: T.ink2 }}>
            {TERM.baseline}에는 있었는데 지금 일정에 없는 활동{" "}
            <span style={{ color: T.ink3, fontWeight: 400 }}>
              지웠거나 {ADOPTION_LABEL.na}으로 접었다 — 빠진 것도 델타다
            </span>
          </h2>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: T.ink2 }}>
            {diff.rows
              .filter((r) => r.change === "removed")
              .map((r) => (
                <li key={r.activityId}>
                  <b style={{ color: T.ink }}>{r.name}</b> — {phaseName.get(r.phaseId) ?? r.phaseId} ·{" "}
                  기준 {r.base?.es ?? "—"} ~ {r.base?.ef ?? "—"}
                </li>
              ))}
          </ul>
        </>
      )}

      <h2 style={{ fontSize: 13, margin: "18px 0 8px", color: T.ink2 }}>
        결정하지 않은 항목{" "}
        <span style={{ color: T.ink3, fontWeight: 400 }}>
          {ADOPTION_LABEL.adopted}하거나 {ADOPTION_LABEL.na} 사유를 남길 때까지 사라지지 않는다
        </span>
      </h2>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: T.ink2 }}>
        {undecidedRows(coverage).map((row) => (
          <li key={row.templateItemId}>
            <b style={{ color: T.ink }}>{row.name}</b> — {phaseName.get(row.phaseId)} ·{" "}
            {row.instantiated ? `활동은 있으나 ${ADOPTION_LABEL.adopted} 여부 ${ADOPTION_LABEL.undecided}` : "프로젝트에 아직 없음"}
          </li>
        ))}
      </ul>
    </div>
  );
}

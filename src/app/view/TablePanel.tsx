/**
 * 점검판. 흐름 지도가 답하는 "언제·무엇과 이어지나" 대신
 * "계산이 정확히 어떻게 나왔나"를 보여준다. 숫자를 눈으로 확인하는 자리다.
 */

import type { CoverageResult } from "../core/coverage";
import { undecidedRows } from "../core/coverage";
import type { CairnDoc } from "../core/doc";
import type { ScheduleResult } from "../core/schedule";
import { T } from "./theme";

export interface TablePanelProps {
  doc: CairnDoc;
  result: ScheduleResult;
  coverage: CoverageResult;
  selectedId: string | null;
  onSelect: (id: string) => void;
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

export function TablePanel({ doc, result, coverage, selectedId, onSelect }: TablePanelProps) {
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const phaseColor = new Map(doc.phases.map((p) => [p.id, p.color]));

  return (
    <div style={{ overflow: "auto", height: "100%", padding: "16px 24px 40px", background: T.paper }}>
      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, overflow: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={head}>단계</th>
              <th style={head}>활동</th>
              <th style={head}>기간</th>
              <th style={head}>ES</th>
              <th style={head}>EF</th>
              <th style={head}>LS</th>
              <th style={head}>LF</th>
              <th style={{ ...head, textAlign: "right" }}>총여유</th>
              <th style={head}>임계</th>
            </tr>
          </thead>
          <tbody>
            {result.order.map((id) => {
              const a = doc.activities.find((x) => x.id === id)!;
              const s = result.byId[id];
              return (
                <tr
                  key={id}
                  onClick={() => onSelect(id)}
                  style={{ cursor: "pointer", background: id === selectedId ? "#F4F8FD" : undefined }}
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
                      <span style={{ color: T.critical, marginLeft: 8, fontSize: 11 }}>미결정</span>
                    )}
                  </td>
                  <td style={{ ...cell, color: T.ink2 }}>
                    {a.duration}
                    {a.basis === "calendardays" ? "일(달력)" : "일"}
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
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: 13, margin: "18px 0 8px", color: T.ink2 }}>
        결정하지 않은 항목{" "}
        <span style={{ color: T.ink3, fontWeight: 400 }}>
          채택하거나 제외 사유를 남길 때까지 사라지지 않는다
        </span>
      </h2>
      <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: T.ink2 }}>
        {undecidedRows(coverage).map((row) => (
          <li key={row.templateItemId}>
            <b style={{ color: T.ink }}>{row.name}</b> — {phaseName.get(row.phaseId)} ·{" "}
            {row.instantiated ? "활동은 있으나 채택 여부 미정" : "프로젝트에 아직 없음"}
          </li>
        ))}
      </ul>
    </div>
  );
}

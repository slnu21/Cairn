/**
 * 선택한 활동의 상세. 흐름 지도가 답하지 못하는 것 — 왜 이 날짜인가, 무엇이 걸려 있나 —
 * 을 여기서 답한다.
 */

import type { CairnDoc } from "../../core/doc";
import type { ScheduleResult } from "../../core/schedule";
import { T } from "../theme";

export interface InspectorProps {
  doc: CairnDoc;
  result: ScheduleResult;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const label: React.CSSProperties = { color: T.ink3 };
const chainButton: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  textAlign: "left",
  width: "100%",
  padding: "5px 8px",
  border: `1px solid ${T.ruleSoft}`,
  borderRadius: 5,
  background: T.surface,
  font: "inherit",
  fontSize: 12.5,
  cursor: "pointer",
};

export function Inspector({ doc, result, selectedId, onSelect }: InspectorProps) {
  const activity = selectedId ? doc.activities.find((a) => a.id === selectedId) : undefined;
  const s = selectedId ? result.byId[selectedId] : undefined;

  if (!activity || !s) {
    return (
      <aside style={shell}>
        <p style={{ color: T.ink3, fontSize: 12.5, margin: 0 }}>
          활동을 고르면 왜 그 날짜인지, 무엇이 걸려 있는지 보여줍니다.
        </p>
      </aside>
    );
  }

  const phase = doc.phases.find((p) => p.id === activity.phaseId);
  const color = new Map(doc.phases.map((p) => [p.id, p.color]));
  const predecessors = doc.links.filter((l) => l.to === activity.id);
  const successors = doc.links.filter((l) => l.from === activity.id);
  const gate = doc.gates.find((g) => g.activityId === activity.id);

  const statusText = { todo: "대기", doing: "진행 중", blocked: "막힘", done: "완료" }[activity.status];
  const undecided = activity.adoption === "undecided";

  const chain = (links: typeof predecessors, key: "from" | "to") =>
    links.length === 0 ? (
      <div style={{ color: T.ink3, fontSize: 12 }}>없음</div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {links.map((l) => {
          const other = doc.activities.find((a) => a.id === l[key]);
          const os = result.byId[l[key]];
          if (!other) return null;
          return (
            <button key={l.id} style={chainButton} onClick={() => onSelect(other.id)}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: color.get(other.phaseId),
                  flex: "0 0 6px",
                }}
              />
              {other.name}
              <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11 }}>
                {l.type !== "FS" || l.lag !== 0 ? `${l.type}${l.lag ? `+${l.lag}` : ""}` : ""}
                {os ? ` ${os.es.slice(5)}` : ""}
              </span>
            </button>
          );
        })}
      </div>
    );

  return (
    <aside style={shell}>
      <h3 style={{ margin: "0 0 2px", fontSize: 15, letterSpacing: "-0.015em" }}>{activity.name}</h3>
      <div style={{ fontSize: 11.5, color: T.ink3, marginBottom: 14 }}>
        {phase?.name} · {activity.id}
      </div>

      <dl style={{ display: "grid", gridTemplateColumns: "78px 1fr", gap: "5px 10px", fontSize: 12.5, margin: "0 0 16px" }}>
        <dt style={label}>상태</dt>
        <dd style={{ margin: 0, fontWeight: 600, color: undecided ? T.critical : activity.status === "done" ? T.ok : T.ink }}>
          {undecided ? "미결정" : statusText}
        </dd>

        <dt style={label}>기간</dt>
        <dd style={{ margin: 0 }}>
          {s.es} – {s.ef}{" "}
          <span style={{ color: T.ink3 }}>
            ({activity.duration}일{activity.basis === "calendardays" ? ", 달력" : ""})
          </span>
        </dd>

        <dt style={label}>{activity.party ? "수행 업체" : "담당"}</dt>
        <dd style={{ margin: 0 }}>{activity.party ?? activity.owner ?? "—"}</dd>

        <dt style={label}>총여유</dt>
        <dd style={{ margin: 0, color: s.totalFloat <= 0 ? T.critical : T.ink, fontWeight: s.totalFloat <= 0 ? 600 : 400 }}>
          {s.totalFloat < 0
            ? `${-s.totalFloat}일 초과 — 이미 늦었다`
            : s.totalFloat === 0
              ? "0일 · 임계경로"
              : `${s.totalFloat}일`}
        </dd>

        <dt style={label}>최종 착수일</dt>
        <dd style={{ margin: 0 }}>{s.ls}</dd>
      </dl>

      {undecided && (
        <div style={note(T.critical, "#FCF3F1", "#E8C9C4")}>
          <b>결정이 필요하다</b>
          <br />
          채택하거나 제외 사유를 남길 때까지 이 항목은 계속 남습니다.
        </div>
      )}

      {activity.notes && !undecided && (
        <div style={note(T.warn, T.surfaceAlt, T.ruleSoft)}>
          <b>확인 필요</b>
          <br />
          {activity.notes}
        </div>
      )}

      <h4 style={heading}>선행 ({predecessors.length})</h4>
      {chain(predecessors, "from")}

      <h4 style={heading}>후행 ({successors.length})</h4>
      {chain(successors, "to")}

      {activity.deliverables && activity.deliverables.length > 0 && (
        <>
          <h4 style={heading}>산출물</h4>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 12.5 }}>
            {activity.deliverables.map((d) => (
              <li key={d.name} style={{ padding: "4px 0", borderBottom: `1px solid ${T.ruleFaint}`, color: d.done ? T.ink2 : T.ink }}>
                {d.done ? "✓ " : "□ "}
                {d.name}
              </li>
            ))}
          </ul>
        </>
      )}

      {gate && (
        <>
          <h4 style={heading}>
            게이트 통과 조건 ({gate.criteria.filter((c) => c.done).length}/{gate.criteria.length})
          </h4>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 12.5 }}>
            {gate.criteria.map((c) => (
              <li key={c.text} style={{ padding: "4px 0", borderBottom: `1px solid ${T.ruleFaint}`, color: c.done ? T.ink2 : T.ink }}>
                {c.done ? "✓ " : "□ "}
                {c.text}
                {c.required && !c.done && <span style={{ color: T.critical, fontSize: 11 }}> 필수</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}

const shell: React.CSSProperties = {
  background: T.surface,
  borderLeft: `1px solid ${T.rule}`,
  overflow: "auto",
  padding: "16px 18px 40px",
  height: "100%",
};

const heading: React.CSSProperties = {
  margin: "16px 0 7px",
  fontSize: 12,
  color: T.ink2,
  fontWeight: 600,
};

const note = (color: string, background: string, border: string): React.CSSProperties => ({
  background,
  border: `1px solid ${border}`,
  borderLeft: `3px solid ${color}`,
  borderRadius: "0 5px 5px 0",
  padding: "9px 11px",
  fontSize: 12.5,
  color: T.ink2,
  marginTop: 14,
});

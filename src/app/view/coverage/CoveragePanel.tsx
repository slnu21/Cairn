/**
 * 점검 — 이 앱의 주장이 화면이 되는 자리.
 *
 * 템플릿 항목은 **채택**하거나 **해당없음(사유 필수)**으로 명시해야 하고, 둘 중 아무것도
 * 아니면 `미결정`으로 남는다. 여기서 처음으로 그 결정을 바꿀 수 있다.
 *
 * 문서를 바꾸는 규칙은 전부 `core/decisions` 에 있다. 여기서는 부르기만 한다.
 */

import { Fragment, useState } from "react";
import type { CoverageResult, TemplateItem } from "../../core/coverage";
import { allGateStatuses, instantiateTemplateItem, setAdoption, setGateCriterion } from "../../core/decisions";
import type { Adoption, CairnDoc } from "../../core/doc";
import { addPhase, movePhase, removePhase, updatePhase } from "../../core/edit";
import { T } from "../theme";

export interface CoveragePanelProps {
  doc: CairnDoc;
  template: readonly TemplateItem[];
  coverage: CoverageResult;
  /** `mergeKey` 를 주면 같은 칸을 이어 고치는 동안 되돌리기 한 걸음으로 합쳐진다. */
  onChange: (next: CairnDoc, mergeKey?: string) => void;
  onSelect: (activityId: string) => void;
}

const cell: React.CSSProperties = {
  padding: "8px 12px",
  borderBottom: `1px solid ${T.ruleFaint}`,
  verticalAlign: "top",
};

const headCell: React.CSSProperties = {
  ...cell,
  textAlign: "left",
  fontWeight: 600,
  color: T.ink2,
  fontSize: 11.5,
  borderBottom: `1px solid ${T.rule}`,
  background: T.surfaceAlt,
  position: "sticky",
  top: 0,
};

const pill = (state: Adoption): React.CSSProperties => ({
  display: "inline-block",
  padding: "1.5px 8px",
  borderRadius: 20,
  fontSize: 11,
  border: "1px solid",
  ...(state === "adopted"
    ? { color: T.ok, borderColor: "#BEDCC9", background: "#F1F8F4" }
    : state === "na"
      ? { color: T.ink3, borderColor: T.rule, background: T.surfaceAlt }
      : { color: T.critical, borderColor: "#E8C9C4", background: "#FCF3F1", fontWeight: 600 }),
});

const choice = (active: boolean): React.CSSProperties => ({
  border: `1px solid ${active ? "#2B5FA8" : T.rule}`,
  background: active ? "#2B5FA8" : T.surface,
  color: active ? "#fff" : T.ink2,
  padding: "2px 8px",
  fontSize: 11.5,
  font: "inherit",
  fontWeight: active ? 600 : 400,
  cursor: "pointer",
});

export function CoveragePanel({ doc, template, coverage, onChange, onSelect }: CoveragePanelProps) {
  const [asking, setAsking] = useState<{ templateItemId: string; reason: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const templateById = new Map(template.map((t) => [t.id, t]));
  const gates = allGateStatuses(doc);

  const apply = (fn: () => CairnDoc, mergeKey?: string) => {
    try {
      onChange(fn(), mergeKey);
      setError(null);
      setAsking(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const decide = (row: CoverageResult["rows"][number], adoption: Adoption, reason?: string) => {
    const item = templateById.get(row.templateItemId);
    if (!item) return;
    apply(() =>
      row.activityId
        ? setAdoption(doc, row.activityId, adoption, reason)
        : instantiateTemplateItem(doc, item, { adoption, naReason: reason }),
    );
  };

  const byPhase = doc.phases
    .map((phase) => ({ phase, rows: coverage.rows.filter((r) => r.phaseId === phase.id) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div style={{ overflow: "auto", height: "100%", padding: 20, background: T.paper }}>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 14px" }}>
        템플릿이 정의한 항목은 <b style={{ color: T.ink }}>채택</b> 또는{" "}
        <b style={{ color: T.ink }}>해당없음(사유 필수)</b> 중 하나로 반드시 결정해야 합니다.
        결정하지 않은 항목은 조용히 사라지지 않고 <b style={{ color: T.critical }}>미결정</b>으로
        남아 계속 눈에 띕니다.
      </p>

      {error && (
        <div
          style={{
            margin: "0 0 12px",
            padding: "8px 12px",
            borderRadius: 6,
            fontSize: 12.5,
            background: "#FCF3F1",
            border: "1px solid #E8C9C4",
            color: T.critical,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 26, padding: "13px 16px", borderBottom: `1px solid ${T.ruleSoft}`, alignItems: "baseline" }}>
          <span>
            <b style={{ fontSize: 19, letterSpacing: "-0.02em" }}>{coverage.adopted}</b>
            <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>채택</span>
          </span>
          <span>
            <b style={{ fontSize: 19, letterSpacing: "-0.02em" }}>{coverage.na}</b>
            <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>해당없음</span>
          </span>
          <span>
            <b style={{ fontSize: 19, letterSpacing: "-0.02em", color: coverage.undecided > 0 ? T.critical : T.ink }}>
              {coverage.undecided}
            </b>
            <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>미결정</span>
          </span>
          <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>
            {doc.project.templateRef ? `템플릿 ${doc.project.templateRef.id} v${doc.project.templateRef.version} · ` : ""}
            {coverage.total}개 항목
          </span>
        </div>

        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={{ ...headCell, width: "30%" }}>템플릿 항목</th>
              <th style={{ ...headCell, width: "20%" }}>결정</th>
              <th style={{ ...headCell, width: "12%" }}>구분</th>
              <th style={headCell}>사유 · 비고</th>
            </tr>
          </thead>
          <tbody>
            {byPhase.map(({ phase, rows }) => (
              <Fragment key={phase.id}>
                <tr>
                  <td colSpan={4} style={{ ...cell, background: T.surfaceAlt, fontWeight: 600, fontSize: 12, padding: "6px 12px" }}>
                    <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: phase.color, marginRight: 7 }} />
                    {phase.name}
                  </td>
                </tr>
                {rows.map((row) => {
                  const isAsking = asking?.templateItemId === row.templateItemId;
                  return (
                    <tr key={row.templateItemId}>
                      <td style={cell}>
                        {row.activityId ? (
                          <button
                            onClick={() => onSelect(row.activityId!)}
                            style={{ border: "none", background: "none", font: "inherit", padding: 0, cursor: "pointer", textAlign: "left" }}
                          >
                            {row.name}
                          </button>
                        ) : (
                          row.name
                        )}
                        {!row.instantiated && (
                          <span style={{ color: T.ink3, fontSize: 11, marginLeft: 7 }}>프로젝트에 없음</span>
                        )}
                      </td>

                      <td style={cell}>
                        <span style={{ display: "flex", gap: 0 }}>
                          <button
                            style={{ ...choice(row.state === "adopted"), borderRadius: "5px 0 0 5px" }}
                            onClick={() => decide(row, "adopted")}
                          >
                            채택
                          </button>
                          <button
                            style={{ ...choice(row.state === "na"), borderLeft: "none", borderRight: "none", borderRadius: 0 }}
                            onClick={() =>
                              setAsking({ templateItemId: row.templateItemId, reason: row.naReason ?? "" })
                            }
                          >
                            해당없음
                          </button>
                          <button
                            style={{ ...choice(row.state === "undecided"), borderRadius: "0 5px 5px 0" }}
                            onClick={() => row.activityId && decide(row, "undecided")}
                            disabled={!row.activityId}
                            title={row.activityId ? "" : "프로젝트에 없는 항목은 이미 미결정입니다"}
                          >
                            미결정
                          </button>
                        </span>
                        {isAsking && (
                          <span style={{ display: "flex", gap: 6, marginTop: 6 }}>
                            <input
                              autoFocus
                              value={asking.reason}
                              placeholder="왜 해당없음인가"
                              onChange={(e) => setAsking({ ...asking, reason: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") decide(row, "na", asking.reason);
                                if (e.key === "Escape") setAsking(null);
                              }}
                              style={{ flex: 1, minWidth: 0, border: `1px solid ${T.rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit", fontSize: 12 }}
                            />
                            <button
                              onClick={() => decide(row, "na", asking.reason)}
                              style={{ ...choice(false), borderRadius: 5 }}
                            >
                              확인
                            </button>
                          </span>
                        )}
                      </td>

                      <td style={{ ...cell, color: T.ink3, fontSize: 11.5 }}>
                        {{ required: "필수", recommended: "권장", conditional: "조건부" }[row.requirement]}
                      </td>

                      <td style={{ ...cell, color: T.ink2 }}>
                        {row.state === "na" && row.naReason}
                        {row.state === "undecided" && (
                          <span style={pill("undecided")}>결정 필요</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: 14, margin: "0 0 4px", letterSpacing: "-0.015em" }}>단계</h2>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 12px" }}>
        프로젝트의 뼈대입니다. 순서를 바꾸면 흐름 지도와 타임라인의 띠 순서가 함께 바뀝니다.
        활동이나 템플릿 항목이 남아 있는 단계는 지울 수 없습니다 — 조용히 잃지 않게.
      </p>

      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, marginBottom: 18 }}>
        {[...doc.phases]
          .sort((a, b) => a.order - b.order)
          .map((phase, i, sorted) => {
            const activityCount = doc.activities.filter((a) => a.phaseId === phase.id).length;
            const itemCount = doc.template.filter((t) => t.phaseId === phase.id).length;
            return (
              <div
                key={phase.id}
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  padding: "8px 14px",
                  borderBottom: i === sorted.length - 1 ? "none" : `1px solid ${T.ruleFaint}`,
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: 2, background: phase.color, flex: "0 0 10px" }} />
                <input
                  value={phase.name}
                  onChange={(e) => apply(() => updatePhase(doc, phase.id, { name: e.target.value }), `phase:${phase.id}`)}
                  style={{
                    border: `1px solid transparent`,
                    borderRadius: 5,
                    padding: "3px 6px",
                    font: "inherit",
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: "transparent",
                    color: T.ink,
                    width: 220,
                  }}
                  onFocus={(e) => (e.target.style.borderColor = T.rule)}
                  onBlur={(e) => (e.target.style.borderColor = "transparent")}
                />
                <span style={{ color: T.ink3, fontSize: 11.5 }}>
                  활동 {activityCount} · 템플릿 항목 {itemCount}
                </span>
                <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                  <button
                    style={{ ...choice(false), borderRadius: 5 }}
                    onClick={() => apply(() => movePhase(doc, phase.id, "up"))}
                    disabled={i === 0}
                    title="위로"
                  >
                    ↑
                  </button>
                  <button
                    style={{ ...choice(false), borderRadius: 5 }}
                    onClick={() => apply(() => movePhase(doc, phase.id, "down"))}
                    disabled={i === sorted.length - 1}
                    title="아래로"
                  >
                    ↓
                  </button>
                  <button
                    style={{ ...choice(false), borderRadius: 5, color: T.critical }}
                    onClick={() => apply(() => removePhase(doc, phase.id))}
                    title="단계 삭제"
                  >
                    삭제
                  </button>
                </span>
              </div>
            );
          })}
        <div style={{ padding: "8px 14px", borderTop: `1px solid ${T.ruleSoft}` }}>
          <button style={{ ...choice(false), borderRadius: 5 }} onClick={() => apply(() => addPhase(doc).doc)}>
            + 단계 추가
          </button>
        </div>
      </div>

      <h2 style={{ fontSize: 14, margin: "0 0 4px", letterSpacing: "-0.015em" }}>게이트</h2>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 12px" }}>
        조건을 다 채우지 않아도 <b style={{ color: T.ink }}>막지는 않습니다</b>. 실무에서는 조건을
        다 못 채운 채 진행하는 일이 실제로 생기고, 막으면 사람이 조건을 가짜로 체크해
        기록 자체를 못 믿게 되기 때문입니다. 대신 미충족 상태는 여기와 오늘 화면에 계속 남습니다.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
        {gates.map((status) => {
          const activity = doc.activities.find((a) => a.id === status.activityId);
          const gate = doc.gates.find((g) => g.activityId === status.activityId)!;
          return (
            <section
              key={status.activityId}
              style={{
                background: T.surface,
                border: `1px solid ${status.passable ? T.rule : "#E8C9C4"}`,
                borderRadius: 7,
              }}
            >
              <header style={{ padding: "11px 14px 9px", borderBottom: `1px solid ${T.ruleSoft}`, display: "flex", gap: 10, alignItems: "center" }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    transform: "rotate(45deg)",
                    border: `1.6px solid ${status.passable ? T.ok : T.critical}`,
                    background: status.passable ? T.ok : "transparent",
                    flex: "0 0 12px",
                  }}
                />
                <button
                  onClick={() => onSelect(status.activityId)}
                  style={{ border: "none", background: "none", font: "inherit", fontWeight: 600, fontSize: 13, padding: 0, cursor: "pointer" }}
                >
                  {activity?.name ?? status.activityId}
                </button>
                <span style={{ marginLeft: "auto", fontSize: 11.5, color: status.passable ? T.ok : T.critical, fontWeight: 600 }}>
                  {status.met}/{status.total}
                </span>
              </header>
              <ul style={{ listStyle: "none", margin: 0, padding: "8px 14px 12px" }}>
                {gate.criteria.map((c) => (
                  <li key={c.text} style={{ padding: "3px 0" }}>
                    <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, cursor: "pointer", color: c.done ? T.ink2 : T.ink }}>
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={(e) => apply(() => setGateCriterion(doc, status.activityId, c.text, e.target.checked))}
                        style={{ marginTop: 2 }}
                      />
                      <span>
                        {c.text}
                        {!c.required && <span style={{ color: T.ink3, fontSize: 11 }}> (선택)</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 오늘 — 매일 아침 5초면 되는 화면.
 *
 * 일정표는 전부 보여주지만 무엇부터 봐야 하는지는 말해 주지 않는다.
 * 순위는 `core/attention` 이 정하고 여기서는 그리기만 한다.
 */

import type { AttentionItem, Severity } from "../../core/attention";
import type { CoverageResult } from "../../core/coverage";
import type { CairnDoc } from "../../core/doc";
import { ADOPTION_LABEL } from "../../core/labels";
import type { ScheduleResult } from "../../core/schedule";
import { T } from "../theme";

export interface TodayPanelProps {
  doc: CairnDoc;
  result: ScheduleResult;
  coverage: CoverageResult;
  items: AttentionItem[];
  onSelect: (id: string) => void;
}

const severityColor: Record<Severity, string> = {
  3: T.critical,
  2: T.warn,
  1: T.calc,
};

const card: React.CSSProperties = {
  background: T.surface,
  border: `1px solid ${T.rule}`,
  borderRadius: 7,
};

const cardHead: React.CSSProperties = {
  padding: "12px 16px 10px",
  borderBottom: `1px solid ${T.ruleSoft}`,
  display: "flex",
  alignItems: "baseline",
  gap: 10,
};

export function TodayPanel({ doc, result, coverage, items, onSelect }: TodayPanelProps) {
  const gates = doc.gates.map((g) => {
    const activity = doc.activities.find((a) => a.id === g.activityId);
    const s = result.byId[g.activityId];
    const required = g.criteria.filter((c) => c.required);
    const met = required.filter((c) => c.done).length;
    return { gate: g, activity, s, met, total: required.length };
  });

  return (
    <div style={{ overflow: "auto", height: "100%", padding: 20, background: T.paper }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 0.85fr)", gap: 16, alignItems: "start" }}>
        <section style={card}>
          <header style={cardHead}>
            <h2 style={{ margin: 0, fontSize: 14, letterSpacing: "-0.015em" }}>지금 챙길 것</h2>
            <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>
              급한 순 · {items.length}건
            </span>
          </header>

          {items.length === 0 ? (
            <p style={{ padding: "18px 16px", margin: 0, color: T.ink3, fontSize: 12.5 }}>
              지금 손댈 것이 없습니다. 결정하지 않은 항목도 없고 임박한 착수도 없습니다.
            </p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {items.map((item, i) => (
                <li
                  key={`${item.kind}-${item.activityId ?? item.templateItemId ?? i}`}
                  onClick={() => item.activityId && onSelect(item.activityId)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "auto 1fr auto",
                    gap: 12,
                    padding: "13px 16px",
                    borderBottom: i === items.length - 1 ? "none" : `1px solid ${T.ruleFaint}`,
                    alignItems: "start",
                    cursor: item.activityId ? "pointer" : "default",
                  }}
                >
                  <span
                    style={{
                      width: 3,
                      alignSelf: "stretch",
                      minHeight: 34,
                      borderRadius: 2,
                      background: severityColor[item.severity],
                    }}
                  />
                  <span>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 13, letterSpacing: "-0.01em" }}>
                      {item.title}
                    </span>
                    <span style={{ display: "block", color: T.ink2, fontSize: 12.5, marginTop: 2 }}>
                      {item.detail}
                    </span>
                  </span>
                  <span style={{ textAlign: "right", color: T.ink3, fontSize: 11.5, whiteSpace: "nowrap" }}>
                    {item.valueLabel}
                    <b style={{ display: "block", fontSize: 13, color: T.ink }}>{item.value}</b>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <section style={card}>
            <header style={cardHead}>
              <h2 style={{ margin: 0, fontSize: 14, letterSpacing: "-0.015em" }}>단계별 진척</h2>
              <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>{ADOPTION_LABEL.adopted} 항목 기준</span>
            </header>
            <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 11 }}>
              {doc.phases.map((phase) => {
                const inPhase = doc.activities.filter(
                  (a) => a.phaseId === phase.id && a.adoption === "adopted",
                );
                const done = inPhase.filter((a) => a.status === "done").length;
                return (
                  <div
                    key={phase.id}
                    style={{ display: "grid", gridTemplateColumns: "96px 1fr 46px", gap: 10, alignItems: "center", fontSize: 12.5 }}
                  >
                    <span>{phase.name}</span>
                    <span style={{ height: 7, background: T.ruleSoft, borderRadius: 4, overflow: "hidden" }}>
                      <span
                        style={{
                          display: "block",
                          height: "100%",
                          width: `${inPhase.length ? (done / inPhase.length) * 100 : 0}%`,
                          background: phase.color,
                          borderRadius: 4,
                        }}
                      />
                    </span>
                    <span style={{ color: T.ink3, fontSize: 11.5, textAlign: "right" }}>
                      {done}/{inPhase.length}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section style={card}>
            <header style={cardHead}>
              <h2 style={{ margin: 0, fontSize: 14, letterSpacing: "-0.015em" }}>게이트</h2>
              <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>통과 조건 충족도</span>
            </header>
            <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
              {gates.map(({ gate, activity, s, met, total }) => {
                const passed = met === total;
                return (
                  <div
                    key={gate.activityId}
                    onClick={() => onSelect(gate.activityId)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "auto 1fr auto",
                      gap: 11,
                      alignItems: "center",
                      padding: "10px 12px",
                      border: `1px solid ${passed ? T.ruleSoft : T.criticalLine}`,
                      background: passed ? T.surface : T.criticalBg,
                      borderRadius: 6,
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        width: 13,
                        height: 13,
                        transform: "rotate(45deg)",
                        border: `1.6px solid ${passed ? T.ok : T.critical}`,
                        background: passed ? T.ok : "transparent",
                      }}
                    />
                    <span>
                      <span style={{ display: "block", fontWeight: 600, fontSize: 12.5 }}>
                        {activity?.name ?? gate.activityId}
                      </span>
                      <span style={{ display: "block", color: T.ink2, fontSize: 11.5 }}>
                        {passed ? "조건 모두 충족" : `조건 ${met}/${total} 충족`}
                      </span>
                    </span>
                    <span style={{ fontSize: 11.5, color: T.ink3, textAlign: "right" }}>
                      {s ? s.ef.slice(5).replace("-", "/") : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section style={card}>
            <header style={cardHead}>
              <h2 style={{ margin: 0, fontSize: 14, letterSpacing: "-0.015em" }}>점검 현황</h2>
            </header>
            <div style={{ padding: "14px 16px", display: "flex", gap: 24, alignItems: "baseline" }}>
              <span>
                <b style={{ fontSize: 19, letterSpacing: "-0.02em" }}>{coverage.adopted}</b>
                <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>{ADOPTION_LABEL.adopted}</span>
              </span>
              <span>
                <b style={{ fontSize: 19, letterSpacing: "-0.02em" }}>{coverage.na}</b>
                <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>{ADOPTION_LABEL.na}</span>
              </span>
              <span>
                <b style={{ fontSize: 19, letterSpacing: "-0.02em", color: coverage.undecided > 0 ? T.critical : T.ink }}>
                  {coverage.undecided}
                </b>
                <span style={{ color: T.ink2, fontSize: 12, marginLeft: 6 }}>{ADOPTION_LABEL.undecided}</span>
              </span>
              <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>
                전체 {coverage.total}
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

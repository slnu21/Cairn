/**
 * v0.1은 화면이 아니라 core를 세우는 단계다. 이건 UI가 아니라 **점검판**이다 —
 * 예시 프로젝트에 스케줄러를 돌려 ES/EF/LS/LF·총여유·임계경로·커버리지를 그대로 펼쳐
 * 보여준다. 계산이 눈에 보여야 틀린 걸 알아챈다. 흐름 지도가 v0.3에서 이 자리를 대체한다.
 */

import { useMemo } from "react";
import { coverage, undecidedRows } from "./core/coverage";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_TEMPLATE } from "./core/fixtures/equipmentIntro";
import { schedule } from "./core/schedule";

const TODAY = "2026-09-07";

const ink = "#111A23";
const ink2 = "#4C5A67";
const ink3 = "#7F8D9B";
const crit = "#B3402F";
const rule = "#D4DAE1";
const ruleFaint = "#EFF2F5";

const cell: React.CSSProperties = {
  padding: "5px 10px",
  borderBottom: `1px solid ${ruleFaint}`,
  whiteSpace: "nowrap",
};
const head: React.CSSProperties = {
  ...cell,
  textAlign: "left",
  color: ink2,
  fontSize: 11.5,
  fontWeight: 600,
  borderBottom: `1px solid ${rule}`,
  background: "#F6F8FA",
  position: "sticky",
  top: 0,
};

export function App() {
  const doc = EQUIPMENT_INTRO_DOC;
  const result = useMemo(() => schedule(doc, { today: TODAY }), [doc]);
  const cov = useMemo(() => coverage(doc, EQUIPMENT_INTRO_TEMPLATE), [doc]);
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const phaseColor = new Map(doc.phases.map((p) => [p.id, p.color]));
  const activityName = new Map(doc.activities.map((a) => [a.id, a.name]));

  return (
    <main
      style={{
        font: '13.5px/1.5 "Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", sans-serif',
        fontVariantNumeric: "tabular-nums",
        color: ink,
        background: "#EDF0F3",
        minHeight: "100vh",
        padding: "20px 24px 60px",
      }}
    >
      <header style={{ marginBottom: 18 }}>
        <div style={{ fontSize: 12, color: ink3 }}>Cairn v0.1 · core 점검판</div>
        <h1 style={{ fontSize: 20, margin: "2px 0 6px", letterSpacing: "-0.02em" }}>
          {doc.project.name}
        </h1>
        <div style={{ display: "flex", gap: 24, color: ink2, fontSize: 12.5 }}>
          <span>
            {result.projectStart} – {result.projectFinish}
          </span>
          <span>
            임계경로 <b style={{ color: crit }}>{result.criticalPath.length}</b>건
          </span>
          <span>
            미결정 <b style={{ color: crit }}>{cov.undecided}</b>건
          </span>
          <span>
            채택 {cov.adopted} · 해당없음 {cov.na} · 전체 {cov.total}
          </span>
          <span>오늘 {TODAY}</span>
        </div>
      </header>

      <section style={{ marginBottom: 18 }}>
        <h2 style={{ fontSize: 13, margin: "0 0 8px", color: ink2 }}>경보</h2>
        {result.alerts.length === 0 ? (
          <div style={{ color: ink3, fontSize: 12.5 }}>없음</div>
        ) : (
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
            {result.alerts.map((a, i) => (
              <li key={i} style={{ color: a.kind === "cycle" ? crit : ink2 }}>
                {a.kind === "cycle" && `순환 의존: ${a.activityIds.join(" → ")}`}
                {a.kind === "late" &&
                  `지연 — ${activityName.get(a.activityId)}: 최종 착수일을 ${a.days} 근무일 넘겼다`}
                {a.kind === "start-soon" &&
                  `임박 — ${activityName.get(a.activityId)}: ${a.days} 근무일 안에 착수해야 한다`}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={{ marginBottom: 18 }}>
        <h2 style={{ fontSize: 13, margin: "0 0 8px", color: ink2 }}>
          일정 <span style={{ color: ink3, fontWeight: 400 }}>총여유는 근무일 단위</span>
        </h2>
        <div
          style={{
            background: "#fff",
            border: `1px solid ${rule}`,
            borderRadius: 7,
            overflow: "auto",
            maxHeight: "58vh",
          }}
        >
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
                  <tr key={id}>
                    <td style={{ ...cell, color: ink3 }}>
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
                        <span style={{ color: crit, marginLeft: 8, fontSize: 11 }}>미결정</span>
                      )}
                    </td>
                    <td style={{ ...cell, color: ink2 }}>
                      {a.duration}
                      {a.basis === "calendardays" ? "일(달력)" : "일"}
                    </td>
                    <td style={cell}>{s.es}</td>
                    <td style={cell}>{s.ef}</td>
                    <td style={{ ...cell, color: ink2 }}>{s.ls}</td>
                    <td style={{ ...cell, color: ink2 }}>{s.lf}</td>
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        color: s.totalFloat < 0 ? crit : s.totalFloat === 0 ? ink : ink2,
                        fontWeight: s.totalFloat <= 0 ? 600 : 400,
                      }}
                    >
                      {s.totalFloat}
                    </td>
                    <td style={{ ...cell, color: crit }}>{s.critical ? "●" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: 13, margin: "0 0 8px", color: ink2 }}>
          결정하지 않은 항목{" "}
          <span style={{ color: ink3, fontWeight: 400 }}>
            채택하거나 제외 사유를 남길 때까지 사라지지 않는다
          </span>
        </h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: ink2 }}>
          {undecidedRows(cov).map((row) => (
            <li key={row.templateItemId}>
              <b style={{ color: ink }}>{row.name}</b> — {phaseName.get(row.phaseId)} ·{" "}
              {row.instantiated ? "활동은 있으나 채택 여부 미정" : "프로젝트에 아직 없음"}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

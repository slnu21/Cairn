/**
 * v0.2 점검판. 아직 흐름 지도가 아니라 계산을 눈으로 확인하는 표다.
 *
 * 화면은 `core` 를 읽기만 하고 파일 접근은 전부 `io/fileAdapter()` 를 지난다.
 * Tauri 를 띄우지 않아도 이 화면 전체가 브라우저에서 그대로 돌아야 한다.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { coverage, undecidedRows } from "./core/coverage";
import { isPlainDate, todayLocal } from "./core/date";
import type { CairnDoc } from "./core/doc";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_TEMPLATE } from "./core/fixtures/equipmentIntro";
import { schedule } from "./core/schedule";
import {
  fileAdapter,
  parseDoc,
  pushRecent,
  removeRecent,
  serializeDoc,
  toFileName,
  type RecentEntry,
} from "./io";

const AUTOSAVE_DELAY_MS = 2000;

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
const button: React.CSSProperties = {
  border: `1px solid ${rule}`,
  borderRadius: 5,
  background: "#fff",
  padding: "5px 11px",
  fontSize: 12.5,
  color: ink2,
  cursor: "pointer",
};

export function App() {
  const adapter = useMemo(() => fileAdapter(), []);
  const [doc, setDoc] = useState<CairnDoc>(EQUIPMENT_INTRO_DOC);
  const [path, setPath] = useState<string | null>(null);
  const [name, setName] = useState("예시 프로젝트 (저장 안 됨)");
  const [dirty, setDirty] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    void adapter.readRecent().then(setRecent);
  }, [adapter]);

  const result = useMemo(() => schedule(doc, { today: todayLocal() }), [doc]);
  const cov = useMemo(() => coverage(doc, EQUIPMENT_INTRO_TEMPLATE), [doc]);
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const phaseColor = new Map(doc.phases.map((p) => [p.id, p.color]));
  const activityName = new Map(doc.activities.map((a) => [a.id, a.name]));

  const remember = useCallback(
    async (filePath: string, fileName: string) => {
      const next = pushRecent(recent, { path: filePath, name: fileName, openedAt: todayLocal() });
      setRecent(next);
      await adapter.writeRecent(next);
    },
    [adapter, recent],
  );

  const load = useCallback(
    (text: string, filePath: string, fileName: string) => {
      const parsed = parseDoc(text);
      setDoc(parsed);
      setPath(filePath);
      setName(fileName);
      setDirty(false);
      setNote({ kind: "ok", text: `${fileName} 을(를) 열었다` });
      void remember(filePath, fileName);
    },
    [remember],
  );

  const doOpen = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const opened = await adapter.open();
      if (opened) load(opened.text, opened.path, opened.name);
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  }, [adapter, load]);

  const doOpenRecent = useCallback(
    async (entry: RecentEntry) => {
      try {
        const opened = await adapter.openPath(entry.path);
        load(opened.text, opened.path, opened.name);
      } catch (e) {
        setNote({ kind: "bad", text: (e as Error).message });
        const next = removeRecent(recent, entry.path);
        setRecent(next);
        void adapter.writeRecent(next);
      }
    },
    [adapter, load, recent],
  );

  const doSave = useCallback(
    async (asNew: boolean) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const suggested = toFileName(doc.project.name);
        const saved = await adapter.save(
          { path: asNew ? null : path, suggestedName: suggested },
          serializeDoc(doc),
        );
        if (!saved) return;
        setPath(saved);
        const fileName = saved.split(/[\\/]/).pop() ?? suggested;
        setName(fileName);
        setDirty(false);
        setNote({ kind: "ok", text: `${fileName} 에 저장했다` });
        await remember(saved, fileName);
      } catch (e) {
        setNote({ kind: "bad", text: (e as Error).message });
      } finally {
        busy.current = false;
      }
    },
    [adapter, doc, path, remember],
  );

  // 자동 저장 — 경로를 아는 문서만. 한 번도 저장하지 않은 문서를 몰래 어딘가에 쓰지 않는다.
  useEffect(() => {
    if (!dirty || !path) return;
    const timer = setTimeout(() => void doSave(false), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, path, doc, doSave]);

  // 브라우저의 date 입력은 타이핑 도중 "20260-07-06"(5자리 연도)이나 빈 문자열을 내보낸다.
  // 그대로 넘기면 스케줄러가 던지고 화면이 죽는다. 완성된 날짜만 받는다.
  const setStart = (start: string) => {
    if (!isPlainDate(start)) return;
    setDoc({ ...doc, project: { ...doc.project, anchor: { ...doc.project.anchor, start } } });
    setDirty(true);
  };

  const reset = () => {
    setDoc(EQUIPMENT_INTRO_DOC);
    setPath(null);
    setName("예시 프로젝트 (저장 안 됨)");
    setDirty(false);
    setNote(null);
  };

  return (
    <main
      style={{
        font: '13.5px/1.5 "Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", sans-serif',
        fontVariantNumeric: "tabular-nums",
        color: ink,
        background: "#EDF0F3",
        minHeight: "100vh",
        padding: "16px 24px 60px",
      }}
    >
      <header style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: ink3 }}>Cairn v0.2 · 점검판</span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button style={button} onClick={reset}>예시로 시작</button>
            <button style={button} onClick={() => void doOpen()}>열기</button>
            <button style={button} onClick={() => void doSave(false)}>저장</button>
            <button style={button} onClick={() => void doSave(true)}>다른 이름으로</button>
          </span>
        </div>

        <h1 style={{ fontSize: 20, margin: "6px 0 2px", letterSpacing: "-0.02em" }}>
          {doc.project.name}
          {dirty && <span style={{ color: crit, fontSize: 13, marginLeft: 8 }}>● 저장 안 됨</span>}
        </h1>
        <div style={{ fontSize: 12, color: ink3, marginBottom: 8 }}>
          {name} · {adapter.kind === "tauri" ? "데스크톱" : "브라우저"} 모드
          {path && dirty ? " · 2초 뒤 자동 저장" : ""}
        </div>

        <div style={{ display: "flex", gap: 22, color: ink2, fontSize: 12.5, alignItems: "center", flexWrap: "wrap" }}>
          <label style={{ display: "flex", gap: 7, alignItems: "center" }}>
            시작일
            <input
              type="date"
              value={doc.project.anchor.start}
              onChange={(e) => setStart(e.target.value)}
              style={{ border: `1px solid ${rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit" }}
            />
          </label>
          <span>종료 {result.projectFinish}</span>
          <span>임계경로 <b style={{ color: crit }}>{result.criticalPath.length}</b>건</span>
          <span>미결정 <b style={{ color: crit }}>{cov.undecided}</b>건</span>
          <span>채택 {cov.adopted} · 해당없음 {cov.na} · 전체 {cov.total}</span>
        </div>

        {recent.length > 0 && (
          <div style={{ marginTop: 8, fontSize: 12, color: ink3, display: "flex", gap: 8, flexWrap: "wrap" }}>
            최근:
            {recent.slice(0, 5).map((r) => (
              <button
                key={r.path}
                onClick={() => void doOpenRecent(r)}
                style={{ ...button, padding: "2px 8px", fontSize: 11.5 }}
                title={r.path}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}

        {note && (
          <div
            style={{
              marginTop: 10,
              padding: "8px 12px",
              borderRadius: 6,
              fontSize: 12.5,
              background: note.kind === "ok" ? "#F1F8F4" : "#FCF3F1",
              border: `1px solid ${note.kind === "ok" ? "#BEDCC9" : "#E8C9C4"}`,
              color: note.kind === "ok" ? "#2E7D51" : crit,
              whiteSpace: "pre-wrap",
            }}
          >
            {note.text}
          </div>
        )}
      </header>

      {result.alerts.length > 0 && (
        <section style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: 13, margin: "0 0 6px", color: ink2 }}>경보</h2>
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
        </section>
      )}

      <section style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 13, margin: "0 0 8px", color: ink2 }}>
          일정 <span style={{ color: ink3, fontWeight: 400 }}>총여유는 근무일 단위</span>
        </h2>
        <div
          style={{
            background: "#fff",
            border: `1px solid ${rule}`,
            borderRadius: 7,
            overflow: "auto",
            maxHeight: "52vh",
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

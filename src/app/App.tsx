/**
 * 앱 셸 — 문서 상태, 파일 동작, 화면 전환.
 *
 * 화면은 `core` 를 읽기만 하고 파일 접근은 전부 `io/fileAdapter()` 를 지난다.
 * Tauri 를 띄우지 않아도 이 전체가 브라우저에서 그대로 돌아야 한다.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { attention } from "./core/attention";
import { coverage } from "./core/coverage";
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
import { CoveragePanel } from "./view/coverage/CoveragePanel";
import { FlowMap } from "./view/flow/FlowMap";
import { Inspector } from "./view/flow/Inspector";
import { ZOOM_LEVELS, type ZoomLevel } from "./view/flow/scale";
import { TablePanel } from "./view/TablePanel";
import { FONT, T } from "./view/theme";
import { Timeline } from "./view/timeline/Timeline";
import { TodayPanel } from "./view/today/TodayPanel";

const AUTOSAVE_DELAY_MS = 2000;

type ViewId = "today" | "flow" | "timeline" | "coverage" | "table";

const VIEWS: ReadonlyArray<{ id: ViewId; ko: string; en: string }> = [
  { id: "today", ko: "오늘", en: "Today" },
  { id: "flow", ko: "흐름", en: "Flow" },
  { id: "timeline", ko: "타임라인", en: "Timeline" },
  { id: "coverage", ko: "점검", en: "Coverage" },
  { id: "table", ko: "표", en: "Table" },
];

const button: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "5px 11px",
  fontSize: 12.5,
  color: T.ink2,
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
  const [view, setView] = useState<ViewId>("flow");
  const [zoom, setZoom] = useState<ZoomLevel>(ZOOM_LEVELS[1]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUndecided, setShowUndecided] = useState(true);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const busy = useRef(false);
  const today = useMemo(() => todayLocal(), []);

  useEffect(() => {
    void adapter.readRecent().then(setRecent);
  }, [adapter]);

  const result = useMemo(() => schedule(doc, { today }), [doc, today]);
  const cov = useMemo(() => coverage(doc, EQUIPMENT_INTRO_TEMPLATE), [doc]);
  const attentionItems = useMemo(
    () => attention({ doc, result, coverage: cov, today }),
    [doc, result, cov, today],
  );

  const remember = useCallback(
    async (filePath: string, fileName: string) => {
      const next = pushRecent(recent, { path: filePath, name: fileName, openedAt: today });
      setRecent(next);
      await adapter.writeRecent(next);
    },
    [adapter, recent, today],
  );

  const load = useCallback(
    (text: string, filePath: string, fileName: string) => {
      const parsed = parseDoc(text);
      setDoc(parsed);
      setPath(filePath);
      setName(fileName);
      setDirty(false);
      setSelectedId(null);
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

  // 브라우저 date 입력은 타이핑 도중 "20260-07-06" 이나 빈 문자열을 내보낸다.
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
    setSelectedId(null);
    setNote(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const lateCount = result.alerts.filter((a) => a.kind === "late").length;

  return (
    <main style={{ font: `13.5px/1.5 ${FONT}`, fontVariantNumeric: "tabular-nums", color: T.ink, background: T.paper, height: "100vh", display: "flex", flexDirection: "column" }}>
      <header style={{ padding: "10px 20px 0", background: T.surface, borderBottom: `1px solid ${T.rule}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>Cairn</span>
          <span style={{ fontSize: 16, fontWeight: 600, letterSpacing: "-0.015em" }}>
            {doc.project.name}
          </span>
          {dirty && <span style={{ color: T.critical, fontSize: 12 }}>● 저장 안 됨</span>}
          <span style={{ fontSize: 11.5, color: T.ink3 }}>
            {name} · {adapter.kind === "tauri" ? "데스크톱" : "브라우저"}
          </span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button style={button} onClick={reset}>예시로 시작</button>
            <button style={button} onClick={() => void doOpen()}>열기</button>
            <button style={button} onClick={() => void doSave(false)}>저장</button>
            <button style={button} onClick={() => void doSave(true)}>다른 이름으로</button>
          </span>
        </div>

        <div style={{ display: "flex", gap: 20, alignItems: "center", fontSize: 12.5, color: T.ink2, margin: "8px 0", flexWrap: "wrap" }}>
          <label style={{ display: "flex", gap: 7, alignItems: "center" }}>
            시작일
            <input
              type="date"
              value={doc.project.anchor.start}
              onChange={(e) => setStart(e.target.value)}
              style={{ border: `1px solid ${T.rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit" }}
            />
          </label>
          <span>종료 {result.projectFinish}</span>
          <span>임계경로 <b style={{ color: T.critical }}>{result.criticalPath.length}</b>건</span>
          <span>미결정 <b style={{ color: T.critical }}>{cov.undecided}</b>건</span>
          {lateCount > 0 && <span style={{ color: T.critical }}>지연 <b>{lateCount}</b>건</span>}
          {recent.length > 0 && (
            <span style={{ display: "flex", gap: 6, alignItems: "center", color: T.ink3, fontSize: 11.5 }}>
              최근:
              {recent.slice(0, 3).map((r) => (
                <button key={r.path} onClick={() => void doOpenRecent(r)} style={{ ...button, padding: "2px 8px", fontSize: 11.5 }} title={r.path}>
                  {r.name}
                </button>
              ))}
            </span>
          )}
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <nav style={{ display: "flex", gap: 2 }} role="tablist">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                style={{
                  padding: "8px 14px 7px",
                  border: "none",
                  borderBottom: `2px solid ${view === v.id ? "#2B5FA8" : "transparent"}`,
                  background: "none",
                  font: "inherit",
                  fontWeight: view === v.id ? 600 : 400,
                  color: view === v.id ? T.ink : T.ink2,
                  cursor: "pointer",
                }}
              >
                {v.ko}
                <small style={{ color: T.ink3, fontSize: 11, marginLeft: 6 }}>{v.en}</small>
                {v.id === "today" && attentionItems.some((i) => i.severity === 3) && (
                  <span style={{ color: T.critical, marginLeft: 5 }}>●</span>
                )}
                {v.id === "coverage" && cov.undecided > 0 && (
                  <span style={{ color: T.critical, marginLeft: 5, fontSize: 11, fontWeight: 600 }}>
                    {cov.undecided}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {(view === "flow" || view === "timeline") && (
            <>
              <span style={{ display: "flex" }}>
                {ZOOM_LEVELS.map((z, i) => (
                  <button
                    key={z.id}
                    aria-pressed={zoom.id === z.id}
                    onClick={() => setZoom(z)}
                    style={{
                      border: `1px solid ${T.rule}`,
                      borderLeft: i === 0 ? `1px solid ${T.rule}` : "none",
                      borderRadius: i === 0 ? "5px 0 0 5px" : i === ZOOM_LEVELS.length - 1 ? "0 5px 5px 0" : 0,
                      background: zoom.id === z.id ? "#2B5FA8" : T.surface,
                      color: zoom.id === z.id ? "#fff" : T.ink2,
                      padding: "3px 10px",
                      font: "inherit",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    {z.label}
                  </button>
                ))}
              </span>
              {view === "flow" && (
                <>
                  <label style={{ fontSize: 12, color: T.ink2, display: "flex", gap: 5, alignItems: "center", cursor: "pointer" }}>
                    <input type="checkbox" checked={criticalOnly} onChange={(e) => setCriticalOnly(e.target.checked)} />
                    임계경로만
                  </label>
                  <label style={{ fontSize: 12, color: T.ink2, display: "flex", gap: 5, alignItems: "center", cursor: "pointer" }}>
                    <input type="checkbox" checked={showUndecided} onChange={(e) => setShowUndecided(e.target.checked)} />
                    미결정 표시
                  </label>
                </>
              )}
              <span style={{ marginLeft: "auto", display: "flex", gap: 14, fontSize: 11.5, color: T.ink2, alignItems: "center" }}>
                <span><i style={legendLine(T.critical)} />임계경로</span>
                <span><i style={legendLine(T.ghost, "dashed")} />총여유</span>
              </span>
            </>
          )}
        </div>

        {note && (
          <div
            style={{
              margin: "0 0 10px",
              padding: "7px 11px",
              borderRadius: 6,
              fontSize: 12.5,
              background: note.kind === "ok" ? "#F1F8F4" : "#FCF3F1",
              border: `1px solid ${note.kind === "ok" ? "#BEDCC9" : "#E8C9C4"}`,
              color: note.kind === "ok" ? T.ok : T.critical,
              whiteSpace: "pre-wrap",
            }}
          >
            {note.text}
          </div>
        )}
      </header>

      <div style={{ flex: 1, minHeight: 0 }}>
        {view === "today" && (
          <TodayPanel
            doc={doc}
            result={result}
            coverage={cov}
            items={attentionItems}
            onSelect={(id) => {
              setSelectedId(id);
              setView("flow");
            }}
          />
        )}
        {view === "flow" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 322px", height: "100%" }}>
            <FlowMap
              doc={doc}
              result={result}
              pxPerDay={zoom.pxPerDay}
              today={today}
              selectedId={selectedId}
              onSelect={setSelectedId}
              showUndecided={showUndecided}
              criticalOnly={criticalOnly}
            />
            <Inspector doc={doc} result={result} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
        )}
        {view === "timeline" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 322px", height: "100%" }}>
            <Timeline
              doc={doc}
              result={result}
              pxPerDay={zoom.pxPerDay}
              today={today}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            <Inspector doc={doc} result={result} selectedId={selectedId} onSelect={setSelectedId} />
          </div>
        )}
        {view === "coverage" && (
          <CoveragePanel
            doc={doc}
            template={EQUIPMENT_INTRO_TEMPLATE}
            coverage={cov}
            onChange={(next) => {
              setDoc(next);
              setDirty(true);
            }}
            onSelect={(id) => {
              setSelectedId(id);
              setView("flow");
            }}
          />
        )}
        {view === "table" && (
          <TablePanel doc={doc} result={result} coverage={cov} selectedId={selectedId} onSelect={setSelectedId} />
        )}
      </div>
    </main>
  );
}

const legendLine = (color: string, style: "solid" | "dashed" = "solid"): React.CSSProperties => ({
  display: "inline-block",
  width: 20,
  height: 0,
  borderTop: `2px ${style} ${color}`,
  marginRight: 5,
  verticalAlign: "middle",
});

/**
 * 앱 셸 — 문서 상태, 파일 동작, 화면 전환.
 *
 * 화면은 `core` 를 읽기만 하고 파일 접근은 전부 `io/fileAdapter()` 를 지난다.
 * Tauri 를 띄우지 않아도 이 전체가 브라우저에서 그대로 돌아야 한다.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { attention } from "./core/attention";
import { compareToBaseline } from "./core/baseline";
import { coverage } from "./core/coverage";
import { buildDashboard, dashboardTotals, type DashboardEntry, type DashboardRow } from "./core/dashboard";
import { diffDays, isPlainDate, todayLocal } from "./core/date";
import type { CairnDoc } from "./core/doc";
import { inspectExternal, type ExternalChange } from "./core/external";
import { exampleDoc } from "./core/example";
import { findBuiltInTemplate } from "./core/templates";
import { isWebPage, takeTemplateParam } from "./web/page";
import { scheduleCsv } from "./core/csv";
import { wbsXlsx } from "./core/xlsx";
import { ganttSvg } from "./core/ganttSvg";
import { addActivity, clearBaseline, renameBaseline, setBaseline, setTemplateRef, updateProject } from "./core/edit";
import { summaryHtml } from "./core/export";
import {
  canRedo,
  canUndo,
  initHistory,
  pushHistory,
  redo as redoHistory,
  undo as undoHistory,
} from "./core/history";
import { ADOPTION_LABEL, TERM, VIEW_LABEL } from "./core/labels";
import { schedule } from "./core/schedule";
import { measuredActivities, toProjectTemplate, type ProjectTemplate } from "./core/template";
import { BUILT_IN_TEMPLATES } from "./core/templates";
import {
  APP_DATA,
  fileAdapter,
  IMAGE_FILE,
  parseDashboardSources,
  parseDoc,
  parseLibrary,
  parseTemplate,
  pushRecent,
  removeRecent,
  removeTemplate,
  serializeDashboardSources,
  serializeDoc,
  serializeLibrary,
  serializeTemplate,
  SUMMARY_FILE,
  CSV_FILE,
  XLSX_FILE,
  TEMPLATE_FILE,
  toExportFileName,
  toFileName,
  toTemplateFileName,
  upsertTemplate,
  leaveRisk,
  type DashboardSources,
  type OpenedBatch,
  type RecentEntry,
} from "./io";
import { DashboardPanel } from "./view/dashboard/DashboardPanel";
import { CloseDialog } from "./view/dialogs/CloseDialog";
import { NewProjectDialog } from "./view/dialogs/NewProjectDialog";
import { SaveTemplateDialog } from "./view/dialogs/SaveTemplateDialog";
import { DraftInput } from "./view/DraftInput";
import { CoveragePanel } from "./view/coverage/CoveragePanel";
import { printHtml } from "./view/export/print";
import { serializeSvg, svgTextToPngBlob } from "./view/export/svgImage";
import { flowExportSvg } from "./view/export/flowImage";
import { FLOW_MAP_LABEL, FlowMap } from "./view/flow/FlowMap";
import { Inspector } from "./view/flow/Inspector";
import { fitPxPerDay, padDomain, presetFor, ZOOM_LEVELS } from "./view/flow/scale";
import { ChainEntry } from "./view/flow/ChainEntry";
import { Palette, type PaletteCommand } from "./view/Palette";
import { FEATURES } from "./view/features";
import { TablePanel } from "./view/TablePanel";
import { FONT, T } from "./view/theme";
import { Timeline } from "./view/timeline/Timeline";
import { TodayPanel } from "./view/today/TodayPanel";

const AUTOSAVE_DELAY_MS = 2000;

/** 두 프레임 기다린다 — 화면을 바꾼 직후에는 아직 그려지지 않았다. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

type ViewId = "today" | "plan" | "coverage" | "board";
type PlanView = "flow" | "timeline" | "table";

// 탭은 셋 — 흐름도·일정표·표는 같은 계획의 다른 모양이라 계획 탭 안에서 바꾼다(2026-11-27 검토안 8번).
// 현황판은 지금 연 문서의 화면이 아니므로 ⋯ 메뉴에서 연다. 열려 있는 동안만 탭이 하나 더 보인다.
const VIEWS: ReadonlyArray<{ id: ViewId; ko: string; en: string }> = (["today", "plan", "coverage"] as const).map((id) => ({
  id,
  ...VIEW_LABEL[id],
}));
const PLAN_VIEWS: ReadonlyArray<{ id: PlanView; ko: string }> = (["flow", "timeline", "table"] as const).map((id) => ({
  id,
  ko: VIEW_LABEL[id].ko,
}));

/** 입력 중이면 한 글자 단축키를 먹지 않는다. */
function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

const button: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "5px 11px",
  fontSize: 12.5,
  color: T.ink2,
  cursor: "pointer",
};

/** 성공 알림이 머무는 시간. */
const NOTE_OK_MS = 6000;

export function App() {
  const adapter = useMemo(() => fileAdapter(), []);
  // 문서는 이력을 통해서만 바뀐다. `setDoc` 을 직접 부르는 곳이 생기면 그 편집만
  // 되돌릴 수 없게 되므로, 상태에는 이력만 두고 `doc` 은 거기서 읽는다.
  const [history, setHistory] = useState(() => initHistory(exampleDoc(todayLocal())));
  const doc = history.present;
  const [path, setPath] = useState<string | null>(null);
  const [name, setName] = useState("예시 프로젝트 (저장 안 됨)");
  const [dirty, setDirty] = useState(false);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  /**
   * 바깥에서 바뀐 파일(v0.16). `diskText` 는 `path` 의 파일에 마지막으로 읽거나 쓴 내용 — 창이 포커스될 때와
   * 저장 직전에 디스크와 견준다(`core/external`). 내 편집과 겹치면 `external` 에 담아 묻고, 그동안 자동 저장은
   * 멈춘다. 에이전트·CLI 가 고친 파일을 자동 저장이 조용히 덮어쓰는 것이 단일 파일 포맷의 유일한 사고다.
   */
  const diskText = useRef<string | null>(null);
  const [external, setExternal] = useState<
    (Extract<ExternalChange, { kind: "conflict" | "broken" }> & { disk: string }) | null
  >(null);
  // 처음 여는 사람에게 가장 쉬운 화면은 "지금 챙길 것"이 문장으로 나오는 오늘 화면이다.
  const [view, setView] = useState<ViewId>("today");
  const [planView, setPlanView] = useState<PlanView>("flow");
  /** 이어 넣기 패널이 열려 있으면 그 기준. 오른쪽 칸이 인스펙터 대신 이것을 보인다. */
  const [chainFor, setChainFor] = useState<{ anchorId: string | null; phaseId: string } | null>(null);
  /** 잇기 모드(C) — 활동을 차례로 눌러 잇는다. */
  const [connectMode, setConnectMode] = useState(false);
  /** L 키 — 인스펙터의 연결 찾기를 연다. 숫자가 바뀔 때마다 한 번. */
  const [linkRequest, setLinkRequest] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);
  /** 예시를 보고 있을 때만 뜨는 세 걸음 안내. 직접 만들거나 열면 사라진다. */
  const [showGuide, setShowGuide] = useState(true);
  /** 가로 배율(하루당 px). 월·주·일 단추는 미리 정한 값, Ctrl+휠은 그 사이 아무 값. */
  const [pxPerDay, setPxPerDay] = useState<number>(ZOOM_LEVELS[1].pxPerDay);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** 방금 만든 활동 — 인스펙터가 이름 칸에 포커스를 주고 나면 비운다. */
  const [focusNameFor, setFocusNameFor] = useState<string | null>(null);
  const [showUndecided, setShowUndecided] = useState(true);
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  /** 웹판 템플릿 페이지에서 "이 템플릿으로 시작"으로 왔을 때 대화상자에 골라 둘 템플릿. */
  const [startTemplate, setStartTemplate] = useState<string | undefined>(undefined);
  const web = useMemo(() => isWebPage(), []);
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  /** 템플릿 보관함. 앱 데이터에 남는다 — 상태에만 두면 껐다 켤 때 사라진다(v0.11 까지 그랬다). */
  const [library, setLibrary] = useState<ProjectTemplate[]>([]);
  // 툴바 드롭다운은 한 번에 하나만 열린다. 둘을 각각 boolean 으로 두면 언젠가 같이 열린다.
  const [menu, setMenu] = useState<"file" | "export" | "baseline" | "view" | null>(null);
  const [baselineLabel, setBaselineLabel] = useState("");
  /**
   * 현황판(v0.15). 여러 파일을 읽기만 한다 — 문서 상태와 완전히 따로다. `entries` 가 `null` 이면 아직
   * 읽은 적 없음. 읽는 곳(`sources`)은 앱 데이터에 남겨 매일 아침 여덟 개를 다시 고르지 않는다.
   */
  const [boardSources, setBoardSources] = useState<DashboardSources | null>(null);
  const [boardEntries, setBoardEntries] = useState<DashboardEntry[] | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const today = useMemo(() => todayLocal(), []);

  useEffect(() => {
    void adapter.readRecent().then(setRecent);
    void adapter.readAppData(APP_DATA.templates).then((json) => setLibrary(parseLibrary(json)));
    void adapter.readAppData(APP_DATA.dashboard).then((json) => setBoardSources(parseDashboardSources(json)));
  }, [adapter]);

  const persistLibrary = useCallback(
    async (next: ProjectTemplate[]) => {
      setLibrary(next);
      await adapter.writeAppData(APP_DATA.templates, serializeLibrary(next));
    },
    [adapter],
  );

  const result = useMemo(() => schedule(doc, { today }), [doc, today]);
  const cov = useMemo(() => coverage(doc), [doc]);
  const attentionItems = useMemo(
    () => attention({ doc, result, coverage: cov, today }),
    [doc, result, cov, today],
  );
  // 기준선은 파생값을 담지 않으므로 볼 때마다 다시 계산한다 — 얼려 둔 입력으로 한 번 더.
  const baseDiff = useMemo(
    () => (doc.baseline ? compareToBaseline(doc, doc.baseline, result) : null),
    [doc, result],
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
      diskText.current = text;
      setExternal(null);
      setHistory(initHistory(parsed));
      setPath(filePath);
      setName(fileName);
      setDirty(false);
      setSelectedId(null);
      setShowGuide(false);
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

  /**
   * 디스크가 마지막으로 알던 내용과 다른지 본다. 내 편집이 없으면 그 자리에서 다시 읽고, 있으면 `external` 에
   * 담아 묻는다. **저장을 멈춰야 하면 `true`.** 파일을 읽지 못하면(지워짐·옮겨짐) 저장 쪽이 알아서 말한다.
   */
  const checkExternal = useCallback(async (): Promise<boolean> => {
    if (!path || diskText.current === null) return false;
    let disk: string;
    try {
      disk = (await adapter.openPath(path)).text;
    } catch {
      return false;
    }
    const change = inspectExternal(diskText.current, disk, dirty, { parse: parseDoc });
    switch (change.kind) {
      case "none":
        diskText.current = disk;
        return false;
      case "reload":
        diskText.current = disk;
        setHistory(initHistory(change.doc));
        setDirty(false);
        // 고르고 있던 활동이 아직 있으면 그대로 둔다 — 바깥에서 다른 활동을 고쳤을 뿐이다
        setSelectedId((id) => (id && change.doc.activities.some((a) => a.id === id) ? id : null));
        setNote({ kind: "ok", text: `${name} 이(가) 바깥에서 바뀌어 다시 읽었다` });
        return false;
      case "conflict":
      case "broken":
        setExternal({ ...change, disk });
        return true;
    }
  }, [adapter, path, dirty, name]);

  /** 저장했으면 `true`. 취소·실패·바깥 변경으로 멈췄으면 `false` — 닫기 전 저장이 이 값을 본다. */
  const doSave = useCallback(
    async (asNew: boolean): Promise<boolean> => {
      if (busy.current) return false;
      busy.current = true;
      try {
        // 바깥이 바뀌었으면 덮어쓰지 않는다 — 묻는 띠가 뜨고, 사람이 고르면 그때 쓴다
        if (!asNew && (await checkExternal())) return false;
        const suggested = toFileName(doc.project.name);
        const text = serializeDoc(doc);
        const saved = await adapter.save({ path: asNew ? null : path, suggestedName: suggested }, text);
        if (!saved) return false;
        diskText.current = text;
        setExternal(null);
        setPath(saved);
        const fileName = saved.split(/[\\/]/).pop() ?? suggested;
        setName(fileName);
        setDirty(false);
        setNote({ kind: "ok", text: `${fileName} 에 저장했다` });
        await remember(saved, fileName);
        return true;
      } catch (e) {
        setNote({ kind: "bad", text: (e as Error).message });
        return false;
      } finally {
        busy.current = false;
      }
    },
    [adapter, checkExternal, doc, path, remember],
  );

  // 자동 저장 — 경로를 아는 문서만. 한 번도 저장하지 않은 문서를 몰래 어딘가에 쓰지 않는다.
  // 바깥 변경을 묻는 동안은 멈춘다 — 답하기 전에 타이머가 덮어쓰면 물어본 의미가 없다.
  useEffect(() => {
    if (!dirty || !path || external) return;
    const timer = setTimeout(() => void doSave(false), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, path, doc, doSave, external]);

  // ── 닫기 ────────────────────────────────────────────────────────────────
  // 닫으면 잃는 것이 있는지는 `io/lifecycle.leaveRisk` 하나가 정한다 — 브라우저(탭 닫기)와 데스크톱(창 닫기)이
  // 같은 판정을 읽는다. v0.17 까지 데스크톱은 이 처리가 없어 한 번도 저장하지 않은 새 프로젝트가 창을 닫으면
  // 조용히 사라졌다. 듣는 쪽은 한 번만 건다 — 상태는 ref 로 읽는다.
  const [closing, setClosing] = useState<"unsaved" | "conflict" | null>(null);
  const leaveState = useRef({ dirty, path, conflict: false });
  leaveState.current = { dirty, path, conflict: external !== null };
  const onCloseBlocked = useRef<() => Promise<void>>(async () => {});
  onCloseBlocked.current = async () => {
    const state = leaveState.current;
    // 경로가 있는 문서는 자동 저장 2초를 못 기다렸을 뿐이다 — 묻지 않고 저장하고 닫는다
    if (leaveRisk(state) === "flush" && (await doSave(false))) {
      await adapter.closeWindow();
      return;
    }
    setClosing(state.conflict ? "conflict" : "unsaved");
  };
  useEffect(
    () => adapter.guardClose(() => leaveRisk(leaveState.current) !== "none", () => void onCloseBlocked.current()),
    [adapter],
  );

  const saveAndClose = async () => {
    setClosing(null);
    if (await doSave(false)) await adapter.closeWindow();
  };

  // ── 실행 인자로 받은 파일 ─────────────────────────────────────────────────
  // 탐색기에서 `.cairn` 을 더블클릭하면 경로가 실행 인자로 온다. 예전에는 읽지 않아 예시가 떴다.
  // 템플릿(`.cairnt`)은 보관함에 넣고 새 프로젝트 대화상자를 연다 — 템플릿은 열어서 고치는 것이 아니라 고르는 것이다.
  const launched = useRef(false);
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    void (async () => {
      const file = await adapter.launchFile();
      if (!file) return;
      try {
        const opened = await adapter.openPath(file.path);
        if (file.kind === "project") {
          load(opened.text, opened.path, opened.name);
          return;
        }
        const template = parseTemplate(opened.text);
        const stored = parseLibrary(await adapter.readAppData(APP_DATA.templates));
        const next = upsertTemplate(stored, template);
        setLibrary(next);
        await adapter.writeAppData(APP_DATA.templates, serializeLibrary(next));
        setStartTemplate(template.id);
        setShowNewProject(true);
        setNote({ kind: "ok", text: `템플릿 '${template.name}' v${template.version} 을(를) 보관함에 넣었습니다` });
      } catch (e) {
        setNote({ kind: "bad", text: (e as Error).message });
      }
    })();
    // 시작할 때 한 번만 — load 가 바뀔 때마다 다시 열면 안 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter]);

  // 웹판: /?template=<id> 로 왔으면 그 템플릿을 골라 둔 새 프로젝트 대화상자부터 연다
  useEffect(() => {
    if (!web) return;
    const id = takeTemplateParam(
      window.location,
      (url) => window.history.replaceState(null, "", url),
      (x) => !!findBuiltInTemplate(x),
    );
    if (id) {
      setStartTemplate(id);
      setShowNewProject(true);
    }
  }, [web]);

  // 잘 됐다는 알림은 읽을 만큼만 머문다 — 남아 있으면 다음 알림처럼 보인다. 실패는 사용자가 볼 때까지 둔다.
  useEffect(() => {
    if (note?.kind !== "ok") return;
    const timer = setTimeout(() => setNote((n) => (n === note ? null : n)), NOTE_OK_MS);
    return () => clearTimeout(timer);
  }, [note]);

  // 창으로 돌아올 때마다 디스크를 한 번 본다. 파일 감시자 없이도 "에이전트가 고친 뒤 창을 누르면 보인다"가 된다.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === "hidden" || busy.current || external) return;
      void checkExternal();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [checkExternal, external]);

  /** 바깥 내용을 받아들인다 — 내 편집은 버린다. 읽히지 않는 내용(`broken`)은 받아들일 수 없다. */
  const acceptExternal = () => {
    if (!external || external.kind !== "conflict") return;
    diskText.current = external.disk;
    setHistory(initHistory(external.doc));
    setDirty(false);
    setSelectedId(null);
    setExternal(null);
    setNote({ kind: "ok", text: `${name} 을(를) 디스크 내용으로 다시 읽었다` });
  };

  /** 내 편집으로 덮어쓴다. 디스크에 있던 내용은 셸이 `.bak1` 로 밀어 두므로 아주 사라지지는 않는다. */
  const overwriteExternal = () => {
    if (!external) return;
    diskText.current = external.disk;
    setExternal(null);
    void doSave(false);
  };

  // 브라우저 date 입력은 타이핑 도중 "20260-07-06" 이나 빈 문자열을 내보낸다.
  // 그대로 넘기면 스케줄러가 던지고 화면이 죽는다. 완성된 날짜만 받는다.
  const setStart = (start: string) => {
    if (!isPlainDate(start)) return;
    edit(updateProject(doc, { start }), "project:start");
  };

  /** 프로젝트 머리(이름·코드·담당자). 규칙은 `core/edit.updateProject` — 여기서 스프레드로 고치지 않는다. */
  const editHead = (patch: Parameters<typeof updateProject>[1]) => {
    try {
      edit(updateProject(doc, patch));
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  const reset = () => {
    setHistory(initHistory(exampleDoc(todayLocal())));
    diskText.current = null;
    setExternal(null);
    setPath(null);
    setName("예시 프로젝트 (저장 안 됨)");
    setDirty(false);
    setSelectedId(null);
    setNote(null);
    setShowGuide(true);
  };

  /**
   * 문서 변경의 유일한 입구. `mergeKey` 를 주면 같은 칸을 이어 고치는 동안
   * 한 걸음으로 합친다 — 안 그러면 되돌리기가 글자 단위로 움직인다.
   */
  const edit = (next: CairnDoc, mergeKey?: string) => {
    setHistory((h) => pushHistory(h, next, { key: mergeKey, at: Date.now() }));
    setDirty(true);
  };

  // 되돌릴 것이 없으면 아무 일도 하지 않는다 — 빈 이력에서 Ctrl+Z 를 눌렀다고
  // 방금 연 파일이 "저장 안 됨"이 되면 자동저장이 헛돈다.
  const undo = useCallback(() => {
    if (!canUndo(history)) return;
    setHistory(undoHistory(history));
    setDirty(true);
  }, [history]);

  const redo = useCallback(() => {
    if (!canRedo(history)) return;
    setHistory(redoHistory(history));
    setDirty(true);
  }, [history]);

  const createProject = (next: CairnDoc) => {
    // 새 프로젝트는 이력을 새로 시작한다 — 되돌려서 남의 프로젝트로 돌아가면 안 된다.
    setHistory(initHistory(next));
    diskText.current = null;
    setExternal(null);
    setPath(null);
    setName(`${next.project.name} (저장 안 됨)`);
    setDirty(true);
    setSelectedId(null);
    setShowNewProject(false);
    setShowGuide(false);
    // 다음 할 일은 미정 항목을 정하는 것 — 그 화면에서 시작한다
    setView("coverage");
    setNote({
      kind: "ok",
      text: `새 프로젝트를 만들었습니다. 먼저 ${ADOPTION_LABEL.undecided} 항목을 ${ADOPTION_LABEL.adopted} 또는 ${ADOPTION_LABEL.na}(사유)로 정하세요 — 저장하면 파일 하나로 남습니다.`,
    });
  };

  /**
   * 새 활동은 **선택한 활동의 뒤에 이어서**(같은 단계, FS) 만든다. 실무에서 활동은 대개 앞 활동 뒤에
   * 붙는다 — 만들고 나서 선행을 따로 고르게 하면 두 번 일이다. 고른 것이 없으면 첫 단계에 홀로.
   * 이름은 바로 적게 인스펙터의 이름 칸에 포커스를 준다.
   */
  const addHere = () => {
    const selected = doc.activities.find((a) => a.id === selectedId);
    const phaseId = selected?.phaseId ?? [...doc.phases].sort((a, b) => a.order - b.order)[0]?.id;
    if (!phaseId) {
      setNote({ kind: "bad", text: "단계가 없습니다. 점검 탭에서 단계를 먼저 만드세요." });
      return;
    }
    try {
      const { doc: next, id } = addActivity(doc, { phaseId, name: "새 활동", after: selected?.id });
      edit(next);
      setSelectedId(id);
      setFocusNameFor(id);
      if (selected) setNote({ kind: "ok", text: `'${selected.name}' 뒤에 새 활동을 이었습니다 — 이름을 적으세요` });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  /**
   * 이 프로젝트가 나온 템플릿이 **보관함에** 있으면 같은 id 로 다음 판을 낸다. 내장 템플릿에서 왔거나
   * 처음이면 새 id — 내장 id 를 그대로 쓰면 보관함의 것이 내장과 같은 이름으로 나란히 서서 헷갈린다.
   */
  const libraryOrigin = library.find((t) => t.id === doc.project.templateRef?.id) ?? null;
  const nextTemplateMeta = {
    id: libraryOrigin ? libraryOrigin.id : `custom-${Date.now().toString(36)}`,
    version: libraryOrigin ? libraryOrigin.version + 1 : 1,
  };

  const saveAsTemplate = async (input: { name: string; description: string; exportFile: boolean; useActuals: boolean }) => {
    if (busy.current) return;
    busy.current = true;
    setShowSaveTemplate(false);
    try {
      const template = toProjectTemplate(
        doc,
        { ...nextTemplateMeta, name: input.name, description: input.description },
        { durations: input.useActuals ? "actual" : "plan" },
      );
      await persistLibrary(upsertTemplate(library, template));
      // 이 순간 프로젝트는 그 판의 인스턴스다 — 뒤에 표준이 바뀌었을 때의 기준점
      edit(setTemplateRef(doc, { id: template.id, version: template.version }));
      let where = "보관함에";
      if (input.exportFile) {
        const saved = await adapter.save(
          { path: null, suggestedName: toTemplateFileName(template.name) },
          serializeTemplate(template),
          TEMPLATE_FILE,
        );
        if (saved) where = "보관함과 파일에";
      }
      setNote({ kind: "ok", text: `'${template.name}' v${template.version} 을(를) ${where} 저장했습니다 · ${TERM.templateItem} ${template.items.length}개` });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  /**
   * 흐름 지도 SVG 를 잠깐 빌린다. 다른 화면에 있으면 흐름으로 갔다가 돌아온다 —
   * **그리지 않은 것은 담을 수 없다.** 담지 못하면 요약에서 지도만 빠지고 나머지는 나온다.
   */
  const borrowFlowSvg = async (): Promise<{ svg: SVGSVGElement | null; restore: () => void }> => {
    const previous = { view, planView };
    const onFlow = view === "plan" && planView === "flow";
    if (!onFlow) {
      setView("plan");
      setPlanView("flow");
      await nextPaint();
    }
    return {
      svg: document.querySelector<SVGSVGElement>(`svg[aria-label="${FLOW_MAP_LABEL}"]`),
      restore: () => {
        if (onFlow) return;
        setView(previous.view);
        setPlanView(previous.planView);
      },
    };
  };

  /** 흐름도에서 그 활동을 고른다 — 오늘·점검·찾기에서 활동을 누르면 여기로 온다. */
  const showOnFlow = (id: string) => {
    setSelectedId(id);
    setView("plan");
    setPlanView("flow");
    setChainFor(null);
  };

  /** 이어 넣기를 연다. 기준은 고른 활동(없으면 첫 단계에 홀로). 표 보기에서는 흐름도로 간다. */
  const startChain = (anchorId: string | null = selectedId) => {
    const anchor = doc.activities.find((a) => a.id === anchorId);
    const phaseId = anchor?.phaseId ?? [...doc.phases].sort((a, b) => a.order - b.order)[0]?.id;
    if (!phaseId) {
      setNote({ kind: "bad", text: "단계가 없습니다. 점검 탭에서 단계를 먼저 만드세요." });
      return;
    }
    setConnectMode(false);
    setView("plan");
    if (planView === "table") setPlanView("flow");
    setChainFor({ anchorId: anchor?.id ?? null, phaseId });
  };

  const openMenu = (which: "file" | "export" | "baseline" | "view") => {
    setMenu((m) => (m === which ? null : which));
    if (which === "baseline") setBaselineLabel(doc.baseline?.label ?? "");
  };

  const applyEdit = (fn: () => CairnDoc) => {
    try {
      edit(fn());
      setMenu(null);
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  /** 엑셀 WBS — 업무·담당·날짜 열 + 단계 색으로 칠한 간트(이슈 #3). CSV 와 같은 순서·같은 값. */
  const exportXlsx = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const saved = await adapter.saveBinary(
        { path: null, suggestedName: toExportFileName(doc.project.name, "WBS", "xlsx", today) },
        wbsXlsx(doc, result, { today }),
        XLSX_FILE,
      );
      if (saved) setNote({ kind: "ok", text: "엑셀 WBS 로 내보냈습니다 — 날짜 칸이 단계 색으로 칠해져 있습니다" });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  /** 일정 표 → CSV. 내보내기 메뉴가 숨어 있는 동안 계획을 밖으로 가져가는 길이라 파일 메뉴에 둔다. */
  const exportCsv = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const saved = await adapter.save(
        { path: null, suggestedName: toExportFileName(doc.project.name, "일정표", "csv", today) },
        scheduleCsv(doc, result),
        CSV_FILE,
      );
      if (saved) setNote({ kind: "ok", text: "일정 표를 CSV 로 내보냈습니다 — 엑셀에서 바로 열립니다" });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  const exportSummary = async () => {
    if (busy.current) return;
    busy.current = true;
    setMenu(null);
    try {
      const { svg, restore } = await borrowFlowSvg();
      const map = svg ? serializeSvg(svg) : undefined;
      restore();
      const saved = await adapter.save(
        { path: null, suggestedName: toExportFileName(doc.project.name, "요약", "html", today) },
        summaryHtml({ doc, result, coverage: cov, today, svg: map, sourceName: name }),
        SUMMARY_FILE,
      );
      if (saved) {
        setNote({ kind: "ok", text: "요약을 HTML 한 장으로 내보냈습니다 — 파일 하나만 열면 됩니다" });
      }
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  /**
   * 일정표 그림 — 엑셀 WBS 와 같은 모델을 종이에 맞춰 그린 한 장(`core/ganttSvg`). 화면을 찍지 않으므로
   * 지금 보는 탭·배율과 상관없이 같은 그림이 나온다.
   */
  const ganttPng = async (): Promise<Blob> => {
    const img = ganttSvg(doc, result, { today });
    return svgTextToPngBlob(img.svg, img.width, img.height);
  };

  const exportGanttImage = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const bytes = new Uint8Array(await (await ganttPng()).arrayBuffer());
      const saved = await adapter.saveBinary(
        { path: null, suggestedName: toExportFileName(doc.project.name, VIEW_LABEL.timeline.ko, "png", today) },
        bytes,
        IMAGE_FILE,
      );
      if (saved) setNote({ kind: "ok", text: `${VIEW_LABEL.timeline.ko} 그림을 PNG 로 저장했습니다` });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  /** 클립보드로 — PPT·메신저에 바로 붙여넣기. 클립보드를 못 쓰는 환경이면 저장을 권한다. */
  const copyGanttImage = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error("이 환경에서는 그림을 클립보드에 넣을 수 없습니다 — '그림 저장'을 쓰세요");
      }
      // Promise 를 그대로 넘긴다 — 그림을 만드는 동안 클릭의 사용자 활성화가 끊겨도 쓰기가 막히지 않는다
      await navigator.clipboard.write([new ClipboardItem({ "image/png": ganttPng() })]);
      setNote({ kind: "ok", text: `${VIEW_LABEL.timeline.ko} 그림을 복사했습니다 — PPT·메신저에 붙여넣으세요` });
    } catch (e) {
      const msg = (e as Error).message;
      setNote({ kind: "bad", text: msg.includes("그림") ? msg : `그림을 복사하지 못했습니다 — '그림 저장'을 쓰세요 (${msg})` });
    } finally {
      busy.current = false;
    }
  };

  /**
   * 흐름도 그림 — 잠시 흐름도로 가서 **전체 기간이 약 2000px 에 들어가는 배율**로, 선택을 풀고 그린 뒤
   * 단계 이름 칸을 붙여 찍는다(`view/export/flowImage`). 찍고 나면 보던 화면·배율·선택으로 돌아간다.
   */
  const captureFlowPng = async (): Promise<Blob> => {
    const previous = { view, planView, pxPerDay, selectedId };
    const domain = padDomain(result.projectStart, result.projectFinish);
    setView("plan");
    setPlanView("flow");
    setSelectedId(null);
    setPxPerDay(fitPxPerDay(diffDays(domain.start, domain.end) + 1));
    try {
      await nextPaint();
      await nextPaint();
      const svg = document.querySelector<SVGSVGElement>(`svg[aria-label="${FLOW_MAP_LABEL}"]`);
      if (!svg) throw new Error(`${TERM.flowMap}를 찾지 못했습니다`);
      const img = flowExportSvg(svg);
      return await svgTextToPngBlob(img.svg, img.width, img.height);
    } finally {
      setView(previous.view);
      setPlanView(previous.planView);
      setPxPerDay(previous.pxPerDay);
      setSelectedId(previous.selectedId);
    }
  };

  const copyFlowImage = async () => {
    if (busy.current) return;
    busy.current = true;
    setMenu(null);
    try {
      if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
        throw new Error(`이 환경에서는 그림을 클립보드에 넣을 수 없습니다 — '${TERM.flowMap} 그림 저장'을 쓰세요`);
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": captureFlowPng() })]);
      setNote({ kind: "ok", text: `${TERM.flowMap} 그림을 복사했습니다 — PPT·메신저에 붙여넣으세요` });
    } catch (e) {
      const msg = (e as Error).message;
      setNote({ kind: "bad", text: msg.includes("그림") ? msg : `그림을 복사하지 못했습니다 — '그림 저장'을 쓰세요 (${msg})` });
    } finally {
      busy.current = false;
    }
  };

  const exportFlowImage = async () => {
    if (busy.current) return;
    busy.current = true;
    setMenu(null);
    try {
      const bytes = new Uint8Array(await (await captureFlowPng()).arrayBuffer());
      const saved = await adapter.saveBinary(
        { path: null, suggestedName: toExportFileName(doc.project.name, TERM.flowMap, "png", today) },
        bytes,
        IMAGE_FILE,
      );
      if (saved) setNote({ kind: "ok", text: `${TERM.flowMap}를 PNG 로 내보냈습니다` });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    } finally {
      busy.current = false;
    }
  };

  const printSummary = async () => {
    setMenu(null);
    try {
      const { svg, restore } = await borrowFlowSvg();
      const map = svg ? serializeSvg(svg) : undefined;
      restore();
      printHtml(summaryHtml({ doc, result, coverage: cov, today, svg: map, sourceName: name }));
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  /** 가져온 템플릿은 보관함에 들어간다 — 다음에 또 파일을 찾지 않아도 된다. */
  const importTemplate = async () => {
    try {
      const opened = await adapter.open(TEMPLATE_FILE);
      if (!opened) return;
      const template = parseTemplate(opened.text);
      await persistLibrary(upsertTemplate(library, template));
      setNote({ kind: "ok", text: `템플릿 '${template.name}' v${template.version} 을(를) 보관함에 넣었습니다` });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  const removeFromLibrary = async (id: string) => {
    const gone = library.find((t) => t.id === id);
    await persistLibrary(removeTemplate(library, id));
    if (gone) setNote({ kind: "ok", text: `'${gone.name}' 을(를) 보관함에서 뺐습니다. 이미 만든 프로젝트는 그대로입니다` });
  };

  // ── 현황판 ───────────────────────────────────────────────────────────────
  /**
   * 읽는 곳을 읽어 표를 만든다. 못 읽은 파일도 한 줄이다(`buildDashboard`). 지금 연 문서가 저장 대기 중이면
   * 먼저 저장한다 — 안 그러면 방금 고친 것이 표에 없어 "왜 안 바뀌지"가 된다.
   */
  const readBoard = useCallback(
    async (sources: DashboardSources) => {
      setBoardLoading(true);
      try {
        if (dirty && path) await doSave(false);
        const batch: OpenedBatch =
          sources.kind === "folder" ? await adapter.readFolder(sources.path) : await adapter.readPaths(sources.paths);
        const inputs = [
          ...batch.files.map((f) => ({ path: f.path, fileName: f.name, text: f.text })),
          ...batch.failed.map((f) => ({ path: f.path, fileName: f.name, error: f.error })),
        ];
        setBoardEntries(buildDashboard(inputs, { today, parse: parseDoc }));
        setBoardSources(sources);
        await adapter.writeAppData(APP_DATA.dashboard, serializeDashboardSources(sources));
      } catch (e) {
        setNote({ kind: "bad", text: (e as Error).message });
      } finally {
        setBoardLoading(false);
      }
    },
    [adapter, dirty, path, doSave, today],
  );

  const pickBoardFolder = async () => {
    try {
      const folder = await adapter.pickFolder();
      if (folder) await readBoard({ kind: "folder", path: folder });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  const pickBoardFiles = async () => {
    try {
      const paths = await adapter.pickMany();
      if (paths) await readBoard({ kind: "files", paths });
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  /** 행을 누르면 그 파일을 연다 — 고치는 것은 여기서부터다. 아침 순서대로 오늘 화면으로 간다. */
  const openFromBoard = async (row: DashboardRow) => {
    try {
      const opened = await adapter.openPath(row.path);
      load(opened.text, opened.path, opened.name);
      setView("today");
    } catch (e) {
      setNote({ kind: "bad", text: (e as Error).message });
    }
  };

  // 현황판에 들어올 때마다 다시 읽는다 — 다른 탭에서 고친 것이 저장됐으면 표도 바뀌어야 한다.
  // 읽는 곳을 아직 정하지 않았으면 아무것도 하지 않는다. 의존성에 readBoard 를 넣지 않는 이유:
  // dirty/path 로 바뀌므로 탭에 있는 동안 편집마다 다시 읽게 된다 — 진입 시 한 번이면 된다.
  const readBoardRef = useRef(readBoard);
  readBoardRef.current = readBoard;
  useEffect(() => {
    if (view === "board" && boardSources) void readBoardRef.current(boardSources);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const boardTotals = useMemo(() => dashboardTotals(boardEntries ?? []), [boardEntries]);

  // 단축키. 최신 값을 읽도록 핸들러는 ref 에 두고 리스너는 한 번만 단다.
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      // 가장 안쪽의 것부터 하나씩 닫는다
      if (connectMode) setConnectMode(false);
      else if (chainFor) setChainFor(null);
      else {
        setSelectedId(null);
        setMenu(null);
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const key = e.key.toLowerCase();
      // 입력칸 안에서도 문서 되돌리기로 잡는다. 값이 문서에서 오는 제어 컴포넌트라
      // 브라우저의 텍스트 되돌리기는 어차피 아무것도 되돌리지 못한다.
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redo();
      } else if (key === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (key === "s") {
        e.preventDefault();
        void doSave(e.shiftKey);
      } else if (key === "o") {
        e.preventDefault();
        void doOpen();
      }
      return;
    }
    if (e.altKey || typing(e.target) || view !== "plan") return;
    if (e.key === "c" || e.key === "C" || e.key === "ㅊ") {
      if (planView === "table") return;
      e.preventDefault();
      setChainFor(null);
      setConnectMode((on) => !on);
    } else if (e.key === "N" || (e.key === "ㅜ" && e.shiftKey)) {
      e.preventDefault();
      startChain();
    } else if (e.key === "n" || e.key === "ㅜ") {
      e.preventDefault();
      addHere();
    } else if ((e.key === "l" || e.key === "ㅣ") && selectedId) {
      e.preventDefault();
      setChainFor(null);
      setLinkRequest((n) => n + 1);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  const lateCount = result.alerts.filter((a) => a.kind === "late").length;
  const isExample = path === null && showGuide;
  const preset = presetFor(pxPerDay);

  /**
   * ⋯ 메뉴 항목. 자주 안 누르는 파일 동작은 전부 여기 — 머리는 두 줄로(2026-11-27 검토안 7번).
   * **묶음 셋(파일·계획·내보내기)** 으로 나누고 설명은 한 줄 아래 작게. 그림은 한 줄에 복사·저장을
   * 나란히 둔다 — 항목 14개가 세로로 늘어서 어지럽다는 이슈 #5.
   */
  const fileGroups: ReadonlyArray<{ title: string; items: ReadonlyArray<MenuEntry> }> = [
    {
      title: "파일",
      items: [
        { label: "새 프로젝트", hint: "템플릿에서 시작합니다", run: () => setShowNewProject(true) },
        { label: "열기", hint: "파일에서 엽니다", run: () => void doOpen(), keys: "Ctrl+O" },
        { label: "저장", hint: path ? "지금 파일에 씁니다(자동 저장도 됩니다)" : "처음 저장할 곳을 고릅니다", run: () => void doSave(false), keys: "Ctrl+S" },
        { label: "다른 이름으로 저장", hint: "새 파일로 저장합니다", run: () => void doSave(true), keys: "Ctrl+Shift+S" },
      ],
    },
    {
      title: "계획",
      items: [
        { label: TERM.baseline, hint: doc.baseline ? `지금 ${doc.baseline.label ?? doc.baseline.savedAt} — 다시 잡기·이름·지우기` : "지금 계획을 얼려 두고 뒤에 견줍니다", run: () => openMenu("baseline"), keepOpen: true },
        { label: "템플릿으로 저장", hint: "보관함에 넣어 다음 프로젝트에 쓴다", run: () => setShowSaveTemplate(true) },
        { label: VIEW_LABEL.board.ko, hint: "여러 .cairn 파일을 한 표로 봅니다", run: () => setView("board") },
        { label: "예시 열기", hint: "내장 예시 프로젝트", run: reset },
      ],
    },
    {
      title: "내보내기",
      items: [
        { label: "엑셀 WBS (xlsx)", hint: "업무·담당·날짜와 색칠한 일정 칸 — 보고·공유용", run: () => void exportXlsx() },
        { label: "엑셀용 표 (CSV)", hint: "일정 표를 엑셀에서 열 수 있게", run: () => void exportCsv() },
      ],
    },
  ];
  /** 그림 — 한 줄에 [복사] [PNG 저장]. 접근성 이름은 "일정표 그림 복사"처럼 온전히. */
  const imageRows: ReadonlyArray<{ label: string; hint: string; copy: () => void; save: () => void }> = [
    { label: `${VIEW_LABEL.timeline.ko} 그림`, hint: "WBS 표와 막대, 한 장", copy: () => void copyGanttImage(), save: () => void exportGanttImage() },
    { label: `${TERM.flowMap} 그림`, hint: "관계가 보이는 그림, 단계 이름 포함", copy: () => void copyFlowImage(), save: () => void exportFlowImage() },
  ];

  const commands: PaletteCommand[] = [
    { id: "add", label: "새 활동", hint: "고른 활동 뒤에", keys: "N", run: () => { setView("plan"); addHere(); } },
    { id: "chain", label: "이어 넣기", hint: "여러 활동을 Enter 로", keys: "Shift+N", run: () => startChain() },
    { id: "connect", label: "잇기 모드", hint: "차례로 눌러 잇기", keys: "C", run: () => { setView("plan"); setPlanView("flow"); setChainFor(null); setConnectMode(true); } },
    { id: "today", label: "오늘 보기", run: () => setView("today") },
    { id: "flow", label: "흐름도 보기", run: () => { setView("plan"); setPlanView("flow"); } },
    { id: "timeline", label: "일정표 보기", run: () => { setView("plan"); setPlanView("timeline"); } },
    { id: "table", label: "표 보기", run: () => { setView("plan"); setPlanView("table"); } },
    { id: "coverage", label: "점검 — 결정할 것", run: () => setView("coverage") },
    { id: "save", label: "저장", keys: "Ctrl+S", run: () => void doSave(false) },
    { id: "open", label: "열기", keys: "Ctrl+O", run: () => void doOpen() },
    { id: "new", label: "새 프로젝트", run: () => setShowNewProject(true) },
    { id: "baseline", label: TERM.baseline, run: () => openMenu("baseline") },
    { id: "board", label: VIEW_LABEL.board.ko, run: () => setView("board") },
  ];

  const chip = (tone: "calc" | "critical" | "criticalSoft" | "ok" | "warn"): React.CSSProperties => ({
    display: "inline-flex",
    gap: 4,
    alignItems: "center",
    fontSize: 12,
    borderRadius: 999,
    padding: "1px 9px",
    whiteSpace: "nowrap",
    border: "1px solid",
    ...(tone === "calc"
      ? { background: T.calcBg, borderColor: T.calcLine, color: T.calc }
      : tone === "critical"
        ? { background: T.critical, borderColor: T.critical, color: T.onStrong, fontWeight: 700 }
        : tone === "criticalSoft"
          ? { background: T.criticalBg, borderColor: T.criticalLine, color: T.critical }
          : tone === "ok"
            ? { background: T.okBg, borderColor: T.okLine, color: T.ok }
            : { background: T.warnBg, borderColor: T.warnLine, color: T.warn }),
  });

  const segButton = (on: boolean, first: boolean, last: boolean): React.CSSProperties => ({
    font: "inherit",
    border: `1px solid ${T.rule}`,
    borderLeft: first ? `1px solid ${T.rule}` : "none",
    borderRadius: first ? "6px 0 0 6px" : last ? "0 6px 6px 0" : 0,
    background: on ? T.ink : T.surface,
    color: on ? T.surface : T.ink2,
    fontWeight: on ? 600 : 400,
    padding: "3px 10px",
    fontSize: 12.5,
    cursor: "pointer",
  });

  const rightPanel = chainFor ? (
    <aside style={{ background: T.surface, borderLeft: `1px solid ${T.rule}`, overflow: "auto", height: "100%", padding: "14px 16px 40px", borderTop: `4px solid ${T.act}` }}>
      <ChainEntry
        key={`${chainFor.anchorId}:${chainFor.phaseId}`}
        doc={doc}
        anchorId={chainFor.anchorId}
        phaseId={chainFor.phaseId}
        onClose={() => setChainFor(null)}
        onApply={(next, ids) => {
          edit(next);
          setChainFor(null);
          setSelectedId(ids[ids.length - 1] ?? null);
          setNote({ kind: "ok", text: `활동 ${ids.length}개를 이어 넣었습니다 — Ctrl+Z 한 번이면 통째로 되돌아갑니다` });
        }}
      />
    </aside>
  ) : (
    <Inspector
      doc={doc}
      result={result}
      selectedId={selectedId}
      onSelect={setSelectedId}
      onChange={edit}
      canLinkFiles={adapter.canLinkFiles}
      onPickFilePath={() => adapter.pickAnyFile()}
      onOpenFilePath={(path) => adapter.openExternally(path)}
      focusNameFor={focusNameFor}
      onNameFocused={() => setFocusNameFor(null)}
      today={today}
      onStartChain={() => startChain()}
      linkRequest={linkRequest}
    />
  );

  // 높이는 `100vh` 가 아니라 `100%` 다 — vh 는 스크롤바 유무에 따라 흔들린다.
  // `index.html` 의 리셋이 html·body·#root 를 100% 로 잡아 여기까지 내려온다.
  return (
    <main style={{ font: `13.5px/1.5 ${FONT}`, fontVariantNumeric: "tabular-nums", color: T.ink, background: T.paper, height: "100%", display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
      <header style={{ background: T.surface, borderBottom: `1px solid ${T.rule}` }}>
        {/* ── 1줄: 무엇을 보고 있나 · 지금 상태 · 되돌리기 · ⋯ ── */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "8px 16px" }}>
          <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.01em" }}>Cairn</span>
          {web && (
            <span
              title="계속 고쳐 가는 중입니다 — 파일 형식은 다음 판에서도 열리게 유지합니다"
              style={{ fontSize: 10.5, fontWeight: 700, color: T.warn, background: T.warnBg, border: `1px solid ${T.warnLine}`, borderRadius: 999, padding: "2px 7px" }}
            >
              베타
            </span>
          )}
          {/* 이름·코드·담당자는 제자리에서 고친다 — 만든 뒤 바꿀 길이 없었다 */}
          <DraftInput
            value={doc.project.name}
            aria-label="프로젝트 이름"
            title="프로젝트 이름 — 눌러서 고칩니다"
            onCommit={(name) => editHead({ name })}
            style={{ ...headField, fontSize: 15.5, fontWeight: 700, letterSpacing: "-0.015em", minWidth: 120, maxWidth: 420 }}
          />
          <DraftInput
            value={doc.project.code ?? ""}
            allowEmpty
            placeholder="코드"
            aria-label="프로젝트 코드"
            title="프로젝트 코드 (예: EQ-2026-014) — 비워도 됩니다"
            onCommit={(code) => editHead({ code })}
            style={{ ...headField, minWidth: 40, maxWidth: 160, color: T.ink2, fontSize: 12.5 }}
          />
          <DraftInput
            value={doc.project.owner ?? ""}
            allowEmpty
            placeholder="PM"
            aria-label="프로젝트 담당자"
            title="프로젝트 담당자(PM) — 비워도 됩니다"
            onCommit={(owner) => editHead({ owner })}
            style={{ ...headField, minWidth: 36, maxWidth: 140, color: T.ink2, fontSize: 12.5 }}
          />

          {/* 지표 — 계산값은 회청, 결정할 것은 빨강 */}
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ ...chip("calc"), gap: 6, padding: "0 4px 0 9px" }} title={`${TERM.start} — ${TERM.startHint}`}>
              {TERM.start}
              <input
                type="date"
                value={doc.project.anchor.start}
                onChange={(e) => setStart(e.target.value)}
                style={{ border: 0, background: "transparent", font: "inherit", fontSize: 12, color: T.ink, padding: "1px 2px" }}
              />
            </label>
            <span style={chip("calc")}>
              {TERM.finish} <b style={{ color: T.ink }}>{result.projectFinish}</b>
            </span>
            <span style={chip("criticalSoft")} title={TERM.criticalPathHint}>
              {TERM.criticalPath} <b>{result.criticalPath.length}</b>
            </span>
            {cov.undecided > 0 ? (
              <button style={{ ...chip("critical"), font: "inherit", fontSize: 12, fontWeight: 700, cursor: "pointer" }} onClick={() => setView("coverage")} title="점검 화면의 '결정할 것'으로 갑니다">
                {ADOPTION_LABEL.undecided} {cov.undecided} →
              </button>
            ) : (
              <span style={chip("ok")}>✓ {ADOPTION_LABEL.undecided} 없음</span>
            )}
            {lateCount > 0 && <span style={{ ...chip("critical") }}>지연 {lateCount}</span>}
            {baseDiff && (
              <span style={chip(baseDiff.finishShift > 0 ? "criticalSoft" : baseDiff.finishShift < 0 ? "ok" : "calc")} title={`${TERM.baseline} ${baseDiff.label} (${baseDiff.savedAt}) 대비 종료일 변화`}>
                {TERM.vsBaseline} <b>{baseDiff.finishShift > 0 ? `+${baseDiff.finishShift}` : baseDiff.finishShift}</b>일
              </span>
            )}
          </span>

          {isExample && (
            <span role="note" style={{ ...chip("warn"), gap: 8 }}>
              <b>지금 보는 것은 예시입니다</b>
              <button onClick={() => setShowNewProject(true)} style={{ font: "inherit", fontSize: 12, fontWeight: 700, border: 0, background: T.act, color: T.onStrong, borderRadius: 999, padding: "0 9px", cursor: "pointer" }}>
                새 프로젝트
              </button>
              <button onClick={() => setShowGuide(false)} aria-label="안내 닫기" style={{ font: "inherit", fontSize: 12, border: 0, background: "none", color: T.warn, cursor: "pointer", padding: 0 }}>
                ✕
              </button>
            </span>
          )}

          <span style={{ marginLeft: "auto", display: "flex", gap: 4, alignItems: "center" }}>
            {web && (
              <a href="#about" style={{ fontSize: 12, color: T.ink2, marginRight: 6 }}>
                사용법·소개 ↓
              </a>
            )}
            {dirty ? (
              <button
                onClick={() => void doSave(false)}
                title={path ? "곧 자동 저장됩니다 — 지금 저장하려면 누르세요 (Ctrl+S)" : "아직 파일이 없습니다 — 눌러서 저장할 곳을 고르세요 (Ctrl+S)"}
                style={{ font: "inherit", fontSize: 12, border: 0, background: "none", color: T.critical, cursor: "pointer", padding: "2px 4px" }}
              >
                ● 저장 안 됨
              </button>
            ) : path ? (
              <span style={{ fontSize: 12, color: T.ok, fontWeight: 600 }} title={path}>✓ 저장됨</span>
            ) : null}
            <button onClick={undo} disabled={!canUndo(history)} title="되돌리기 (Ctrl+Z)" aria-label="되돌리기" style={{ ...iconButton, ...(canUndo(history) ? {} : { color: T.ghost, cursor: "default" }) }}>
              ↶
            </button>
            <button onClick={redo} disabled={!canRedo(history)} title="다시 실행 (Ctrl+Shift+Z)" aria-label="다시 실행" style={{ ...iconButton, ...(canRedo(history) ? {} : { color: T.ghost, cursor: "default" }) }}>
              ↷
            </button>
            <button onClick={() => setPaletteOpen(true)} title="찾기·명령 (Ctrl+K)" aria-label="찾기·명령" style={{ ...iconButton, fontSize: 13 }}>
              ⌕
            </button>
            <span ref={menuRef} style={{ position: "relative", display: "inline-flex" }}>
              <button
                style={{ ...iconButton, fontWeight: 700 }}
                onClick={() => openMenu("file")}
                aria-expanded={menu === "file" || menu === "baseline" || menu === "export"}
                aria-haspopup="menu"
                aria-label="파일 메뉴"
                title="새 프로젝트·열기·저장·기준 계획·템플릿·현황판"
              >
                ⋯
              </button>
              {menu === "file" && (
                <div role="menu" style={{ ...dropdown, width: 260, maxHeight: "calc(100vh - 60px)", overflowY: "auto" }}>
                  <div style={{ padding: "4px 9px 6px", fontSize: 11.5, color: T.ink3, borderBottom: `1px solid ${T.ruleSoft}`, marginBottom: 4 }} title={path ?? undefined}>
                    {name} · {adapter.kind === "tauri" ? "데스크톱" : "브라우저"}
                  </div>
                  {fileGroups.map((group, gi) => (
                    <div key={group.title} role="group" aria-label={group.title} style={gi > 0 ? menuGroupRule : undefined}>
                      <span style={menuGroupTitle}>{group.title}</span>
                      {group.items.map((item) => (
                        <button
                          key={item.label}
                          role="menuitem"
                          title={item.hint}
                          style={menuRow}
                          onClick={() => {
                            if (!item.keepOpen) setMenu(null);
                            item.run();
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = T.actBg)}
                          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                        >
                          <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            {item.label}
                            {item.keys && <span style={{ color: T.ink3, fontSize: 11 }}>{item.keys}</span>}
                          </span>
                        </button>
                      ))}
                      {group.title === "내보내기" && (
                        <>
                          {imageRows.map((row) => (
                            <div key={row.label} title={row.hint} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 9px" }}>
                              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: T.ink }}>{row.label}</span>
                              {(
                                [
                                  ["복사", `${row.label} 복사`, row.copy, "클립보드로 — PPT·메신저에 Ctrl+V"],
                                  ["PNG 저장", `${row.label} 저장 (PNG)`, row.save, "PNG 파일로 저장"],
                                ] as const
                              ).map(([text, name, run, tip]) => (
                                <button
                                  key={text}
                                  role="menuitem"
                                  aria-label={name}
                                  title={tip}
                                  style={menuChip}
                                  onClick={() => {
                                    setMenu(null);
                                    run();
                                  }}
                                  onMouseEnter={(e) => (e.currentTarget.style.background = T.actBg)}
                                  onMouseLeave={(e) => (e.currentTarget.style.background = T.surface)}
                                >
                                  {text}
                                </button>
                              ))}
                            </div>
                          ))}
                          {FEATURES.export && (
                            <button role="menuitem" style={menuItem} onClick={() => openMenu("export")}>
                              내보내기<span style={menuHint}>{`요약 한 장·${TERM.flowMap} 그림`}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                  {recent.length > 0 && (
                    <div style={{ borderTop: `1px solid ${T.ruleSoft}`, marginTop: 4, paddingTop: 4 }}>
                      <span style={{ ...menuHint, padding: "2px 9px" }}>최근 파일</span>
                      {recent.slice(0, 5).map((r) => (
                        <button
                          key={r.path}
                          role="menuitem"
                          style={{ ...menuItem, padding: "5px 9px" }}
                          title={r.path}
                          onClick={() => {
                            setMenu(null);
                            void doOpenRecent(r);
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = T.actBg)}
                          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                        >
                          {r.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {menu === "baseline" && (
                <div role="menu" style={{ ...dropdown, width: 280 }}>
                  <p style={{ margin: 0, padding: "6px 9px", fontSize: 11.5, color: T.ink3, lineHeight: 1.5 }}>
                    {doc.baseline ? (
                      <>
                        지금 {TERM.baseline} <b style={{ color: T.ink }}>{doc.baseline.label ?? doc.baseline.savedAt}</b> · {doc.baseline.savedAt}
                      </>
                    ) : (
                      <>지금 계획을 얼려 두면 뒤에 무엇이 얼마나 밀렸는지 견줄 수 있습니다.</>
                    )}
                  </p>
                  <input
                    value={baselineLabel}
                    placeholder="이름 (예: 계약 시점)"
                    aria-label={`${TERM.baseline} 이름`}
                    onChange={(e) => setBaselineLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter") applyEdit(() => setBaseline(doc, { savedAt: today, label: baselineLabel }));
                    }}
                    style={{ width: "calc(100% - 10px)", margin: "0 5px 5px", border: `1px solid ${T.rule}`, borderRadius: 5, padding: "4px 7px", font: "inherit", fontSize: 12 }}
                  />
                  <button style={menuItem} onClick={() => applyEdit(() => setBaseline(doc, { savedAt: today, label: baselineLabel }))}>
                    {doc.baseline ? "지금 계획으로 다시 잡기" : `지금 계획을 ${TERM.baseline}으로`}
                    <span style={menuHint}>얼리는 것은 그때의 입력입니다 — 볼 때마다 다시 계산합니다</span>
                  </button>
                  {doc.baseline && (
                    <>
                      <button style={menuItem} onClick={() => applyEdit(() => renameBaseline(doc, baselineLabel))}>
                        이름만 바꾸기
                        <span style={menuHint}>얼려 둔 입력은 건드리지 않습니다</span>
                      </button>
                      <button style={{ ...menuItem, color: T.critical }} onClick={() => applyEdit(() => clearBaseline(doc))}>
                        {TERM.baseline} 지우기
                      </button>
                    </>
                  )}
                </div>
              )}
              {FEATURES.export && menu === "export" && (
                <div role="menu" style={{ ...dropdown, width: 244 }}>
                  {(
                    [
                      ["요약 HTML 저장", `${TERM.flowMap}까지 담은 완결형 한 장`, exportSummary],
                      [`${TERM.flowMap} PNG 저장`, "보고서에 붙일 그림", exportFlowImage],
                      ["요약 인쇄 (PDF)", "인쇄 대화상자에서 PDF 로 저장", printSummary],
                    ] as const
                  ).map(([label, hint, run]) => (
                    <button key={label} style={menuItem} onClick={() => void run()}>
                      {label}
                      <span style={menuHint}>{hint}</span>
                    </button>
                  ))}
                </div>
              )}
            </span>
          </span>
        </div>

        {/* ── 2줄: 탭 · 계획 보기 도구 ── */}
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "0 16px", background: T.surfaceAlt, borderTop: `1px solid ${T.ruleSoft}` }}>
          <nav style={{ display: "flex", gap: 2 }} role="tablist">
            {[...VIEWS, ...(view === "board" ? [{ id: "board" as const, ...VIEW_LABEL.board }] : [])].map((v) => (
              <button
                key={v.id}
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                style={{
                  padding: "8px 13px 6px",
                  border: "none",
                  borderBottom: `3px solid ${view === v.id ? T.act : "transparent"}`,
                  background: "none",
                  font: "inherit",
                  fontWeight: view === v.id ? 700 : 400,
                  color: view === v.id ? T.ink : T.ink2,
                  cursor: "pointer",
                }}
              >
                {v.ko}
                <small style={{ color: T.ink3, fontSize: 10.5, marginLeft: 5 }}>{v.en}</small>
                {v.id === "today" && attentionItems.some((i) => i.severity === 3) && <span style={{ color: T.critical, marginLeft: 5 }}>●</span>}
                {v.id === "coverage" && cov.undecided > 0 && (
                  <span style={{ background: T.critical, color: T.onStrong, marginLeft: 5, fontSize: 10.5, fontWeight: 700, borderRadius: 999, padding: "0 6px" }}>{cov.undecided}</span>
                )}
                {v.id === "board" && boardTotals.urgent > 0 && (
                  <span style={{ color: T.critical, marginLeft: 5 }} title={`지금 볼 것이 있는 프로젝트 ${boardTotals.urgent}개`}>●</span>
                )}
              </button>
            ))}
          </nav>

          {view === "plan" && (
            <span style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "4px 0" }}>
              <span role="group" aria-label="계획 보기" style={{ display: "flex" }}>
                {PLAN_VIEWS.map((pv, i) => (
                  <button
                    key={pv.id}
                    aria-pressed={planView === pv.id}
                    onClick={() => {
                      setPlanView(pv.id);
                      if (pv.id !== "flow") setConnectMode(false);
                    }}
                    style={segButton(planView === pv.id, i === 0, i === PLAN_VIEWS.length - 1)}
                  >
                    {pv.ko}
                  </button>
                ))}
              </span>
              {planView !== "table" && (
                <span role="group" aria-label="축척" style={{ display: "flex", alignItems: "center" }}>
                  {ZOOM_LEVELS.map((z, i) => (
                    <button key={z.id} aria-pressed={preset?.id === z.id} onClick={() => setPxPerDay(z.pxPerDay)} style={segButton(preset?.id === z.id, i === 0, i === ZOOM_LEVELS.length - 1)}>
                      {z.label}
                    </button>
                  ))}
                  {!preset && (
                    <span style={{ fontSize: 11, color: T.ink3, marginLeft: 6 }} title="Ctrl+휠로 바꾼 배율">
                      {Math.round((pxPerDay / ZOOM_LEVELS[1].pxPerDay) * 100)}%
                    </span>
                  )}
                </span>
              )}
              {planView === "flow" && (
                <span style={{ position: "relative" }}>
                  <button
                    onClick={() => openMenu("view")}
                    aria-expanded={menu === "view"}
                    style={{ ...toolButton, ...(criticalOnly || !showUndecided ? { borderColor: T.act, color: T.act } : {}) }}
                  >
                    보기 ▾
                  </button>
                  {menu === "view" && (
                    <div role="menu" style={{ ...dropdown, width: 220, padding: 8, display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>
                      <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
                        <input type="checkbox" checked={criticalOnly} onChange={(e) => setCriticalOnly(e.target.checked)} />
                        {TERM.criticalPath}만
                      </label>
                      <label style={{ display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
                        <input type="checkbox" checked={showUndecided} onChange={(e) => setShowUndecided(e.target.checked)} />
                        {ADOPTION_LABEL.undecided} 표시
                      </label>
                      <div style={{ borderTop: `1px solid ${T.ruleSoft}`, paddingTop: 6, display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5, color: T.ink2 }}>
                        <span title={TERM.criticalPathHint}><i style={legendLine(T.critical)} />{TERM.criticalPath}</span>
                        <span title={TERM.floatHint}><i style={legendLine(T.ghost, "dashed")} />{TERM.float}</span>
                        <span><i style={{ ...legendLine(T.critical, "dashed"), width: 14 }} />{ADOPTION_LABEL.undecided} — 결정 필요</span>
                        <span style={{ color: T.ink3 }}>Ctrl+휠 확대·축소 · Shift+휠 가로 이동</span>
                      </div>
                    </div>
                  )}
                </span>
              )}
              {planView !== "table" && (
                <>
                  <button style={toolButton} onClick={addHere} title="고른 활동 뒤에 하나 (N)">
                    + 활동 추가
                  </button>
                  <button style={toolButton} onClick={() => startChain()} title="여러 활동을 Enter 로 이어서 (Shift+N)">
                    + 이어 넣기
                  </button>
                </>
              )}
              {planView === "flow" && (
                <button
                  aria-pressed={connectMode}
                  onClick={() => {
                    setChainFor(null);
                    setConnectMode((on) => !on);
                  }}
                  title="잇기 모드 (C) — 활동을 차례로 눌러 잇습니다"
                  style={{ ...toolButton, ...(connectMode ? { background: T.act, borderColor: T.act, color: T.onStrong, fontWeight: 700 } : { borderColor: T.actLine, color: T.act, fontWeight: 600 }) }}
                >
                  ⛓ 잇기{connectMode ? " 끝내기" : ""}
                </button>
              )}
            </span>
          )}
        </div>

        {external && (
          <div
            role="alert"
            style={{ margin: "8px 16px", padding: "8px 11px", borderRadius: 6, fontSize: 12.5, background: T.warnBg, border: `1px solid ${T.warnLine}`, color: T.ink, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}
          >
            <span style={{ flex: 1, minWidth: 240 }}>
              <b>{name}</b> 이(가) 바깥에서 바뀌었습니다.{" "}
              {external.kind === "conflict"
                ? "여기에도 저장 안 된 편집이 있어 어느 쪽을 남길지 정할 때까지 저장하지 않습니다."
                : `바뀐 내용을 읽을 수 없습니다 — ${external.error}`}
            </span>
            {external.kind === "conflict" && (
              <button style={button} onClick={acceptExternal} title="디스크의 내용을 받아들이고 여기서 한 편집은 버립니다">
                디스크 내용으로 다시 읽기
              </button>
            )}
            <button
              style={{ ...button, borderColor: T.critical, color: T.critical }}
              onClick={overwriteExternal}
              title="디스크의 내용을 이 화면의 내용으로 덮어씁니다 (이전 내용은 .bak1 에 남습니다)"
            >
              내 편집으로 덮어쓰기
            </button>
          </div>
        )}
      </header>

      {/* 알림은 화면을 밀지 않는다 — 위에 떠 있다가 사라진다(실패는 닫을 때까지) */}
      {note && (
        <div
          role={note.kind === "bad" ? "alert" : undefined}
          aria-live="polite"
          style={{
            position: "absolute",
            top: 122,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 60,
            maxWidth: "min(720px, calc(100% - 32px))",
            padding: "7px 12px",
            borderRadius: 7,
            fontSize: 12.5,
            background: note.kind === "ok" ? T.okBg : T.criticalBg,
            border: `1px solid ${note.kind === "ok" ? T.okLine : T.criticalLine}`,
            color: note.kind === "ok" ? T.ok : T.critical,
            whiteSpace: "pre-wrap",
            boxShadow: "0 6px 18px rgba(17,26,35,0.14)",
            display: "flex",
            gap: 10,
            alignItems: "flex-start",
          }}
        >
          <span>{note.text}</span>
          <button onClick={() => setNote(null)} aria-label="알림 닫기" style={{ font: "inherit", border: 0, background: "none", color: "inherit", cursor: "pointer", padding: 0 }}>
            ✕
          </button>
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        {view === "today" && (
          <TodayPanel
            doc={doc}
            result={result}
            coverage={cov}
            items={attentionItems}
            onSelect={showOnFlow}
          />
        )}
        {view === "plan" && planView === "flow" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 344px", height: "100%" }}>
            <FlowMap
              doc={doc}
              result={result}
              pxPerDay={pxPerDay}
              today={today}
              selectedId={selectedId}
              onSelect={setSelectedId}
              showUndecided={showUndecided}
              criticalOnly={criticalOnly}
              onChange={edit}
              onZoom={setPxPerDay}
              onStartChain={(id) => startChain(id)}
              connectMode={connectMode}
              onError={(text) => setNote({ kind: "bad", text })}
            />
            {rightPanel}
          </div>
        )}
        {view === "plan" && planView === "timeline" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 344px", height: "100%" }}>
            <Timeline doc={doc} result={result} pxPerDay={pxPerDay} today={today} selectedId={selectedId} onSelect={setSelectedId} onChange={edit} onZoom={setPxPerDay} />
            {rightPanel}
          </div>
        )}
        {view === "coverage" && (
          <CoveragePanel
            doc={doc}
            template={doc.template}
            coverage={cov}
            templates={[...library, ...BUILT_IN_TEMPLATES]}
            onChange={edit}
            onSelect={showOnFlow}
          />
        )}
        {view === "plan" && planView === "table" && (
          <TablePanel doc={doc} result={result} coverage={cov} diff={baseDiff} selectedId={selectedId} onSelect={setSelectedId} />
        )}
        {view === "board" && (
          <DashboardPanel
            entries={boardEntries}
            sources={boardSources}
            today={today}
            loading={boardLoading}
            canPickFolder={adapter.canPickFolder}
            currentPath={path}
            onPickFolder={() => void pickBoardFolder()}
            onPickFiles={() => void pickBoardFiles()}
            onReload={() => boardSources && void readBoard(boardSources)}
            onOpen={(row) => void openFromBoard(row)}
          />
        )}
      </div>

      {paletteOpen && (
        <Palette doc={doc} commands={commands} onGo={showOnFlow} onClose={() => setPaletteOpen(false)} />
      )}

      <CloseDialog
        open={closing !== null}
        name={name.replace(/ \(저장 안 됨\)$/, "")}
        reason={closing ?? "unsaved"}
        onSaveAndClose={() => void saveAndClose()}
        onDiscard={() => void adapter.closeWindow()}
        onCancel={() => setClosing(null)}
      />
      <NewProjectDialog
        open={showNewProject}
        extraTemplates={library}
        onCancel={() => setShowNewProject(false)}
        onCreate={createProject}
        initialTemplateId={startTemplate}
        onImportTemplate={() => void importTemplate()}
        onRemoveTemplate={(id) => void removeFromLibrary(id)}
      />
      <SaveTemplateDialog
        open={showSaveTemplate}
        defaultName={libraryOrigin?.name ?? doc.project.name}
        defaultDescription={libraryOrigin?.description ?? ""}
        version={nextTemplateMeta.version}
        itemCount={doc.template.length}
        measuredCount={measuredActivities(doc)}
        onCancel={() => setShowSaveTemplate(false)}
        onSave={(input) => void saveAsTemplate(input)}
      />
    </main>
  );
}

/**
 * 머리의 제자리 편집칸. 테두리는 포커스에서만 — 평소에는 글자로 보인다.
 * 폭은 내용에 맞춘다(`field-sizing: content`). `ch` 로 재면 한글이 두 배라 이름이 잘린다.
 */
const headField = {
  border: "1px solid transparent",
  borderRadius: 5,
  padding: "2px 6px",
  font: "inherit",
  background: "transparent",
  color: T.ink,
  outlineColor: T.act,
  fieldSizing: "content",
} as React.CSSProperties;

/** 툴바 드롭다운의 틀. 세 메뉴(파일·기준 계획·내보내기)가 같은 것을 쓴다. */
const dropdown: React.CSSProperties = {
  position: "absolute",
  top: "calc(100% + 5px)",
  right: 0,
  zIndex: 50,
  padding: 5,
  background: T.surface,
  border: `1px solid ${T.rule}`,
  borderRadius: 7,
  boxShadow: "0 10px 30px rgba(17,26,35,.2)",
  textAlign: "left",
};

const menuItem: React.CSSProperties = {
  display: "block",
  width: "100%",
  border: "1px solid transparent",
  borderRadius: 5,
  background: "transparent",
  padding: "7px 9px",
  font: "inherit",
  fontSize: 12.5,
  color: T.ink,
  textAlign: "left",
  cursor: "pointer",
};

/** ⋯ 메뉴 항목 하나. `keepOpen` 은 하위 메뉴(기준 계획)로 넘어가는 항목. */
interface MenuEntry {
  label: string;
  hint: string;
  run: () => void;
  keys?: string;
  keepOpen?: boolean;
}

/** 묶음 안의 한 줄 항목 — 설명은 마우스를 올리면(title). */
const menuRow: React.CSSProperties = { ...menuItem, padding: "5px 9px" };

const menuGroupTitle: React.CSSProperties = {
  display: "block",
  padding: "4px 9px 2px",
  fontSize: 10.5,
  fontWeight: 700,
  letterSpacing: "0.04em",
  color: T.ink3,
};

const menuGroupRule: React.CSSProperties = {
  borderTop: `1px solid ${T.ruleSoft}`,
  marginTop: 4,
  paddingTop: 4,
};

/** 그림 줄의 작은 단추(복사·PNG 저장). */
const menuChip: React.CSSProperties = {
  flex: "0 0 auto",
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "3px 8px",
  font: "inherit",
  fontSize: 11.5,
  color: T.ink,
  cursor: "pointer",
};

const menuHint: React.CSSProperties = {
  display: "block",
  color: T.ink3,
  fontSize: 11,
  marginTop: 1,
};

const legendLine = (color: string, style: "solid" | "dashed" = "solid"): React.CSSProperties => ({
  display: "inline-block",
  width: 20,
  height: 0,
  borderTop: `2px ${style} ${color}`,
  marginRight: 5,
  verticalAlign: "middle",
});

/** 머리 오른쪽의 아이콘 단추(되돌리기·다시·찾기·⋯). */
const iconButton: React.CSSProperties = {
  font: "inherit",
  border: "1px solid transparent",
  borderRadius: 6,
  background: "transparent",
  color: T.ink2,
  padding: "2px 8px",
  fontSize: 15,
  lineHeight: 1.3,
  cursor: "pointer",
};

/** 계획 보기 줄의 작은 단추. */
const toolButton: React.CSSProperties = {
  font: "inherit",
  border: `1px solid ${T.rule}`,
  borderRadius: 6,
  background: T.surface,
  color: T.ink2,
  padding: "3px 10px",
  fontSize: 12.5,
  cursor: "pointer",
};

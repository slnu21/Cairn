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
import { isPlainDate, todayLocal } from "./core/date";
import type { CairnDoc } from "./core/doc";
import { inspectExternal, type ExternalChange } from "./core/external";
import { exampleDoc } from "./core/example";
import { findBuiltInTemplate } from "./core/templates";
import { isWebPage, takeTemplateParam } from "./web/page";
import { scheduleCsv } from "./core/csv";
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
  TEMPLATE_FILE,
  toExportFileName,
  toFileName,
  toTemplateFileName,
  upsertTemplate,
  isTauriRuntime,
  type DashboardSources,
  type OpenedBatch,
  type RecentEntry,
} from "./io";
import { DashboardPanel } from "./view/dashboard/DashboardPanel";
import { NewProjectDialog } from "./view/dialogs/NewProjectDialog";
import { SaveTemplateDialog } from "./view/dialogs/SaveTemplateDialog";
import { DraftInput } from "./view/DraftInput";
import { CoveragePanel } from "./view/coverage/CoveragePanel";
import { printHtml } from "./view/export/print";
import { serializeSvg, svgToPng } from "./view/export/svgImage";
import { FLOW_MAP_LABEL, FlowMap } from "./view/flow/FlowMap";
import { Inspector } from "./view/flow/Inspector";
import { ZOOM_LEVELS, type ZoomLevel } from "./view/flow/scale";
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

type ViewId = "today" | "flow" | "timeline" | "coverage" | "table" | "board";

// 현황판은 맨 뒤 — 다섯은 지금 연 문서의 화면이고 현황판만 여러 파일을 본다
const VIEWS: ReadonlyArray<{ id: ViewId; ko: string; en: string }> = (
  ["today", "flow", "timeline", "coverage", "table", "board"] as const
).map((id) => ({ id, ...VIEW_LABEL[id] }));

const disabledButton: React.CSSProperties = {
  color: T.ink3,
  background: T.surfaceAlt,
  cursor: "default",
};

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
  /** 예시를 보고 있을 때만 뜨는 세 걸음 안내. 직접 만들거나 열면 사라진다. */
  const [showGuide, setShowGuide] = useState(true);
  const [zoom, setZoom] = useState<ZoomLevel>(ZOOM_LEVELS[1]);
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
  const [menu, setMenu] = useState<"file" | "export" | "baseline" | null>(null);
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

  const doSave = useCallback(
    async (asNew: boolean) => {
      if (busy.current) return;
      busy.current = true;
      try {
        // 바깥이 바뀌었으면 덮어쓰지 않는다 — 묻는 띠가 뜨고, 사람이 고르면 그때 쓴다
        if (!asNew && (await checkExternal())) return;
        const suggested = toFileName(doc.project.name);
        const text = serializeDoc(doc);
        const saved = await adapter.save({ path: asNew ? null : path, suggestedName: suggested }, text);
        if (!saved) return;
        diskText.current = text;
        setExternal(null);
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
    [adapter, checkExternal, doc, path, remember],
  );

  // 자동 저장 — 경로를 아는 문서만. 한 번도 저장하지 않은 문서를 몰래 어딘가에 쓰지 않는다.
  // 바깥 변경을 묻는 동안은 멈춘다 — 답하기 전에 타이머가 덮어쓰면 물어본 의미가 없다.
  useEffect(() => {
    if (!dirty || !path || external) return;
    const timer = setTimeout(() => void doSave(false), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dirty, path, doc, doSave, external]);

  // 브라우저에서는 저장하지 않은 문서가 탭을 닫거나 새로고침하면 그대로 사라진다 — 떠나기 전에 묻는다.
  // 데스크톱은 경로가 생기면 자동 저장이 돌고, 창 닫기는 셸이 다룬다.
  useEffect(() => {
    if (!dirty || isTauriRuntime()) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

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
    const previous = view;
    if (previous !== "flow") {
      setView("flow");
      await nextPaint();
    }
    return {
      svg: document.querySelector<SVGSVGElement>(`svg[aria-label="${FLOW_MAP_LABEL}"]`),
      restore: () => {
        if (previous !== "flow") setView(previous);
      },
    };
  };

  const openMenu = (which: "file" | "export" | "baseline") => {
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

  const exportFlowImage = async () => {
    if (busy.current) return;
    busy.current = true;
    setMenu(null);
    try {
      const { svg, restore } = await borrowFlowSvg();
      if (!svg) {
        restore();
        throw new Error(`${TERM.flowMap}를 찾지 못했습니다`);
      }
      const bytes = await svgToPng(svg);
      restore();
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedId(null);
        setMenu(null);
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      // 입력칸 안에서도 문서 되돌리기로 잡는다. 값이 문서에서 오는 제어 컴포넌트라
      // 브라우저의 텍스트 되돌리기는 어차피 아무것도 되돌리지 못한다.
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  const lateCount = result.alerts.filter((a) => a.kind === "late").length;

  // 높이는 `100vh` 가 아니라 `100%` 다 — vh 는 스크롤바 유무에 따라 흔들린다.
  // `index.html` 의 리셋이 html·body·#root 를 100% 로 잡아 여기까지 내려온다.
  return (
    <main style={{ font: `13.5px/1.5 ${FONT}`, fontVariantNumeric: "tabular-nums", color: T.ink, background: T.paper, height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <header style={{ padding: "10px 20px 0", background: T.surface, borderBottom: `1px solid ${T.rule}` }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
          <span style={{ fontSize: 15, fontWeight: 600, letterSpacing: "-0.01em" }}>Cairn</span>
          {web && (
            <span
              title="계속 고쳐 가는 중입니다 — 파일 형식은 다음 판에서도 열리게 유지합니다"
              style={{ alignSelf: "center", fontSize: 10.5, fontWeight: 700, color: "#8a4b00", background: "#fff1d6", border: "1px solid #f0d29a", borderRadius: 999, padding: "2px 7px" }}
            >
              베타
            </span>
          )}
          {web && (
            <a href="#about" style={{ alignSelf: "center", fontSize: 12, color: T.ink2 }}>
              사용법·소개 ↓
            </a>
          )}
          {/* 이름·코드·담당자는 제자리에서 고친다 — 만든 뒤 바꿀 길이 없었다 */}
          <DraftInput
            value={doc.project.name}
            aria-label="프로젝트 이름"
            title="프로젝트 이름 — 눌러서 고칩니다"
            onCommit={(name) => editHead({ name })}
            style={{ ...headField, fontSize: 16, fontWeight: 600, letterSpacing: "-0.015em", minWidth: 120, maxWidth: 440 }}
          />
          <DraftInput
            value={doc.project.code ?? ""}
            allowEmpty
            placeholder="코드"
            aria-label="프로젝트 코드"
            title="프로젝트 코드 (예: EQ-2026-014) — 비워도 됩니다"
            onCommit={(code) => editHead({ code })}
            style={{ ...headField, minWidth: 64, maxWidth: 200, color: T.ink2 }}
          />
          <DraftInput
            value={doc.project.owner ?? ""}
            allowEmpty
            placeholder="PM"
            aria-label="프로젝트 담당자"
            title="프로젝트 담당자(PM) — 비워도 됩니다"
            onCommit={(owner) => editHead({ owner })}
            style={{ ...headField, minWidth: 48, maxWidth: 160, color: T.ink2 }}
          />
          {dirty && <span style={{ color: T.critical, fontSize: 12 }}>● 저장 안 됨</span>}
          <span style={{ fontSize: 11.5, color: T.ink3 }}>
            {name} · {adapter.kind === "tauri" ? "데스크톱" : "브라우저"}
          </span>
          <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
            <button
              onClick={undo}
              disabled={!canUndo(history)}
              title="되돌리기 (Ctrl+Z)"
              style={{ ...button, ...(canUndo(history) ? {} : disabledButton) }}
            >
              ↶ 되돌리기
            </button>
            <button
              onClick={redo}
              disabled={!canRedo(history)}
              title="다시 실행 (Ctrl+Shift+Z)"
              style={{ ...button, ...(canRedo(history) ? {} : disabledButton) }}
            >
              ↷ 다시 실행
            </button>
            <button
              style={{ ...button, borderColor: "#2B5FA8", color: "#2B5FA8", fontWeight: 600 }}
              onClick={() => setShowNewProject(true)}
            >
              새 프로젝트
            </button>
            <button style={button} onClick={() => void doOpen()}>열기</button>
            <button style={button} onClick={() => void doSave(false)}>저장</button>
            <span ref={menuRef} style={{ position: "relative", display: "inline-flex", gap: 6 }}>
              {/* 자주 안 누르는 파일 동작은 메뉴로 — 버튼 열두 개가 1280px 에서 두 줄로 접혔다 */}
              <button style={button} onClick={() => openMenu("file")} aria-expanded={menu === "file"} aria-haspopup="menu">
                파일 ▾
              </button>
              {menu === "file" && (
                <div role="menu" style={{ ...dropdown, width: 232 }}>
                  {(
                    [
                      ["다른 이름으로 저장", "새 파일로 저장합니다", () => void doSave(true)],
                      ["템플릿으로 저장", "보관함에 넣어 다음 프로젝트에 쓴다", () => setShowSaveTemplate(true)],
                      ["엑셀용 표 (CSV)", "일정 표를 엑셀에서 열 수 있게 내보냅니다", () => void exportCsv()],
                      ["예시 열기", "내장 예시 프로젝트", reset],
                    ] as const
                  ).map(([label, hint, run]) => (
                    <button
                      key={label}
                      role="menuitem"
                      style={menuItem}
                      onClick={() => {
                        setMenu(null);
                        run();
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      {label}
                      <span style={menuHint}>{hint}</span>
                    </button>
                  ))}
                </div>
              )}
              <button
                style={{ ...button, ...(doc.baseline ? { borderColor: T.rule } : {}) }}
                onClick={() => openMenu("baseline")}
                aria-expanded={menu === "baseline"}
                title={`지금 계획을 ${TERM.baseline}으로 얼려 두고, 뒤에 무엇이 밀렸는지 견줍니다 — ${TERM.baselineHint}`}
              >
                {TERM.baseline}
              </button>
              {menu === "baseline" && (
                <div
                  role="menu"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 5px)",
                    right: 0,
                    zIndex: 50,
                    width: 268,
                    padding: 5,
                    background: T.surface,
                    border: `1px solid ${T.rule}`,
                    borderRadius: 7,
                    boxShadow: "0 10px 30px rgba(17,26,35,.2)",
                    textAlign: "left",
                  }}
                >
                  <p style={{ margin: 0, padding: "6px 9px", fontSize: 11.5, color: T.ink3, lineHeight: 1.5 }}>
                    {doc.baseline ? (
                      <>
                        지금 {TERM.baseline} <b style={{ color: T.ink }}>{doc.baseline.label ?? doc.baseline.savedAt}</b> ·{" "}
                        {doc.baseline.savedAt}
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
                      if (e.key === "Enter") {
                        applyEdit(() => setBaseline(doc, { savedAt: today, label: baselineLabel }));
                      }
                    }}
                    style={{
                      width: "calc(100% - 10px)",
                      margin: "0 5px 5px",
                      border: `1px solid ${T.rule}`,
                      borderRadius: 5,
                      padding: "4px 7px",
                      font: "inherit",
                      fontSize: 12,
                    }}
                  />
                  <button
                    style={menuItem}
                    onClick={() => applyEdit(() => setBaseline(doc, { savedAt: today, label: baselineLabel }))}
                    onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                  >
                    {doc.baseline ? "지금 계획으로 다시 잡기" : `지금 계획을 ${TERM.baseline}으로`}
                    <span style={menuHint}>얼리는 것은 그때의 입력입니다 — 볼 때마다 다시 계산합니다</span>
                  </button>
                  {doc.baseline && (
                    <>
                      <button
                        style={menuItem}
                        onClick={() => applyEdit(() => renameBaseline(doc, baselineLabel))}
                        onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        이름만 바꾸기
                        <span style={menuHint}>얼려 둔 입력은 건드리지 않습니다</span>
                      </button>
                      <button
                        style={{ ...menuItem, color: T.critical }}
                        onClick={() => applyEdit(() => clearBaseline(doc))}
                        onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        {TERM.baseline} 지우기
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* 숨겨진 동안에도 코드는 남는다 — 왜 숨겼는지는 view/features.ts */}
              {FEATURES.export && (
                <button
                  style={button}
                  onClick={() => openMenu("export")}
                  aria-expanded={menu === "export"}
                  title={`요약 한 장·${TERM.flowMap} 그림으로 내보냅니다`}
                >
                  내보내기
                </button>
              )}
              {FEATURES.export && menu === "export" && (
                <div
                  role="menu"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 5px)",
                    right: 0,
                    zIndex: 50,
                    width: 244,
                    padding: 5,
                    background: T.surface,
                    border: `1px solid ${T.rule}`,
                    borderRadius: 7,
                    boxShadow: "0 10px 30px rgba(17,26,35,.2)",
                    textAlign: "left",
                  }}
                >
                  {(
                    [
                      ["요약 HTML 저장", `${TERM.flowMap}까지 담은 완결형 한 장`, exportSummary],
                      [`${TERM.flowMap} PNG 저장`, "보고서에 붙일 그림", exportFlowImage],
                      ["요약 인쇄 (PDF)", "인쇄 대화상자에서 PDF 로 저장", printSummary],
                    ] as const
                  ).map(([label, hint, run]) => (
                    <button
                      key={label}
                      style={menuItem}
                      onClick={() => void run()}
                      onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      {label}
                      <span style={menuHint}>{hint}</span>
                    </button>
                  ))}
                </div>
              )}
            </span>
          </span>
        </div>

        <div style={{ display: "flex", gap: 20, alignItems: "center", fontSize: 12.5, color: T.ink2, margin: "8px 0", flexWrap: "wrap" }}>
          <label style={{ display: "flex", gap: 7, alignItems: "center" }}>
            {TERM.start}
            <input
              type="date"
              value={doc.project.anchor.start}
              onChange={(e) => setStart(e.target.value)}
              style={{ border: `1px solid ${T.rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit" }}
            />
          </label>
          <span>{TERM.finish} {result.projectFinish}</span>
          <span title={TERM.criticalPathHint}>{TERM.criticalPath} <b>{result.criticalPath.length}</b>건</span>
          <span>{ADOPTION_LABEL.undecided} <b style={{ color: cov.undecided > 0 ? T.critical : T.ink }}>{cov.undecided}</b>건</span>
          {lateCount > 0 && <span style={{ color: T.critical }}>지연 <b>{lateCount}</b>건</span>}
          {baseDiff && (
            <span title={`${TERM.baseline} ${baseDiff.label} (${baseDiff.savedAt}) 대비 종료일 변화`}>
              {TERM.vsBaseline}{" "}
              <b style={{ color: baseDiff.finishShift > 0 ? T.critical : baseDiff.finishShift < 0 ? T.ok : T.ink }}>
                {baseDiff.finishShift > 0 ? `+${baseDiff.finishShift}` : baseDiff.finishShift}
              </b>
              일
            </span>
          )}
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
                {v.id === "board" && boardTotals.urgent > 0 && (
                  <span style={{ color: T.critical, marginLeft: 5 }} title={`지금 볼 것이 있는 프로젝트 ${boardTotals.urgent}개`}>●</span>
                )}
              </button>
            ))}
          </nav>

          {(view === "flow" || view === "timeline") && (
            <>
              <button style={{ ...button, padding: "3px 10px", fontSize: 12 }} onClick={addHere}>
                + 활동 추가
              </button>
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
                    {TERM.criticalPath}만
                  </label>
                  <label style={{ fontSize: 12, color: T.ink2, display: "flex", gap: 5, alignItems: "center", cursor: "pointer" }}>
                    <input type="checkbox" checked={showUndecided} onChange={(e) => setShowUndecided(e.target.checked)} />
                    {ADOPTION_LABEL.undecided} 표시
                  </label>
                </>
              )}
              <span style={{ marginLeft: "auto", display: "flex", gap: 14, fontSize: 11.5, color: T.ink2, alignItems: "center" }}>
                <span title={TERM.criticalPathHint}><i style={legendLine(T.critical)} />{TERM.criticalPath}</span>
                <span title={TERM.floatHint}><i style={legendLine(T.ghost, "dashed")} />{TERM.float}</span>
              </span>
            </>
          )}
        </div>

        {external && (
          <div
            role="alert"
            style={{
              margin: "0 0 10px",
              padding: "8px 11px",
              borderRadius: 6,
              fontSize: 12.5,
              background: "#FDF6E7",
              border: "1px solid #E8D3A6",
              color: T.ink,
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
            }}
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
        {showGuide && path === null && (
          <div
            role="note"
            style={{
              margin: "0 0 10px",
              padding: "8px 12px",
              borderRadius: 6,
              fontSize: 12.5,
              background: T.surfaceAlt,
              border: `1px solid ${T.rule}`,
              color: T.ink2,
              display: "flex",
              gap: 14,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <b style={{ color: T.ink }}>지금 보는 것은 예시입니다.</b>
            <span>① <b>새 프로젝트</b>에서 템플릿 고르기</span>
            <span>② <b>점검</b> 탭에서 {ADOPTION_LABEL.undecided} 항목을 {ADOPTION_LABEL.adopted}·{ADOPTION_LABEL.na}(사유)로 정하기</span>
            <span>③ <b>일정표</b>·<b>오늘</b>에서 날짜와 챙길 것 보기</span>
            <button
              onClick={() => setShowGuide(false)}
              aria-label="안내 닫기"
              style={{ marginLeft: "auto", border: "none", background: "transparent", color: T.ink3, cursor: "pointer", font: "inherit" }}
            >
              닫기
            </button>
          </div>
        )}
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
              onChange={edit}
            />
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
            />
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
              onChange={edit}
            />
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
            />
          </div>
        )}
        {view === "coverage" && (
          <CoveragePanel
            doc={doc}
            template={doc.template}
            coverage={cov}
            templates={[...library, ...BUILT_IN_TEMPLATES]}
            onChange={edit}
            onSelect={(id) => {
              setSelectedId(id);
              setView("flow");
            }}
          />
        )}
        {view === "table" && (
          <TablePanel
            doc={doc}
            result={result}
            coverage={cov}
            diff={baseDiff}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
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
  outlineColor: "#2B5FA8",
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

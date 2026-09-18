/**
 * 현황판 — 여러 `.cairn` 을 **읽기만 해서** 한 표에 놓는다.
 *
 * 프레임워크로 프로젝트 여덟 개를 돌리면 "어느 것이 미정·지연인가"를 매일 아침 파일 여덟 개를
 * 열어 볼 수는 없다. 1 파일 = 1 프로젝트는 그대로다 — 여기에는 새 계산이 한 줄도 없다. 파일마다
 * `schedule / coverage / attention` 을 그 파일을 열었을 때와 **똑같이** 돌리고, 그 결과에서 숫자를
 * 뽑을 뿐이다. 그래서 현황판의 "지연 2" 는 그 파일을 열면 오늘 화면이 말하는 지연 2 와 같은 값이다.
 * 다른 규칙으로 세는 순간 두 화면이 서로 다른 말을 한다.
 *
 * 편집은 없다. 편집이 들어가는 순간 두 파일이 동시에 바뀌는 문제가 생기고, 그것이 1 파일 = 1 프로젝트를
 * 둔 이유다. 근거: `docs/design/review-2026-09-17-terms-forms.md` §6-2.
 *
 * 파일 하나가 깨져도 나머지는 온다. 여덟 중 하나 때문에 일곱이 안 보이면 현황판이 아니다.
 */

import { attention } from "./attention";
import { compareToBaseline } from "./baseline";
import { workdaySlack } from "./calendar";
import { coverage } from "./coverage";
import { compareDates, type PlainDate } from "./date";
import { calendarOf, type CairnDoc } from "./doc";
import { schedule } from "./schedule";

export interface DashboardSource {
  /** 데스크톱은 실제 경로, 브라우저는 핸들 키. 행을 누르면 이 경로로 연다. */
  path: string;
  fileName: string;
}

/** 현황판에 넣을 파일 하나. 읽다가 실패한 것도 들어온다 — 실패도 한 줄이다. */
export type DashboardInput =
  | (DashboardSource & { text: string })
  | (DashboardSource & { error: string });

export interface NextStart {
  activityId: string;
  activityName: string;
  /** 착수 기한(LS). */
  date: PlainDate;
  /** 오늘부터 착수 기한까지 근무일. 음수면 이미 넘겼다. */
  daysLeft: number;
}

export interface DashboardRow extends DashboardSource {
  name: string;
  code?: string;
  owner?: string;
  /** 종료 예정 — `schedule().projectFinish`. 실적이 있으면 실적이 반영된 값이다. */
  finish: PlainDate;
  /** 기준 계획 대비 종료 밀림(근무일). 기준 계획을 잡지 않은 프로젝트는 없다. */
  baselineShift?: number;
  baselineLabel?: string;
  undecided: number;
  /** 착수 기한을 넘긴 활동 수. 오늘 화면의 "지연"과 같은 규칙 — 끝났거나 시작한 활동은 세지 않는다. */
  late: number;
  /** 필수 조건이 남은 게이트 수. 오늘 화면과 같은 창(종료 예정이 가까운 것)만 센다. */
  gatesUnmet: number;
  /** 아직 시작하지 않은 활동 중 가장 이른 착수 기한. 전부 시작했거나 끝났으면 없다. */
  nextStart?: NextStart;
  /** 오늘 탭의 빨간 점과 같은 기준 — 지금 봐야 할 것이 있는가. */
  urgent: boolean;
  /** 진척. 해당없음은 빼고 센다 — 접은 항목이 분모에 있으면 끝나지 않는 프로젝트가 된다. */
  done: number;
  total: number;
}

export type DashboardEntry =
  | { kind: "row"; row: DashboardRow }
  | { kind: "error"; path: string; fileName: string; message: string };

export interface DashboardOptions {
  today: PlainDate;
  /**
   * 파일 문자열 → 문서. 앱은 `io.parseDoc` 을 넘긴다 — 어느 버전의 파일이든 여는 입구가 하나여야
   * 현황판과 "열기"가 같은 문서를 본다. 던지면 그 파일은 오류 행이 된다.
   */
  parse: (text: string) => CairnDoc;
}

/**
 * 다음 착수 기한 — 아직 손대지 않은 활동(해당없음·완료·착수 실적 있음 제외) 중 가장 이른 LS.
 * 위상 순서로 훑어 같은 날이면 앞선 활동을 고른다 — 문서가 같으면 답도 같아야 한다.
 */
function nextStartOf(doc: CairnDoc, result: ReturnType<typeof schedule>, today: PlainDate): NextStart | undefined {
  const cal = calendarOf(doc);
  const byId = new Map(doc.activities.map((a) => [a.id, a]));
  let best: NextStart | undefined;
  for (const id of result.order) {
    const a = byId.get(id);
    const s = result.byId[id];
    if (!a || !s) continue;
    if (a.adoption === "na" || a.status === "done" || a.actualStart) continue;
    if (best && compareDates(s.ls, best.date) >= 0) continue;
    best = { activityId: a.id, activityName: a.name, date: s.ls, daysLeft: workdaySlack(cal, today, s.ls) };
  }
  return best;
}

/** 문서 하나 → 행 하나. 앱이 그 파일을 열었을 때 화면이 보이는 숫자와 같은 계산이다. */
export function dashboardRow(doc: CairnDoc, source: DashboardSource, today: PlainDate): DashboardRow {
  const result = schedule(doc, { today });
  const cov = coverage(doc);
  const items = attention({ doc, result, coverage: cov, today });
  const active = doc.activities.filter((a) => a.adoption !== "na");

  const row: DashboardRow = {
    path: source.path,
    fileName: source.fileName,
    name: doc.project.name,
    finish: result.projectFinish,
    undecided: cov.undecided,
    late: result.alerts.filter((a) => a.kind === "late").length,
    gatesUnmet: items.filter((i) => i.kind === "gate").length,
    urgent: items.some((i) => i.severity === 3),
    done: active.filter((a) => a.status === "done").length,
    total: active.length,
  };
  if (doc.project.code) row.code = doc.project.code;
  if (doc.project.owner) row.owner = doc.project.owner;
  if (doc.baseline) {
    const diff = compareToBaseline(doc, doc.baseline, result);
    row.baselineShift = diff.finishShift;
    row.baselineLabel = diff.label;
  }
  const next = nextStartOf(doc, result, today);
  if (next) row.nextStart = next;
  return row;
}

/**
 * 파일 목록 → 현황판. 입력 순서를 지킨다(정렬은 `sortDashboard`).
 * 읽기 실패·파싱 실패·검증 실패는 전부 오류 행이다 — 어떤 파일이 왜 안 열리는지가 곧 정보다.
 */
export function buildDashboard(inputs: readonly DashboardInput[], options: DashboardOptions): DashboardEntry[] {
  return inputs.map((input) => {
    if ("error" in input) {
      return { kind: "error", path: input.path, fileName: input.fileName, message: input.error };
    }
    try {
      const doc = options.parse(input.text);
      return { kind: "row", row: dashboardRow(doc, input, options.today) };
    } catch (e) {
      return { kind: "error", path: input.path, fileName: input.fileName, message: (e as Error).message };
    }
  });
}

/**
 * 정렬 열. `urgency` 는 기본 — 지연 → 게이트 → 미정 → 다음 착수 기한 → 이름.
 * 아침에 여는 표는 "어디부터 볼까"에 답해야지 가나다순이면 안 된다.
 */
export type DashboardSortKey =
  | "urgency"
  | "name"
  | "finish"
  | "baselineShift"
  | "undecided"
  | "late"
  | "gatesUnmet"
  | "nextStart";

export type SortDirection = "asc" | "desc";

/** 열마다 "자연스러운" 첫 방향 — 숫자는 큰 것부터, 날짜·이름은 앞선 것부터. */
export const DEFAULT_DIRECTION: Record<DashboardSortKey, SortDirection> = {
  urgency: "desc",
  name: "asc",
  finish: "asc",
  baselineShift: "desc",
  undecided: "desc",
  late: "desc",
  gatesUnmet: "desc",
  nextStart: "asc",
};

function compareNumber(a: number | undefined, b: number | undefined): number {
  // 값이 없는 행(기준 계획 없음·다음 착수 없음)은 뒤로 — 앞에 오면 "0" 으로 읽힌다
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return a - b;
}

/** 급한 쪽이 **크다**(urgency 는 desc 가 기본). 지연 → 게이트 → 미정 → 착수 기한이 가까운 것 → 이름. */
function compareUrgency(a: DashboardRow, b: DashboardRow): number {
  return (
    a.late - b.late ||
    a.gatesUnmet - b.gatesUnmet ||
    a.undecided - b.undecided ||
    -compareNumber(a.nextStart?.daysLeft, b.nextStart?.daysLeft) ||
    -a.name.localeCompare(b.name, "ko")
  );
}

function compareBy(key: DashboardSortKey, a: DashboardRow, b: DashboardRow): number {
  switch (key) {
    case "urgency":
      return compareUrgency(a, b);
    case "name":
      return a.name.localeCompare(b.name, "ko");
    case "finish":
      return compareDates(a.finish, b.finish);
    case "baselineShift":
      return compareNumber(a.baselineShift, b.baselineShift);
    case "undecided":
      return a.undecided - b.undecided;
    case "late":
      return a.late - b.late;
    case "gatesUnmet":
      return a.gatesUnmet - b.gatesUnmet;
    case "nextStart":
      return compareNumber(a.nextStart?.daysLeft, b.nextStart?.daysLeft);
  }
}

/** 이 열에 값이 있는가. 없는 행은 방향과 무관하게 뒤로 보낸다. */
function hasValue(key: DashboardSortKey, row: DashboardRow): boolean {
  if (key === "baselineShift") return row.baselineShift !== undefined;
  if (key === "nextStart") return row.nextStart !== undefined;
  return true;
}

/**
 * 정렬. 원본은 건드리지 않는다. **오류 행은 방향과 무관하게 맨 뒤**, 입력 순서 그대로 —
 * 정렬 열의 값이 없으니 어디에 끼워도 거짓말이다. 값이 없는 행도 같은 이유로 뒤. 같은 값은 이름순으로
 * 고정해 같은 표가 두 번 뜨면 같은 순서다.
 */
export function sortDashboard(
  entries: readonly DashboardEntry[],
  key: DashboardSortKey,
  direction: SortDirection = DEFAULT_DIRECTION[key],
): DashboardEntry[] {
  const sign = direction === "asc" ? 1 : -1;
  const rows = entries.filter((e): e is Extract<DashboardEntry, { kind: "row" }> => e.kind === "row");
  const errors = entries.filter((e) => e.kind === "error");
  const sorted = [...rows].sort((x, y) => {
    const xHas = hasValue(key, x.row);
    const yHas = hasValue(key, y.row);
    if (xHas !== yHas) return xHas ? -1 : 1;
    return sign * compareBy(key, x.row, y.row) || x.row.name.localeCompare(y.row.name, "ko");
  });
  return [...sorted, ...errors];
}

export interface DashboardTotals {
  projects: number;
  errors: number;
  undecided: number;
  late: number;
  gatesUnmet: number;
  /** 지금 봐야 할 것이 있는 프로젝트 수. */
  urgent: number;
}

/** 표 머리에 한 줄로 놓을 합계. */
export function dashboardTotals(entries: readonly DashboardEntry[]): DashboardTotals {
  const totals: DashboardTotals = { projects: 0, errors: 0, undecided: 0, late: 0, gatesUnmet: 0, urgent: 0 };
  for (const e of entries) {
    if (e.kind === "error") {
      totals.errors++;
      continue;
    }
    totals.projects++;
    totals.undecided += e.row.undecided;
    totals.late += e.row.late;
    totals.gatesUnmet += e.row.gatesUnmet;
    if (e.row.urgent) totals.urgent++;
  }
  return totals;
}

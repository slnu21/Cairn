/**
 * `.cairn` 문서 스키마. 프로젝트 하나 = 파일 하나.
 *
 * 여기에 들어가는 것은 **입력뿐**이다 — 기간, 의존, 상태, 결정. ES/EF/LS/LF/총여유/
 * 임계경로 같은 파생값은 저장하지 않는다. 저장하면 입력이 바뀌었을 때 반드시 어긋난다.
 *
 * 필드 이름은 곧 저장 포맷이다. 바꾸면 기존 파일이 열리지 않으므로
 * `SCHEMA_VERSION`을 올리고 `MIGRATIONS`에 단계를 추가할 것.
 */

import { KR_FIVE_DAY, type DurationBasis, type WorkCalendar } from "./calendar";
import { isPlainDate, type PlainDate } from "./date";

export const SCHEMA_VERSION = 6;

/**
 * 활동의 종류.
 * - `task` — 기간을 갖는 보통의 일.
 * - `milestone` — 기간 0. 날짜 하나를 못 박는 자리.
 * - `gate` — 통과 조건을 갖는 결정 지점. **`gates` 에 짝이 되는 레코드가 반드시 있다**
 *   (`kind` 와 `gates` 를 따로 두면 한쪽만 지워져 조건 없는 게이트가 생긴다).
 */
export type ActivityKind = "task" | "milestone" | "gate";
/** 템플릿 항목에 대한 결정. `undecided`가 남아 있으면 화면에서 계속 눈에 띈다. */
export type Adoption = "adopted" | "na" | "undecided";
export type ActivityStatus = "todo" | "doing" | "blocked" | "done";
/** 선행-후행 관계. 대부분 FS면 충분하고 나머지는 겹치는 구간을 표현할 때 쓴다. */
export type LinkType = "FS" | "SS" | "FF" | "SF";

const KINDS: readonly ActivityKind[] = ["task", "milestone", "gate"];
const ADOPTIONS: readonly Adoption[] = ["adopted", "na", "undecided"];
const STATUSES: readonly ActivityStatus[] = ["todo", "doing", "blocked", "done"];
const LINK_TYPES: readonly LinkType[] = ["FS", "SS", "FF", "SF"];
const BASES: readonly DurationBasis[] = ["workdays", "calendardays"];

export interface Phase {
  id: string;
  name: string;
  order: number;
  /** 검증된 5색 중 하나. `docs/pitfalls.md` 참조. */
  color: string;
}

export type TemplateRequirement = "required" | "recommended" | "conditional";

/**
 * 템플릿 항목 — "이 종류의 프로젝트에서 챙겨야 할 것" 하나.
 *
 * **문서에 함께 저장한다(v2).** 별도 파일로 두면 파일 하나를 건네받은 사람이 점검을
 * 할 수 없고, 앱이 아는 템플릿과 문서가 만들어진 템플릿이 어긋나도 알 길이 없다.
 */
export interface TemplateItem {
  id: string;
  phaseId: string;
  name: string;
  requirement: TemplateRequirement;
  /**
   * 조건부 항목이 **언제** 해당하는지(v5). "해외 조달 시" 처럼. 없으면 담당자 머릿속에만 있어
   * 결정하는 사람이 매번 다시 묻는다.
   */
  condition?: string;
  /** 이 항목을 챙기는 요령(v5). "검수 기준은 계약 전에 적는다" — 표준이 들고 다니는 지식. */
  guidance?: string;
  /** 이 항목에서 나와야 할 산출물(v5). 활동을 만들 때 체크리스트로 깔린다. */
  deliverables?: string[];
}

const REQUIREMENTS: readonly TemplateRequirement[] = ["required", "recommended", "conditional"];

/** 활동 안의 체크리스트 한 줄. 계층은 여기서 멈춘다 — 3단계 하위 작업은 만들지 않는다. */
export interface Deliverable {
  name: string;
  done: boolean;
}

/**
 * 활동에 걸어 두는 파일 링크(v3).
 *
 * **파일을 문서에 담지 않고 경로만 가리킨다.** 담으면 `.cairn` 이 무거워지고,
 * 파일 하나로 주고받는다는 포맷의 요지가 깨진다. 대신 경로는 깨질 수 있으므로
 * 열지 못했을 때 조용히 넘어가지 않고 이유를 말한다.
 */
export interface FileRef {
  /** 절대 경로. 상대 경로는 문서를 옮기는 순간 의미가 달라져서 받지 않는다. */
  path: string;
  /** 비우면 화면에서 파일명으로 보인다. */
  label?: string;
}

/** 착수 제약. SNET = start no earlier than. */
export interface StartConstraint {
  type: "SNET";
  date: PlainDate;
}

export interface Activity {
  id: string;
  phaseId: string;
  name: string;
  kind: ActivityKind;
  adoption: Adoption;
  /** `adoption === "na"`면 반드시 채운다. 사유 없는 제외를 막는 것이 이 앱의 요지다. */
  naReason?: string;
  status: ActivityStatus;
  /** 착수일을 1일째로 세는 포함 기간. 마일스톤은 0. */
  duration: number;
  basis: DurationBasis;
  constraint?: StartConstraint;
  /** 이 날까지 끝나야 한다. 목표일은 프로젝트가 아니라 **끝나는 활동**에 건다. */
  deadline?: PlainDate;
  /**
   * 실적(v6). **있으면 계획을 덮는다** — 착수 실적이 있으면 ES 는 그 날이고 선행·제약을 보지 않는다,
   * 종료 실적이 있으면 EF 는 그 날이고 후행은 거기서 출발한다. 없으면 계획대로 — `done` 인데
   * 종료 실적이 없어도 추측하지 않는다. 마일스톤은 착수 실적 하나가 곧 그 날이다.
   * 근거: `docs/design/decisions/0001-actuals.md`.
   */
  actualStart?: PlainDate;
  actualFinish?: PlainDate;
  /** 이 활동이 어느 템플릿 항목에서 왔는지. 커버리지 집계의 연결고리. */
  templateItemId?: string;
  owner?: string;
  /** 외부 수행 주체(업체). 리드타임이 긴 활동은 대개 여기가 채워진다. */
  party?: string;
  deliverables?: Deliverable[];
  /** 이 활동에 딸린 파일 링크. 경로만 들고 있고 내용은 담지 않는다. */
  files?: FileRef[];
  notes?: string;
}

export interface Link {
  id: string;
  from: string;
  to: string;
  type: LinkType;
  /** 근무일 단위. 음수면 선행이 끝나기 전에 시작해도 된다는 뜻. */
  lag: number;
}

export interface GateCriterion {
  text: string;
  required: boolean;
  done: boolean;
}

export interface Gate {
  activityId: string;
  criteria: GateCriterion[];
}

export interface Anchor {
  /** 프로젝트가 시작하는 날. 전방 패스의 기준. */
  start: PlainDate;
}

export interface ProjectHead {
  name: string;
  code?: string;
  owner?: string;
  anchor: Anchor;
  calendarId: string;
  templateRef?: { id: string; version: number };
}

/**
 * 기준선에 얼려 두는 활동. **일정 계산에 들어가는 것만** 담는다 — 산출물·파일·게이트
 * 조건은 일정과 무관하고, 담으면 파일만 두 배가 된다.
 */
export interface BaselineActivity {
  id: string;
  /** 그때 부르던 이름. 지금 이름을 바꿔도 기준선은 그때 이름으로 말한다. */
  name: string;
  phaseId: string;
  kind: ActivityKind;
  duration: number;
  basis: DurationBasis;
  constraint?: StartConstraint;
  deadline?: PlainDate;
}

/**
 * 계획 기준선(v4) — "그때 이렇게 하기로 했다".
 *
 * **파생값이 아니라 입력을 얼린다.** ES/EF 를 박제하면 파일 안에 아무도 검증할 수 없는
 * 숫자가 생기고, 캘린더를 고치는 순간 조용히 거짓이 된다. 대신 그때의 입력을 두고 볼 때마다
 * 같은 계산기로 다시 돌린다 — 기준선과 지금이 같은 규칙으로 계산되므로, 델타는 언제나
 * "입력이 달라진 만큼"이다.
 *
 * 담는 것은 `해당없음이 아닌` 활동뿐이다. 그래야 기준선 뒤에 채택된 일이 `추가`로,
 * 접힌 일이 `빠짐`으로 정직하게 잡힌다.
 */
export interface Baseline {
  savedAt: PlainDate;
  /** "계약 시점" 같은 이름. 비우면 날짜로 부른다. */
  label?: string;
  anchor: Anchor;
  calendarId: string;
  calendars: WorkCalendar[];
  activities: BaselineActivity[];
  links: Link[];
}

export interface CairnDoc {
  schemaVersion: number;
  project: ProjectHead;
  /** 이 프로젝트가 챙겨야 할 항목 목록. 커버리지 판정의 기준이다. */
  template: TemplateItem[];
  phases: Phase[];
  activities: Activity[];
  links: Link[];
  gates: Gate[];
  calendars: WorkCalendar[];
  /** 계획 기준선. 잡지 않았으면 없다(v4). */
  baseline?: Baseline;
}

export function calendarOf(doc: CairnDoc): WorkCalendar {
  return doc.calendars.find((c) => c.id === doc.project.calendarId) ?? KR_FIVE_DAY;
}

export interface MigrateOptions {
  /**
   * v1 문서에는 템플릿이 들어 있지 않다. `templateRef` 로 내장 템플릿을 찾아 주면 붙인다.
   * 주지 않으면 빈 목록으로 연다 — 문서는 열리고 점검 화면만 비어 있다.
   */
  resolveTemplate?: (ref: ProjectHead["templateRef"]) => TemplateItem[] | undefined;
}

/** 스키마 v(n) 문서를 v(n+1)로 올리는 단계. 버전이 생길 때마다 여기에 추가한다. */
type Migration = (doc: Record<string, unknown>, options: MigrateOptions) => Record<string, unknown>;

const MIGRATIONS: Record<number, Migration> = {
  // v1 → v2: 템플릿을 문서 안에 담는다.
  // v1 은 templateRef(id·버전)만 갖고 있어서, 앱이 아는 템플릿이 바뀌면 점검 결과가
  // 조용히 달라졌다. 이제 기준을 문서가 들고 다닌다.
  1: (doc, options) => {
    const ref = (doc.project as ProjectHead | undefined)?.templateRef;
    return { ...doc, template: options.resolveTemplate?.(ref) ?? [] };
  },
  // v2 → v3: `kind` 를 게이트와 맞춘다.
  // v2 까지 `kind` 는 저장만 되고 아무도 읽지 않았다. 템플릿이 만든 게이트 활동조차
  // `kind: "task"` 였다. 이제 게이트를 화면에서 만들고 지울 수 있게 되면서 둘이
  // 어긋나면 조건 없는 게이트나 조건만 남은 활동이 생기므로, 여기서 한 번 맞춰 둔다.
  // `files` 는 선택 필드라 붙일 것이 없다.
  // v3 → v4: 기준선(`baseline`)이 생겼다. 선택 필드라 옛 문서에 붙일 것이 없다.
  //
  // 그런데도 버전을 올리는 이유: 올리지 않으면 v0.10 앱이 v4 문서를 열어 **기준선을 모른 채
  // 저장해 조용히 지운다.** 버전을 올려 두면 옛 앱이 "앱을 업데이트할 것"이라며 거절한다 —
  // 못 여는 것이 모르고 지우는 것보다 낫다.
  3: (doc) => doc,
  // v4 → v5: 표준 항목에 조건·요령·산출물(`condition`·`guidance`·`deliverables`)이 생겼다.
  // 역시 선택 필드고, 역시 옛 앱이 모른 채 저장해 지우지 않게 버전을 올린다.
  4: (doc) => doc,
  // v5 → v6: 활동에 실적(`actualStart`·`actualFinish`)이 생겼다. 같은 이유로 버전을 올린다 —
  // 옛 앱이 실적을 모른 채 저장하면 "언제 실제로 끝났나"가 조용히 사라진다.
  5: (doc) => doc,
  2: (doc) => {
    const gated = new Set(
      ((doc.gates as Gate[] | undefined) ?? []).map((g) => g.activityId),
    );
    if (gated.size === 0) return doc;
    const activities = ((doc.activities as Activity[] | undefined) ?? []).map((a) =>
      gated.has(a.id) && a.kind !== "gate" ? { ...a, kind: "gate" as const } : a,
    );
    return { ...doc, activities };
  },
};

export class DocError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`문서를 읽을 수 없다:\n- ${problems.join("\n- ")}`);
    this.name = "DocError";
    this.problems = problems;
  }
}

/**
 * 저장된 문서를 현재 스키마로 올리고 검증한다. 파일을 여는 유일한 입구.
 * 앱이 아는 것보다 새로운 버전이면 조용히 열지 않고 던진다 — 반쯤 읽어서
 * 덮어쓰는 것이 파일을 못 여는 것보다 나쁘다.
 */
export function migrate(raw: unknown, options: MigrateOptions = {}): CairnDoc {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new DocError(["최상위가 객체가 아니다"]);
  }
  const doc = { ...(raw as Record<string, unknown>) };
  const version = doc.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new DocError(["schemaVersion이 없거나 정수가 아니다 — Cairn 문서가 아닌 것 같다"]);
  }
  if (version > SCHEMA_VERSION) {
    throw new DocError([
      `이 파일은 스키마 v${version}이고 앱이 아는 최신은 v${SCHEMA_VERSION}이다 — 앱을 업데이트할 것`,
    ]);
  }
  let current = doc;
  for (let v = version; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) throw new DocError([`스키마 v${v} → v${v + 1} 마이그레이션이 없다`]);
    current = step(current, options);
  }
  current.schemaVersion = SCHEMA_VERSION;
  return validate(current);
}

/** 형태와 참조 무결성을 함께 본다. 문제를 하나씩 던지지 않고 모아서 한 번에 보고한다. */
export function validate(raw: unknown): CairnDoc {
  const problems: string[] = [];
  const doc = raw as CairnDoc;
  const arr = (v: unknown, name: string): unknown[] => {
    if (Array.isArray(v)) return v;
    problems.push(`${name}가 배열이 아니다`);
    return [];
  };

  if (typeof doc?.project?.name !== "string" || doc.project.name.length === 0) {
    problems.push("project.name이 비어 있다");
  }
  if (!isPlainDate(doc?.project?.anchor?.start)) {
    problems.push(`project.anchor.start가 YYYY-MM-DD가 아니다: ${doc?.project?.anchor?.start}`);
  }

  const calendars = arr(doc?.calendars, "calendars") as WorkCalendar[];
  const calendarIds = new Set<string>();
  for (const c of calendars) {
    if (calendarIds.has(c.id)) problems.push(`캘린더 id가 중복이다: ${c.id}`);
    calendarIds.add(c.id);
    if (typeof c.weekMask !== "string" || !/^[01]{7}$/.test(c.weekMask)) {
      problems.push(`캘린더 '${c.id}'의 weekMask는 0/1 7자여야 한다: ${c.weekMask}`);
    }
    for (const h of c.holidays ?? []) {
      if (!isPlainDate(h)) problems.push(`캘린더 '${c.id}'의 휴일이 날짜가 아니다: ${h}`);
    }
  }
  if (!calendarIds.has(doc?.project?.calendarId)) {
    problems.push(`project.calendarId '${doc?.project?.calendarId}'에 해당하는 캘린더가 없다`);
  }

  const phaseIds = new Set<string>();
  for (const p of arr(doc?.phases, "phases") as Phase[]) {
    if (phaseIds.has(p.id)) problems.push(`단계 id가 중복이다: ${p.id}`);
    phaseIds.add(p.id);
  }

  const templateIds = new Set<string>();
  for (const item of arr(doc?.template, "template") as TemplateItem[]) {
    if (templateIds.has(item.id)) problems.push(`템플릿 항목 id가 중복이다: ${item.id}`);
    templateIds.add(item.id);
    if (!phaseIds.has(item.phaseId)) {
      problems.push(`템플릿 항목 '${item.id}'의 phaseId '${item.phaseId}'가 없다`);
    }
    if (!REQUIREMENTS.includes(item.requirement)) {
      problems.push(`템플릿 항목 '${item.id}'의 requirement가 잘못됐다: ${item.requirement}`);
    }
    for (const key of ["condition", "guidance"] as const) {
      if (item[key] !== undefined && typeof item[key] !== "string") {
        problems.push(`템플릿 항목 '${item.id}'의 ${key}가 문자열이 아니다`);
      }
    }
    if (item.deliverables !== undefined) {
      if (!Array.isArray(item.deliverables)) {
        problems.push(`템플릿 항목 '${item.id}'의 deliverables가 배열이 아니다`);
      } else {
        const names = new Set<string>();
        for (const d of item.deliverables) {
          if (typeof d !== "string" || !d.trim()) problems.push(`템플릿 항목 '${item.id}'의 산출물 이름이 비어 있다`);
          else if (names.has(d)) problems.push(`템플릿 항목 '${item.id}'의 산출물이 중복이다: ${d}`);
          names.add(d);
        }
      }
    }
  }

  const activityIds = new Set<string>();
  for (const a of arr(doc?.activities, "activities") as Activity[]) {
    if (activityIds.has(a.id)) problems.push(`활동 id가 중복이다: ${a.id}`);
    activityIds.add(a.id);
    if (!phaseIds.has(a.phaseId)) problems.push(`활동 '${a.id}'의 phaseId '${a.phaseId}'가 없다`);
    if (!KINDS.includes(a.kind)) problems.push(`활동 '${a.id}'의 kind가 잘못됐다: ${a.kind}`);
    if (!ADOPTIONS.includes(a.adoption)) {
      problems.push(`활동 '${a.id}'의 adoption이 잘못됐다: ${a.adoption}`);
    }
    if (a.adoption === "na" && !a.naReason) {
      problems.push(`활동 '${a.id}'는 해당없음인데 사유(naReason)가 없다`);
    }
    if (!STATUSES.includes(a.status)) problems.push(`활동 '${a.id}'의 status가 잘못됐다: ${a.status}`);
    if (!BASES.includes(a.basis)) problems.push(`활동 '${a.id}'의 basis가 잘못됐다: ${a.basis}`);
    if (!Number.isInteger(a.duration) || a.duration < 0) {
      problems.push(`활동 '${a.id}'의 duration은 0 이상 정수여야 한다: ${a.duration}`);
    }
    if (a.constraint && !isPlainDate(a.constraint.date)) {
      problems.push(`활동 '${a.id}'의 제약 날짜가 잘못됐다: ${a.constraint.date}`);
    }
    if (a.deadline !== undefined && !isPlainDate(a.deadline)) {
      problems.push(`활동 '${a.id}'의 deadline이 잘못됐다: ${a.deadline}`);
    }
    if (a.kind === "milestone" && a.duration !== 0) {
      problems.push(`활동 '${a.id}'는 마일스톤인데 기간이 ${a.duration}이다 — 마일스톤은 0`);
    }
    if (a.actualStart !== undefined && !isPlainDate(a.actualStart)) {
      problems.push(`활동 '${a.id}'의 착수 실적이 날짜가 아니다: ${a.actualStart}`);
    }
    if (a.actualFinish !== undefined && !isPlainDate(a.actualFinish)) {
      problems.push(`활동 '${a.id}'의 종료 실적이 날짜가 아니다: ${a.actualFinish}`);
    }
    if (isPlainDate(a.actualStart) && isPlainDate(a.actualFinish) && a.actualFinish < a.actualStart) {
      problems.push(`활동 '${a.id}'의 종료 실적이 착수 실적보다 앞이다: ${a.actualStart} → ${a.actualFinish}`);
    }
    if (a.kind === "milestone" && isPlainDate(a.actualStart) && isPlainDate(a.actualFinish) && a.actualFinish !== a.actualStart) {
      problems.push(`활동 '${a.id}'는 마일스톤인데 착수·종료 실적이 다르다 — 마일스톤의 실적은 하루다`);
    }
    if (a.deliverables !== undefined) {
      if (!Array.isArray(a.deliverables)) problems.push(`활동 '${a.id}'의 deliverables가 배열이 아니다`);
      else {
        const names = new Set<string>();
        for (const d of a.deliverables) {
          if (typeof d?.name !== "string" || !d.name.trim()) {
            problems.push(`활동 '${a.id}'의 산출물 이름이 비어 있다`);
          } else if (names.has(d.name)) {
            problems.push(`활동 '${a.id}'의 산출물 이름이 중복이다: ${d.name}`);
          }
          names.add(d?.name);
        }
      }
    }
    if (a.files !== undefined) {
      if (!Array.isArray(a.files)) problems.push(`활동 '${a.id}'의 files가 배열이 아니다`);
      else {
        // 경로로 지우고 여니 같은 경로가 두 번 들어가면 어느 쪽인지 알 수 없다.
        const paths = new Set<string>();
        for (const f of a.files) {
          if (typeof f?.path !== "string" || !f.path.trim()) {
            problems.push(`활동 '${a.id}'의 파일 경로가 비어 있다`);
          } else if (paths.has(f.path)) {
            problems.push(`활동 '${a.id}'에 같은 파일이 두 번 걸려 있다: ${f.path}`);
          }
          paths.add(f?.path);
        }
      }
    }
  }

  const linkIds = new Set<string>();
  for (const l of arr(doc?.links, "links") as Link[]) {
    if (linkIds.has(l.id)) problems.push(`연결 id가 중복이다: ${l.id}`);
    linkIds.add(l.id);
    if (!activityIds.has(l.from)) problems.push(`연결 '${l.id}'의 from '${l.from}'이 없다`);
    if (!activityIds.has(l.to)) problems.push(`연결 '${l.id}'의 to '${l.to}'가 없다`);
    if (l.from === l.to) problems.push(`연결 '${l.id}'가 자기 자신을 가리킨다`);
    if (!LINK_TYPES.includes(l.type)) problems.push(`연결 '${l.id}'의 type이 잘못됐다: ${l.type}`);
    if (!Number.isInteger(l.lag)) problems.push(`연결 '${l.id}'의 lag는 정수여야 한다: ${l.lag}`);
  }

  const kindById = new Map(
    (Array.isArray(doc?.activities) ? (doc.activities as Activity[]) : []).map((a) => [a.id, a.kind]),
  );
  const gatedIds = new Set<string>();
  for (const g of arr(doc?.gates, "gates") as Gate[]) {
    if (!activityIds.has(g.activityId)) {
      problems.push(`게이트가 없는 활동을 가리킨다: ${g.activityId}`);
      continue;
    }
    if (gatedIds.has(g.activityId)) {
      problems.push(`한 활동에 게이트가 둘이다: ${g.activityId}`);
    }
    gatedIds.add(g.activityId);
    if (kindById.get(g.activityId) !== "gate") {
      problems.push(`활동 '${g.activityId}'에 게이트가 있는데 kind가 'gate'가 아니다`);
    }
    const texts = new Set<string>();
    for (const c of g.criteria ?? []) {
      // 조건은 텍스트로 찾아 체크한다 — 같은 문장이 둘이면 어느 쪽이 켜졌는지 알 수 없다.
      if (typeof c?.text !== "string" || !c.text.trim()) {
        problems.push(`게이트 '${g.activityId}'의 조건 문장이 비어 있다`);
      } else if (texts.has(c.text)) {
        problems.push(`게이트 '${g.activityId}'의 조건이 중복이다: ${c.text}`);
      }
      texts.add(c?.text);
    }
  }
  for (const [id, kind] of kindById) {
    if (kind === "gate" && !gatedIds.has(id)) {
      problems.push(`활동 '${id}'는 게이트인데 통과 조건 레코드가 없다`);
    }
  }

  const baseline = doc?.baseline;
  if (baseline !== undefined) {
    if (!isPlainDate(baseline.savedAt)) {
      problems.push(`기준선의 savedAt이 YYYY-MM-DD가 아니다: ${baseline.savedAt}`);
    }
    if (!isPlainDate(baseline.anchor?.start)) {
      problems.push(`기준선의 착수일이 YYYY-MM-DD가 아니다: ${baseline.anchor?.start}`);
    }
    const baselineCalendars = arr(baseline.calendars, "기준선의 calendars") as WorkCalendar[];
    if (!new Set(baselineCalendars.map((c) => c.id)).has(baseline.calendarId)) {
      problems.push(`기준선의 calendarId '${baseline.calendarId}'에 해당하는 캘린더가 없다`);
    }
    // 기준선은 스스로 완결돼야 한다. 지금 문서의 활동을 가리키게 두면 활동을 지우는 순간
    // 기준선이 조용히 반쪽이 된다.
    const baselineIds = new Set<string>();
    for (const a of arr(baseline.activities, "기준선의 activities") as BaselineActivity[]) {
      if (baselineIds.has(a.id)) problems.push(`기준선의 활동 id가 중복이다: ${a.id}`);
      baselineIds.add(a.id);
      if (!KINDS.includes(a.kind)) problems.push(`기준선 활동 '${a.id}'의 kind가 잘못됐다: ${a.kind}`);
      if (!BASES.includes(a.basis)) problems.push(`기준선 활동 '${a.id}'의 basis가 잘못됐다: ${a.basis}`);
      if (!Number.isInteger(a.duration) || a.duration < 0) {
        problems.push(`기준선 활동 '${a.id}'의 duration은 0 이상 정수여야 한다: ${a.duration}`);
      }
    }
    for (const l of arr(baseline.links, "기준선의 links") as Link[]) {
      if (!baselineIds.has(l.from) || !baselineIds.has(l.to)) {
        problems.push(`기준선의 연결 '${l.id}'가 기준선에 없는 활동을 가리킨다`);
      }
    }
  }

  if (problems.length > 0) throw new DocError(problems);
  return doc;
}

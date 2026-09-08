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

export const SCHEMA_VERSION = 2;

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
}

const REQUIREMENTS: readonly TemplateRequirement[] = ["required", "recommended", "conditional"];

export interface Deliverable {
  name: string;
  done: boolean;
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
  /** 이 활동이 어느 템플릿 항목에서 왔는지. 커버리지 집계의 연결고리. */
  templateItemId?: string;
  owner?: string;
  /** 외부 수행 주체(업체). 리드타임이 긴 활동은 대개 여기가 채워진다. */
  party?: string;
  deliverables?: Deliverable[];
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

  for (const g of arr(doc?.gates, "gates") as Gate[]) {
    if (!activityIds.has(g.activityId)) {
      problems.push(`게이트가 없는 활동을 가리킨다: ${g.activityId}`);
    }
  }

  if (problems.length > 0) throw new DocError(problems);
  return doc;
}

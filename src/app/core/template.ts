/**
 * 템플릿 — "이 종류의 프로젝트에서 챙겨야 할 것"의 뼈대.
 *
 * 프로젝트는 템플릿의 인스턴스다. 템플릿이 단계·항목·기본 소요·선후 관계·게이트 조건을
 * 들고 있고, 새 프로젝트를 만들면 그것이 한 번에 깔린다.
 *
 * 만들어진 문서는 **템플릿 항목 목록을 함께 들고 다닌다**(`doc.template`). 그래야 파일
 * 하나를 건네받은 사람도 점검을 할 수 있고, 앱이 아는 템플릿이 바뀌어도 판정이 흔들리지 않는다.
 */

import { durationBetween, KR_FIVE_DAY, type DurationBasis, type WorkCalendar } from "./calendar";
import type { PlainDate } from "./date";
import type {
  Activity,
  CairnDoc,
  Gate,
  Link,
  LinkType,
  Phase,
  TemplateItem,
  TemplateRequirement,
} from "./doc";
import { calendarOf, SCHEMA_VERSION } from "./doc";

export interface TemplateItemSpec {
  id: string;
  phaseId: string;
  name: string;
  requirement: TemplateRequirement;
  /** 기본 소요. 착수일을 1일째로 세는 포함 기간. */
  duration: number;
  /** 기본 `workdays`. 외부 리드타임만 `calendardays`. */
  basis?: DurationBasis;
  owner?: string;
  party?: string;
  notes?: string;
  /** 있으면 이 항목이 게이트가 된다. 각 문자열이 필수 통과 조건. */
  gate?: string[];
  /** 조건부 항목이 언제 해당하는지(v5). */
  condition?: string;
  /** 챙기는 요령(v5). */
  guidance?: string;
  /** 이 항목에서 나와야 할 산출물(v5). 활동의 체크리스트로 깔린다. */
  deliverables?: string[];
}

export interface TemplateLinkSpec {
  from: string;
  to: string;
  /** 기본 `FS`. */
  type?: LinkType;
  /** 기본 0. 근무일 단위. */
  lag?: number;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  version: number;
  description: string;
  phases: Phase[];
  items: TemplateItemSpec[];
  links: TemplateLinkSpec[];
}

export interface NewProjectOptions {
  name: string;
  start: PlainDate;
  code?: string;
  owner?: string;
  calendar?: WorkCalendar;
}

/**
 * 문서에 저장할 형태로 줄인다 — 커버리지 판정에 필요한 네 가지 + 표준이 들고 다니는 지식(조건·요령·산출물).
 * 기본 소요·담당·게이트 조건은 활동에 깔리므로 여기 두 번 담지 않는다.
 */
export function templateItems(template: ProjectTemplate): TemplateItem[] {
  return template.items.map((spec) => {
    const item: TemplateItem = { id: spec.id, phaseId: spec.phaseId, name: spec.name, requirement: spec.requirement };
    if (spec.condition?.trim()) item.condition = spec.condition.trim();
    if (spec.guidance?.trim()) item.guidance = spec.guidance.trim();
    if (spec.deliverables?.length) item.deliverables = [...new Set(spec.deliverables.map((d) => d.trim()).filter(Boolean))];
    return item;
  });
}

/**
 * 새 프로젝트를 만든다.
 *
 * `필수` 항목은 채택으로, `권장`·`조건부` 항목은 **미결정**으로 시작한다.
 * 처음부터 다 채택해 두면 "결정했다"는 기록이 거짓이 된다 — 정하지 않은 것은
 * 정하지 않은 채로 두고 눈에 띄게 하는 것이 이 도구의 요지다.
 */
export function instantiateProject(
  template: ProjectTemplate,
  options: NewProjectOptions,
): CairnDoc {
  const calendar = options.calendar ?? KR_FIVE_DAY;

  const activities: Activity[] = template.items.map((item) => {
    const activity: Activity = {
      id: item.id,
      phaseId: item.phaseId,
      name: item.name,
      // 통과 조건이 붙은 항목은 게이트다. `kind` 와 `gates` 는 짝으로 움직인다.
      kind: item.gate && item.gate.length > 0 ? "gate" : "task",
      adoption: item.requirement === "required" ? "adopted" : "undecided",
      status: "todo",
      duration: item.duration,
      basis: item.basis ?? "workdays",
      templateItemId: item.id,
    };
    if (item.owner) activity.owner = item.owner;
    if (item.party) activity.party = item.party;
    if (item.notes) activity.notes = item.notes;
    // 표준이 아는 산출물은 활동의 체크리스트로 깔린다 — 매번 다시 적지 않는다
    const deliverables = [...new Set((item.deliverables ?? []).map((d) => d.trim()).filter(Boolean))];
    if (deliverables.length > 0) activity.deliverables = deliverables.map((name) => ({ name, done: false }));
    return activity;
  });

  const known = new Set(activities.map((a) => a.id));
  const links: Link[] = template.links
    .filter((l) => known.has(l.from) && known.has(l.to) && l.from !== l.to)
    .map((l, i) => ({
      id: `L${String(i + 1).padStart(2, "0")}`,
      from: l.from,
      to: l.to,
      type: l.type ?? "FS",
      lag: l.lag ?? 0,
    }));

  const gates: Gate[] = template.items
    .filter((item) => item.gate && item.gate.length > 0)
    .map((item) => ({
      activityId: item.id,
      criteria: item.gate!.map((text) => ({ text, required: true, done: false })),
    }));

  return {
    schemaVersion: SCHEMA_VERSION,
    project: {
      name: options.name,
      code: options.code,
      owner: options.owner,
      anchor: { start: options.start },
      calendarId: calendar.id,
      templateRef: { id: template.id, version: template.version },
    },
    template: templateItems(template),
    phases: [...template.phases].sort((a, b) => a.order - b.order),
    activities,
    links,
    gates,
    calendars: [calendar],
  };
}

/** 템플릿 없이 시작한다. 단계 하나만 있고 나머지는 직접 채운다. */
export function blankProject(options: NewProjectOptions): CairnDoc {
  const calendar = options.calendar ?? KR_FIVE_DAY;
  return {
    schemaVersion: SCHEMA_VERSION,
    project: {
      name: options.name,
      code: options.code,
      owner: options.owner,
      anchor: { start: options.start },
      calendarId: calendar.id,
    },
    template: [],
    phases: [{ id: "P1", name: "단계 1", order: 1, color: "#2B5FA8" }],
    activities: [],
    links: [],
    gates: [],
    calendars: [calendar],
  };
}

export interface TemplateMeta {
  id: string;
  name: string;
  version: number;
  description: string;
}

export interface ToTemplateOptions {
  /**
   * 기본 소요를 어디서 가져오나. `actual` 이면 착수·종료 실적이 둘 다 있는 활동은 **실제 걸린 날수**를
   * 쓴다 — 표준이 경험으로 좋아지는 길. 실적이 없는 활동은 계획값 그대로.
   */
  durations?: "plan" | "actual";
}

/** 실적이 둘 다 있어 소요를 잴 수 있는 활동 수. 저장 대화상자가 "N개 활동에 실적" 을 말할 때 쓴다. */
export function measuredActivities(doc: CairnDoc): number {
  return doc.activities.filter((a) => a.templateItemId && a.actualStart && a.actualFinish).length;
}

/**
 * 지금 프로젝트를 템플릿으로 뽑는다. 한 번 해 본 프로젝트를 다음에 재사용하는 경로다.
 *
 * 템플릿 항목과 이어지지 않은 활동(그때그때 추가한 것)은 **템플릿에 들어가지 않는다** —
 * 템플릿은 "항상 챙겨야 할 것"이지 "그때 있었던 것"이 아니다.
 */
export function toProjectTemplate(
  doc: CairnDoc,
  meta: TemplateMeta,
  options: ToTemplateOptions = {},
): ProjectTemplate {
  const cal = calendarOf(doc);
  const byTemplateItem = new Map(
    doc.activities.filter((a) => a.templateItemId).map((a) => [a.templateItemId!, a]),
  );
  const durationOf = (a: Activity): number => {
    if (options.durations === "actual" && a.actualStart && a.actualFinish && a.kind !== "milestone") {
      return Math.max(1, durationBetween(cal, a.actualStart, a.actualFinish, a.basis));
    }
    return a.duration;
  };
  const gateByActivity = new Map(doc.gates.map((g) => [g.activityId, g]));

  const items: TemplateItemSpec[] = doc.template.map((item) => {
    const activity = byTemplateItem.get(item.id);
    const spec: TemplateItemSpec = {
      id: item.id,
      phaseId: item.phaseId,
      name: item.name,
      requirement: item.requirement,
      duration: activity ? durationOf(activity) : 5,
    };
    if (activity?.basis && activity.basis !== "workdays") spec.basis = activity.basis;
    if (activity?.owner) spec.owner = activity.owner;
    if (activity?.party) spec.party = activity.party;
    const gate = activity ? gateByActivity.get(activity.id) : undefined;
    if (gate) spec.gate = gate.criteria.filter((c) => c.required).map((c) => c.text);
    // 산출물은 활동의 체크리스트에서 — 이번 프로젝트에서 실제로 챙긴 것이 표준이 된다.
    // 활동이 없으면(미정·프로젝트에 없음) 표준 항목이 들고 있던 것을 그대로.
    const deliverables = activity?.deliverables?.map((d) => d.name) ?? item.deliverables;
    if (deliverables?.length) spec.deliverables = [...deliverables];
    if (item.condition) spec.condition = item.condition;
    if (item.guidance) spec.guidance = item.guidance;
    return spec;
  });

  const templateItemOf = new Map(
    doc.activities.filter((a) => a.templateItemId).map((a) => [a.id, a.templateItemId!]),
  );
  const links: TemplateLinkSpec[] = doc.links
    .filter((l) => templateItemOf.has(l.from) && templateItemOf.has(l.to))
    .map((l) => {
      const spec: TemplateLinkSpec = {
        from: templateItemOf.get(l.from)!,
        to: templateItemOf.get(l.to)!,
      };
      if (l.type !== "FS") spec.type = l.type;
      if (l.lag !== 0) spec.lag = l.lag;
      return spec;
    });

  return {
    ...meta,
    phases: doc.phases.map((p) => ({ ...p })),
    items,
    links,
  };
}

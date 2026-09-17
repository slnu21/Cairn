/**
 * 표준 개정 전파 — 템플릿이 바뀌었을 때 진행 중인 프로젝트가 그것을 안다.
 *
 * 프레임워크 운영의 핵심은 이것이다: *배운 것을 표준에 넣고, 돌아가는 프로젝트가 그것을 안다.*
 * 설비 도입 표준을 v3 로 고쳐 "전기 안전 검사"를 필수로 넣었다면 v2 로 만든 프로젝트 여덟 개가
 * 그 사실을 들어야 한다. 이 모듈은 문서의 표준 항목(`doc.template`)과 템플릿을 견주어
 * **무엇이 다른지**를 내고, 항목별로 **받아들이는** 함수를 준다.
 *
 * 받아들이는 방식은 이 앱의 철학 그대로다 — 추가된 항목은 **미정**으로 들어온다(활동을 만들지
 * 않는다). 정하지 않은 것은 정하지 않은 채로 눈에 띄게.
 *
 * 순수 함수. 문서를 바꾸는 규칙은 `core/edit` 의 것을 부른다.
 */

import type { CairnDoc, Phase, TemplateItem, TemplateRequirement } from "./doc";
import { addPhase, removeTemplateItem, setTemplateRef, updateTemplateItem } from "./edit";
import { DecisionError } from "./decisions";
import { REQUIREMENT_LABEL } from "./labels";
import { templateItems, type ProjectTemplate } from "./template";

export type ChangedField = "name" | "phaseId" | "requirement" | "condition" | "guidance" | "deliverables";

export interface ItemChange {
  id: string;
  before: TemplateItem;
  after: TemplateItem;
  fields: ChangedField[];
}

export interface TemplateDiff {
  templateId: string;
  templateVersion: number;
  /** 문서가 가리키는 판. 템플릿 없이 만든 프로젝트면 없다. */
  docVersion: number | undefined;
  /** 템플릿에는 있는데 문서에 없는 항목 — 받아들이면 미정으로 들어온다. */
  added: TemplateItem[];
  /** 문서에는 있는데 템플릿에서 사라진 항목 — 받아들이면 기준에서 빠지고 활동은 프로젝트 고유로 남는다. */
  removed: TemplateItem[];
  changed: ItemChange[];
  /** 템플릿의 단계 중 문서에 없는 것 — 추가 항목이 그 단계에 있으면 함께 만들어진다. */
  missingPhases: Phase[];
}

function sameList(a: readonly string[] | undefined, b: readonly string[] | undefined): boolean {
  const x = a ?? [];
  const y = b ?? [];
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

/** 문서의 표준 항목과 템플릿을 id 로 맞춰 본다. 이름이 같아도 id 가 다르면 다른 항목이다. */
export function diffTemplate(doc: CairnDoc, template: ProjectTemplate): TemplateDiff {
  const target = templateItems(template);
  const targetById = new Map(target.map((t) => [t.id, t]));
  const docById = new Map(doc.template.map((t) => [t.id, t]));

  const added = target.filter((t) => !docById.has(t.id));
  const removed = doc.template.filter((t) => !targetById.has(t.id));
  const changed: ItemChange[] = [];
  for (const after of target) {
    const before = docById.get(after.id);
    if (!before) continue;
    const fields: ChangedField[] = [];
    if (before.name !== after.name) fields.push("name");
    if (before.phaseId !== after.phaseId) fields.push("phaseId");
    if (before.requirement !== after.requirement) fields.push("requirement");
    if ((before.condition ?? "") !== (after.condition ?? "")) fields.push("condition");
    if ((before.guidance ?? "") !== (after.guidance ?? "")) fields.push("guidance");
    if (!sameList(before.deliverables, after.deliverables)) fields.push("deliverables");
    if (fields.length > 0) changed.push({ id: after.id, before, after, fields });
  }

  const docPhaseIds = new Set(doc.phases.map((p) => p.id));
  const missingPhases = template.phases.filter((p) => !docPhaseIds.has(p.id));

  return {
    templateId: template.id,
    templateVersion: template.version,
    docVersion: doc.project.templateRef?.id === template.id ? doc.project.templateRef.version : undefined,
    added,
    removed,
    changed,
    missingPhases,
  };
}

export function isEmptyDiff(diff: TemplateDiff): boolean {
  return diff.added.length === 0 && diff.removed.length === 0 && diff.changed.length === 0;
}

/**
 * 템플릿의 단계가 문서에 없으면 **같은 id 로** 만든다. 색은 문서의 규칙(`addPhase`)을 따르되 이름은
 * 템플릿의 것. id 를 지키는 이유는 추가 항목의 `phaseId` 가 그 id 를 가리키기 때문이다.
 */
function ensurePhase(doc: CairnDoc, phase: Phase): CairnDoc {
  if (doc.phases.some((p) => p.id === phase.id)) return doc;
  const { doc: withPhase, id } = addPhase(doc, phase.name);
  if (id === phase.id) return withPhase;
  return {
    ...withPhase,
    phases: withPhase.phases.map((p) => (p.id === id ? { ...p, id: phase.id } : p)),
  };
}

/**
 * 추가된 항목을 받아들인다 — **템플릿의 id 그대로** 들어와야 다음 개정 때 또 "추가"로 잡히지 않는다.
 * 활동은 만들지 않는다. 점검 표에 미정·"프로젝트에 없음"으로 나타나고, 거기서 결정한다.
 */
export function acceptAdded(doc: CairnDoc, template: ProjectTemplate, itemId: string): CairnDoc {
  const spec = templateItems(template).find((t) => t.id === itemId);
  if (!spec) throw new DecisionError(`템플릿에 없는 항목이다: ${itemId}`);
  if (doc.template.some((t) => t.id === itemId)) return doc;
  const phase = template.phases.find((p) => p.id === spec.phaseId);
  if (!phase) throw new DecisionError(`템플릿 항목 '${itemId}' 의 단계가 템플릿에 없다: ${spec.phaseId}`);
  const withPhase = ensurePhase(doc, phase);
  if (withPhase.template.some((t) => t.phaseId === spec.phaseId && t.name === spec.name)) {
    throw new DecisionError(`이 단계에 같은 이름의 항목이 이미 있다: ${spec.name}`);
  }
  return { ...withPhase, template: [...withPhase.template, { ...spec }] };
}

/** 사라진 항목을 기준에서 뺀다. 규칙(활동은 프로젝트 고유로 남고, 해당없음 활동만 함께 사라짐)은 `removeTemplateItem`. */
export function acceptRemoved(doc: CairnDoc, itemId: string): CairnDoc {
  if (!doc.template.some((t) => t.id === itemId)) return doc;
  return removeTemplateItem(doc, itemId);
}

/** 바뀐 항목을 템플릿의 값으로 맞춘다. 단계가 바뀌었는데 문서에 없으면 만든다. 결정(적용/해당없음)은 건드리지 않는다. */
export function acceptChanged(doc: CairnDoc, template: ProjectTemplate, itemId: string): CairnDoc {
  const spec = templateItems(template).find((t) => t.id === itemId);
  if (!spec) throw new DecisionError(`템플릿에 없는 항목이다: ${itemId}`);
  if (!doc.template.some((t) => t.id === itemId)) return doc;
  let next = doc;
  if (!next.phases.some((p) => p.id === spec.phaseId)) {
    const phase = template.phases.find((p) => p.id === spec.phaseId);
    if (!phase) throw new DecisionError(`템플릿 항목 '${itemId}' 의 단계가 템플릿에 없다: ${spec.phaseId}`);
    next = ensurePhase(next, phase);
  }
  return updateTemplateItem(next, itemId, {
    name: spec.name,
    phaseId: spec.phaseId,
    requirement: spec.requirement as TemplateRequirement,
    condition: spec.condition ?? "",
    guidance: spec.guidance ?? "",
    deliverables: spec.deliverables ?? [],
  });
}

/**
 * 전부 받아들이고 프로젝트를 그 판의 인스턴스로 적는다. 순서는 추가 → 변경 → 삭제 —
 * 변경이 단계를 옮길 수 있으니 추가가 만든 단계가 먼저 있어야 한다.
 */
export function acceptAll(doc: CairnDoc, template: ProjectTemplate): CairnDoc {
  const diff = diffTemplate(doc, template);
  let next = doc;
  for (const t of diff.added) next = acceptAdded(next, template, t.id);
  for (const c of diff.changed) next = acceptChanged(next, template, c.id);
  for (const t of diff.removed) next = acceptRemoved(next, t.id);
  return setTemplateRef(next, { id: template.id, version: template.version });
}

/** 항목별 사람의 말. 화면 두 곳(배너·목록)이 같은 문장을 쓴다. */
export function describeChange(change: ItemChange, phaseName: (id: string) => string): string {
  const parts: string[] = [];
  for (const f of change.fields) {
    switch (f) {
      case "name":
        parts.push(`이름 '${change.before.name}' → '${change.after.name}'`);
        break;
      case "phaseId":
        parts.push(`단계 ${phaseName(change.before.phaseId)} → ${phaseName(change.after.phaseId)}`);
        break;
      case "requirement":
        parts.push(`요구 수준 ${REQUIREMENT_LABEL[change.before.requirement]} → ${REQUIREMENT_LABEL[change.after.requirement]}`);
        break;
      case "condition":
        parts.push(change.after.condition ? `조건 '${change.after.condition}'` : "조건 없앰");
        break;
      case "guidance":
        parts.push(change.after.guidance ? "요령 갱신" : "요령 없앰");
        break;
      case "deliverables":
        parts.push(`산출물 ${change.after.deliverables?.length ?? 0}개`);
        break;
    }
  }
  return parts.join(" · ");
}

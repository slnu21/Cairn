/**
 * 문서를 바꾸는 함수. **전부 순수 함수다** — 새 문서를 돌려주고 원본은 건드리지 않는다.
 *
 * 화면이 문서를 직접 주무르면 규칙이 화면마다 갈라진다. 특히 "해당없음에는 사유가 필수"
 * 같은 규칙은 이 앱의 요지라서, 한 곳에서만 강제해야 한다.
 */

import type { TemplateItem } from "./coverage";
import type { Activity, Adoption, CairnDoc, Gate, GateCriterion } from "./doc";
import { TERM } from "./labels";

export class DecisionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DecisionError";
  }
}

/**
 * 채택 여부를 정한다. `해당없음`에는 사유가 반드시 있어야 한다 —
 * 사유 없는 제외를 막는 것이 이 앱의 존재 이유다.
 */
export function setAdoption(
  doc: CairnDoc,
  activityId: string,
  adoption: Adoption,
  naReason?: string,
): CairnDoc {
  const activity = doc.activities.find((a) => a.id === activityId);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${activityId}`);

  const reason = naReason?.trim();
  if (adoption === "na" && !reason) {
    throw new DecisionError("해당없음으로 두려면 사유가 필요하다");
  }

  return {
    ...doc,
    activities: doc.activities.map((a) => {
      if (a.id !== activityId) return a;
      const next: Activity = { ...a, adoption };
      if (adoption === "na") next.naReason = reason;
      else delete next.naReason;
      return next;
    }),
  };
}

/** 이미 쓰고 있는 id 를 피해 새 id 를 만든다. */
export function nextActivityId(doc: CairnDoc, prefix: string): string {
  const used = new Set(doc.activities.map((a) => a.id));
  for (let n = 1; n < 10_000; n++) {
    const candidate = `${prefix}${n}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new DecisionError(`id 를 만들지 못했다: ${prefix}`);
}

export interface InstantiateOptions {
  adoption: Adoption;
  naReason?: string;
  /** 기본 5 근무일. 나중에 템플릿이 기본값을 갖게 되면 거기서 온다. */
  duration?: number;
}

/**
 * 템플릿에는 있지만 프로젝트에 활동이 없는 항목을 실제로 만든다.
 *
 * **해당없음도 활동을 만든다** — 사유를 어딘가에는 적어야 하고, 그 자리가 활동이다.
 * 선·후행은 만들지 않는다. 어디에 붙일지는 사람이 정할 일이다.
 */
export function instantiateTemplateItem(
  doc: CairnDoc,
  item: TemplateItem,
  options: InstantiateOptions,
): CairnDoc {
  if (doc.activities.some((a) => a.templateItemId === item.id)) {
    throw new DecisionError(`이미 프로젝트에 있는 ${TERM.templateItem}이다: ${item.id}`);
  }
  if (!doc.phases.some((p) => p.id === item.phaseId)) {
    throw new DecisionError(`${TERM.templateItem}의 단계가 프로젝트에 없다: ${item.phaseId}`);
  }
  const reason = options.naReason?.trim();
  if (options.adoption === "na" && !reason) {
    throw new DecisionError("해당없음으로 두려면 사유가 필요하다");
  }

  const activity: Activity = {
    id: nextActivityId(doc, "T"),
    phaseId: item.phaseId,
    name: item.name,
    kind: "task",
    adoption: options.adoption,
    status: "todo",
    duration: options.duration ?? 5,
    basis: "workdays",
    templateItemId: item.id,
  };
  if (options.adoption === "na") activity.naReason = reason;
  // 표준이 아는 산출물은 체크리스트로 깔린다 — 새 프로젝트를 만들 때(`instantiateProject`)와 같은 규칙
  if (item.deliverables?.length) {
    activity.deliverables = item.deliverables.map((name) => ({ name, done: false }));
  }

  return { ...doc, activities: [...doc.activities, activity] };
}

/** 게이트 통과 조건 하나를 체크하거나 푼다. */
export function setGateCriterion(
  doc: CairnDoc,
  activityId: string,
  criterionText: string,
  done: boolean,
): CairnDoc {
  const gate = doc.gates.find((g) => g.activityId === activityId);
  if (!gate) throw new DecisionError(`게이트를 찾을 수 없다: ${activityId}`);
  if (!gate.criteria.some((c) => c.text === criterionText)) {
    throw new DecisionError(`게이트 조건을 찾을 수 없다: ${criterionText}`);
  }

  return {
    ...doc,
    gates: doc.gates.map((g): Gate => {
      if (g.activityId !== activityId) return g;
      return {
        ...g,
        criteria: g.criteria.map((c) => (c.text === criterionText ? { ...c, done } : c)),
      };
    }),
  };
}

/** 게이트 하나를 새 조건 목록으로 갈아 끼운다. 아래 세 함수의 공통 뼈대. */
function withCriteria(
  doc: CairnDoc,
  activityId: string,
  next: (criteria: readonly GateCriterion[]) => GateCriterion[],
): CairnDoc {
  const gate = doc.gates.find((g) => g.activityId === activityId);
  if (!gate) throw new DecisionError(`게이트를 찾을 수 없다: ${activityId}`);
  return {
    ...doc,
    gates: doc.gates.map((g): Gate =>
      g.activityId === activityId ? { ...g, criteria: next(g.criteria) } : g,
    ),
  };
}

/**
 * 통과 조건을 하나 더한다.
 *
 * **문장이 곧 식별자다.** 조건을 체크·삭제할 때 텍스트로 찾으므로 같은 문장이 둘 있으면
 * 어느 쪽이 켜졌는지 알 수 없다. 그래서 중복을 만들지 않고 여기서 막는다.
 */
export function addGateCriterion(
  doc: CairnDoc,
  activityId: string,
  text: string,
  required = true,
): CairnDoc {
  const trimmed = text.trim();
  if (!trimmed) throw new DecisionError("통과 조건이 비어 있다");
  return withCriteria(doc, activityId, (criteria) => {
    if (criteria.some((c) => c.text === trimmed)) {
      throw new DecisionError(`같은 통과 조건이 이미 있다: ${trimmed}`);
    }
    return [...criteria, { text: trimmed, required, done: false }];
  });
}

/** 조건의 문장·필수 여부를 고친다. 체크 여부는 `setGateCriterion` 이 다룬다. */
export function updateGateCriterion(
  doc: CairnDoc,
  activityId: string,
  criterionText: string,
  patch: { text?: string; required?: boolean },
): CairnDoc {
  const renamed = patch.text?.trim();
  if (patch.text !== undefined && !renamed) throw new DecisionError("통과 조건은 비울 수 없다");
  return withCriteria(doc, activityId, (criteria) => {
    if (!criteria.some((c) => c.text === criterionText)) {
      throw new DecisionError(`게이트 조건을 찾을 수 없다: ${criterionText}`);
    }
    if (renamed && renamed !== criterionText && criteria.some((c) => c.text === renamed)) {
      throw new DecisionError(`같은 통과 조건이 이미 있다: ${renamed}`);
    }
    return criteria.map((c) =>
      c.text === criterionText
        ? { ...c, ...(renamed ? { text: renamed } : {}), ...(patch.required !== undefined ? { required: patch.required } : {}) }
        : c,
    );
  });
}

export function removeGateCriterion(
  doc: CairnDoc,
  activityId: string,
  criterionText: string,
): CairnDoc {
  return withCriteria(doc, activityId, (criteria) => {
    if (!criteria.some((c) => c.text === criterionText)) {
      throw new DecisionError(`게이트 조건을 찾을 수 없다: ${criterionText}`);
    }
    return criteria.filter((c) => c.text !== criterionText);
  });
}

export interface GateStatus {
  activityId: string;
  total: number;
  met: number;
  unmet: string[];
  /** 필수 조건을 모두 채웠는가. */
  passable: boolean;
}

export function gateStatus(doc: CairnDoc, activityId: string): GateStatus | null {
  const gate = doc.gates.find((g) => g.activityId === activityId);
  if (!gate) return null;
  const required = gate.criteria.filter((c) => c.required);
  const unmet = required.filter((c) => !c.done).map((c) => c.text);
  return {
    activityId,
    total: required.length,
    met: required.length - unmet.length,
    unmet,
    passable: unmet.length === 0,
  };
}

export function allGateStatuses(doc: CairnDoc): GateStatus[] {
  return doc.gates
    .map((g) => gateStatus(doc, g.activityId))
    .filter((s): s is GateStatus => s !== null);
}

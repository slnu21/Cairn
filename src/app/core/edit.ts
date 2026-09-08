/**
 * 문서 편집 — 활동·연결·단계·프로젝트 머리.
 *
 * `decisions.ts` 와 같은 규칙을 따른다: **전부 순수 함수**, 새 문서를 돌려주고 원본은
 * 건드리지 않는다. 화면이 스프레드로 문서를 주무르기 시작하면 규칙이 화면마다 갈라진다.
 *
 * 채택 여부(`adoption`)와 게이트 조건은 여기가 아니라 `decisions.ts` 에서 다룬다 —
 * "해당없음에는 사유 필수" 같은 규칙이 두 곳에 생기면 안 되기 때문이다.
 */

import type { DurationBasis } from "./calendar";
import { isPlainDate, type PlainDate } from "./date";
import { DecisionError, nextActivityId } from "./decisions";
import type { Activity, CairnDoc, Link, LinkType, Phase, ProjectHead } from "./doc";
import { findCycles } from "./schedule";

/** 색각 이상 분리도 검증을 통과한 조합. `docs/pitfalls.md` 참조. */
export const PHASE_COLORS = ["#2B5FA8", "#B5761E", "#3E9E63", "#8E2547", "#6B4FB0"] as const;

// ── 활동 ────────────────────────────────────────────────────────────────────

export interface NewActivityInput {
  phaseId: string;
  name: string;
  duration?: number;
  basis?: DurationBasis;
  owner?: string;
  party?: string;
}

export function addActivity(doc: CairnDoc, input: NewActivityInput): { doc: CairnDoc; id: string } {
  if (!doc.phases.some((p) => p.id === input.phaseId)) {
    throw new DecisionError(`단계를 찾을 수 없다: ${input.phaseId}`);
  }
  const name = input.name.trim();
  if (!name) throw new DecisionError("활동 이름이 비어 있다");

  const activity: Activity = {
    id: nextActivityId(doc, "A"),
    phaseId: input.phaseId,
    name,
    kind: "task",
    // 직접 추가한 활동은 템플릿 밖이라 결정할 것이 없다 — 만든 순간 채택이다
    adoption: "adopted",
    status: "todo",
    duration: input.duration ?? 5,
    basis: input.basis ?? "workdays",
  };
  if (input.owner?.trim()) activity.owner = input.owner.trim();
  if (input.party?.trim()) activity.party = input.party.trim();

  return { doc: { ...doc, activities: [...doc.activities, activity] }, id: activity.id };
}

/** 채택 여부·사유는 받지 않는다 — 그건 `decisions.setAdoption` 의 일이다. */
export type ActivityPatch = Partial<
  Pick<
    Activity,
    "name" | "phaseId" | "duration" | "basis" | "status" | "owner" | "party" | "notes" | "constraint" | "deadline" | "kind"
  >
>;

export function updateActivity(doc: CairnDoc, id: string, patch: ActivityPatch): CairnDoc {
  const activity = doc.activities.find((a) => a.id === id);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${id}`);

  if (patch.name !== undefined && !patch.name.trim()) {
    throw new DecisionError("활동 이름은 비울 수 없다");
  }
  if (patch.phaseId !== undefined && !doc.phases.some((p) => p.id === patch.phaseId)) {
    throw new DecisionError(`단계를 찾을 수 없다: ${patch.phaseId}`);
  }
  if (patch.duration !== undefined && (!Number.isInteger(patch.duration) || patch.duration < 0)) {
    throw new DecisionError(`기간은 0 이상 정수여야 한다: ${patch.duration}`);
  }
  if (patch.deadline !== undefined && patch.deadline !== null && !isPlainDate(patch.deadline)) {
    throw new DecisionError(`목표일이 날짜가 아니다: ${patch.deadline}`);
  }
  if (patch.constraint && !isPlainDate(patch.constraint.date)) {
    throw new DecisionError(`제약 날짜가 잘못됐다: ${patch.constraint.date}`);
  }

  return {
    ...doc,
    activities: doc.activities.map((a) => {
      if (a.id !== id) return a;
      const next: Activity = { ...a, ...patch };
      if (patch.name !== undefined) next.name = patch.name.trim();
      // 빈 문자열로 지우는 경우를 필드에서 아예 없앤다 — 저장 파일이 지저분해진다
      for (const key of ["owner", "party", "notes"] as const) {
        if (patch[key] !== undefined && !patch[key]?.trim()) delete next[key];
      }
      if (patch.deadline === undefined) return next;
      if (!patch.deadline) delete next.deadline;
      return next;
    }),
  };
}

/** 활동을 지우면 그 활동에 걸린 연결과 게이트도 함께 사라진다. */
export function removeActivity(doc: CairnDoc, id: string): CairnDoc {
  if (!doc.activities.some((a) => a.id === id)) {
    throw new DecisionError(`활동을 찾을 수 없다: ${id}`);
  }
  return {
    ...doc,
    activities: doc.activities.filter((a) => a.id !== id),
    links: doc.links.filter((l) => l.from !== id && l.to !== id),
    gates: doc.gates.filter((g) => g.activityId !== id),
  };
}

// ── 연결 ────────────────────────────────────────────────────────────────────

export interface NewLinkInput {
  from: string;
  to: string;
  type?: LinkType;
  lag?: number;
}

function nextLinkId(doc: CairnDoc): string {
  const used = new Set(doc.links.map((l) => l.id));
  for (let n = 1; n < 10_000; n++) {
    const candidate = `L${String(n).padStart(2, "0")}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new DecisionError("연결 id 를 만들지 못했다");
}

/**
 * 연결을 추가한다. **순환을 만드는 연결은 거절한다** —
 * 만들고 나서 "사이클입니다"라고 말하는 것보다, 만들 수 없다고 말하는 편이 낫다.
 */
export function addLink(doc: CairnDoc, input: NewLinkInput): CairnDoc {
  const { from, to } = input;
  if (from === to) throw new DecisionError("활동을 자기 자신에 이을 수 없다");
  if (!doc.activities.some((a) => a.id === from)) throw new DecisionError(`활동을 찾을 수 없다: ${from}`);
  if (!doc.activities.some((a) => a.id === to)) throw new DecisionError(`활동을 찾을 수 없다: ${to}`);
  if (doc.links.some((l) => l.from === from && l.to === to)) {
    throw new DecisionError("이미 이어져 있다");
  }
  const lag = input.lag ?? 0;
  if (!Number.isInteger(lag)) throw new DecisionError(`간격은 정수여야 한다: ${lag}`);

  const link: Link = { id: nextLinkId(doc), from, to, type: input.type ?? "FS", lag };
  const links = [...doc.links, link];

  const cycles = findCycles(
    doc.activities.map((a) => a.id),
    links,
  );
  if (cycles.length > 0) {
    const names = new Map(doc.activities.map((a) => [a.id, a.name]));
    const path = cycles[0].map((id) => names.get(id) ?? id).join(" → ");
    throw new DecisionError(`순환이 생긴다: ${path}`);
  }

  return { ...doc, links };
}

export function updateLink(
  doc: CairnDoc,
  id: string,
  patch: Partial<Pick<Link, "type" | "lag">>,
): CairnDoc {
  if (!doc.links.some((l) => l.id === id)) throw new DecisionError(`연결을 찾을 수 없다: ${id}`);
  if (patch.lag !== undefined && !Number.isInteger(patch.lag)) {
    throw new DecisionError(`간격은 정수여야 한다: ${patch.lag}`);
  }
  return { ...doc, links: doc.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

export function removeLink(doc: CairnDoc, id: string): CairnDoc {
  if (!doc.links.some((l) => l.id === id)) throw new DecisionError(`연결을 찾을 수 없다: ${id}`);
  return { ...doc, links: doc.links.filter((l) => l.id !== id) };
}

// ── 단계 ────────────────────────────────────────────────────────────────────

export function addPhase(doc: CairnDoc, name?: string): { doc: CairnDoc; id: string } {
  const used = new Set(doc.phases.map((p) => p.id));
  let id = "";
  for (let n = 1; n < 1000; n++) {
    if (!used.has(`P${n}`)) {
      id = `P${n}`;
      break;
    }
  }
  if (!id) throw new DecisionError("단계 id 를 만들지 못했다");

  const order = doc.phases.reduce((max, p) => Math.max(max, p.order), 0) + 1;
  const phase: Phase = {
    id,
    name: name?.trim() || `단계 ${order}`,
    order,
    color: PHASE_COLORS[doc.phases.length % PHASE_COLORS.length],
  };
  return { doc: { ...doc, phases: [...doc.phases, phase] }, id };
}

export function updatePhase(
  doc: CairnDoc,
  id: string,
  patch: Partial<Pick<Phase, "name" | "color">>,
): CairnDoc {
  if (!doc.phases.some((p) => p.id === id)) throw new DecisionError(`단계를 찾을 수 없다: ${id}`);
  if (patch.name !== undefined && !patch.name.trim()) {
    throw new DecisionError("단계 이름은 비울 수 없다");
  }
  return {
    ...doc,
    phases: doc.phases.map((p) =>
      p.id === id ? { ...p, ...patch, name: patch.name?.trim() ?? p.name } : p,
    ),
  };
}

/** 단계를 위아래로 옮긴다. `order` 를 직접 만지지 않고 이웃과 맞바꾼다. */
export function movePhase(doc: CairnDoc, id: string, direction: "up" | "down"): CairnDoc {
  const sorted = [...doc.phases].sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((p) => p.id === id);
  if (index < 0) throw new DecisionError(`단계를 찾을 수 없다: ${id}`);
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= sorted.length) return doc;

  const a = sorted[index];
  const b = sorted[swapWith];
  return {
    ...doc,
    phases: doc.phases.map((p) =>
      p.id === a.id ? { ...p, order: b.order } : p.id === b.id ? { ...p, order: a.order } : p,
    ),
  };
}

/** 비어 있는 단계만 지울 수 있다 — 활동이나 템플릿 항목을 조용히 잃지 않게. */
export function removePhase(doc: CairnDoc, id: string): CairnDoc {
  if (!doc.phases.some((p) => p.id === id)) throw new DecisionError(`단계를 찾을 수 없다: ${id}`);
  if (doc.phases.length === 1) throw new DecisionError("마지막 단계는 지울 수 없다");

  const activities = doc.activities.filter((a) => a.phaseId === id).length;
  if (activities > 0) {
    throw new DecisionError(`이 단계에 활동이 ${activities}건 남아 있다 — 옮기거나 지운 뒤에 지울 것`);
  }
  const items = doc.template.filter((t) => t.phaseId === id).length;
  if (items > 0) {
    throw new DecisionError(`이 단계에 템플릿 항목이 ${items}건 남아 있다`);
  }
  return { ...doc, phases: doc.phases.filter((p) => p.id !== id) };
}

// ── 프로젝트 머리 ────────────────────────────────────────────────────────────

export function updateProject(
  doc: CairnDoc,
  patch: Partial<Pick<ProjectHead, "name" | "code" | "owner">> & { start?: PlainDate },
): CairnDoc {
  if (patch.name !== undefined && !patch.name.trim()) {
    throw new DecisionError("프로젝트 이름은 비울 수 없다");
  }
  if (patch.start !== undefined && !isPlainDate(patch.start)) {
    throw new DecisionError(`시작일이 날짜가 아니다: ${patch.start}`);
  }
  const { start, ...head } = patch;
  return {
    ...doc,
    project: {
      ...doc.project,
      ...head,
      ...(head.name !== undefined ? { name: head.name.trim() } : {}),
      ...(start ? { anchor: { ...doc.project.anchor, start } } : {}),
    },
  };
}

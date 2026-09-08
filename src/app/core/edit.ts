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
import type {
  Activity,
  ActivityKind,
  CairnDoc,
  Deliverable,
  FileRef,
  Link,
  LinkType,
  Phase,
  ProjectHead,
  StartConstraint,
} from "./doc";
import { isAbsolutePath } from "./files";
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

/**
 * 채택 여부·사유는 받지 않는다 — 그건 `decisions.setAdoption` 의 일이다.
 * 종류(`kind`)도 여기가 아니라 `setActivityKind` 다 — 게이트 레코드가 같이 따라와야 한다.
 *
 * `deadline`·`constraint` 에 `null` 을 주면 **지운다**. `undefined` 는 "안 건드림"이라
 * 지우는 뜻을 담을 수 없어 둘을 나눈다.
 */
export type ActivityPatch = Partial<
  Pick<Activity, "name" | "phaseId" | "duration" | "basis" | "status" | "owner" | "party" | "notes">
> & {
  deadline?: PlainDate | null;
  constraint?: StartConstraint | null;
};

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
  // 마일스톤은 날짜 하나를 못 박는 자리다. 기간을 주고 싶으면 종류부터 바꿔야 한다 —
  // 조용히 0으로 되돌리면 입력한 값이 어디로 갔는지 알 수 없다.
  if (patch.duration !== undefined && patch.duration !== 0 && activity.kind === "milestone") {
    throw new DecisionError("마일스톤은 기간이 0이다 — 기간을 주려면 종류를 작업으로 바꿀 것");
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
      const next: Activity = { ...a, ...patch } as Activity;
      if (patch.name !== undefined) next.name = patch.name.trim();
      // 빈 문자열로 지우는 경우를 필드에서 아예 없앤다 — 저장 파일이 지저분해진다
      for (const key of ["owner", "party", "notes"] as const) {
        if (patch[key] !== undefined && !patch[key]?.trim()) delete next[key];
      }
      if (patch.deadline !== undefined && !patch.deadline) delete next.deadline;
      if (patch.constraint !== undefined && !patch.constraint) delete next.constraint;
      return next;
    }),
  };
}

/**
 * 활동의 종류를 바꾼다. **게이트 레코드가 함께 따라온다** —
 * `kind: "gate"` 인데 통과 조건이 없거나, 조건만 남고 종류가 작업인 상태를 만들지 않는다.
 *
 * 게이트에서 벗어나면 조건 목록은 사라진다. 되돌릴 수 없으므로 화면에서 한 번 묻는다.
 */
export function setActivityKind(doc: CairnDoc, id: string, kind: ActivityKind): CairnDoc {
  const activity = doc.activities.find((a) => a.id === id);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${id}`);
  if (activity.kind === kind) return doc;

  const activities = doc.activities.map((a) =>
    a.id === id ? { ...a, kind, ...(kind === "milestone" ? { duration: 0 } : {}) } : a,
  );
  const gates =
    kind === "gate"
      ? doc.gates.some((g) => g.activityId === id)
        ? doc.gates
        : [...doc.gates, { activityId: id, criteria: [] }]
      : doc.gates.filter((g) => g.activityId !== id);

  return { ...doc, activities, gates };
}

// ── 산출물 체크리스트 ────────────────────────────────────────────────────────
//
// 계층은 여기서 멈춘다(`단계 → 활동 → 체크리스트`). 이름이 곧 식별자라 중복을 막는다 —
// 게이트 조건과 같은 이유다.

function withDeliverables(
  doc: CairnDoc,
  id: string,
  next: (list: readonly Deliverable[]) => Deliverable[],
): CairnDoc {
  const activity = doc.activities.find((a) => a.id === id);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${id}`);
  const list = next(activity.deliverables ?? []);
  return {
    ...doc,
    activities: doc.activities.map((a) => {
      if (a.id !== id) return a;
      const updated: Activity = { ...a, deliverables: list };
      // 빈 목록은 필드째 지운다 — 저장 파일에 `"deliverables": []` 가 남지 않게.
      if (list.length === 0) delete updated.deliverables;
      return updated;
    }),
  };
}

export function addDeliverable(doc: CairnDoc, id: string, name: string): CairnDoc {
  const trimmed = name.trim();
  if (!trimmed) throw new DecisionError("산출물 이름이 비어 있다");
  return withDeliverables(doc, id, (list) => {
    if (list.some((d) => d.name === trimmed)) {
      throw new DecisionError(`같은 산출물이 이미 있다: ${trimmed}`);
    }
    return [...list, { name: trimmed, done: false }];
  });
}

export function updateDeliverable(
  doc: CairnDoc,
  id: string,
  name: string,
  patch: { name?: string; done?: boolean },
): CairnDoc {
  const renamed = patch.name?.trim();
  if (patch.name !== undefined && !renamed) throw new DecisionError("산출물 이름은 비울 수 없다");
  return withDeliverables(doc, id, (list) => {
    if (!list.some((d) => d.name === name)) {
      throw new DecisionError(`산출물을 찾을 수 없다: ${name}`);
    }
    if (renamed && renamed !== name && list.some((d) => d.name === renamed)) {
      throw new DecisionError(`같은 산출물이 이미 있다: ${renamed}`);
    }
    return list.map((d) =>
      d.name === name
        ? { ...d, ...(renamed ? { name: renamed } : {}), ...(patch.done !== undefined ? { done: patch.done } : {}) }
        : d,
    );
  });
}

export function removeDeliverable(doc: CairnDoc, id: string, name: string): CairnDoc {
  return withDeliverables(doc, id, (list) => {
    if (!list.some((d) => d.name === name)) {
      throw new DecisionError(`산출물을 찾을 수 없다: ${name}`);
    }
    return list.filter((d) => d.name !== name);
  });
}

// ── 파일 링크 ────────────────────────────────────────────────────────────────
//
// 경로만 들고 있고 내용은 담지 않는다. **경로가 곧 식별자다** — 같은 파일을 두 번 걸면
// 어느 쪽을 지우는지 알 수 없다.

function withFiles(
  doc: CairnDoc,
  id: string,
  next: (list: readonly FileRef[]) => FileRef[],
): CairnDoc {
  const activity = doc.activities.find((a) => a.id === id);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${id}`);
  const list = next(activity.files ?? []);
  return {
    ...doc,
    activities: doc.activities.map((a) => {
      if (a.id !== id) return a;
      const updated: Activity = { ...a, files: list };
      if (list.length === 0) delete updated.files;
      return updated;
    }),
  };
}

export function addFileRef(doc: CairnDoc, id: string, path: string, label?: string): CairnDoc {
  const trimmed = path.trim();
  if (!trimmed) throw new DecisionError("파일 경로가 비어 있다");
  if (!isAbsolutePath(trimmed)) {
    throw new DecisionError(`전체 경로가 필요하다 — 상대 경로는 문서를 옮기면 깨진다: ${trimmed}`);
  }
  return withFiles(doc, id, (list) => {
    if (list.some((f) => f.path === trimmed)) {
      throw new DecisionError(`이미 걸려 있는 파일이다: ${trimmed}`);
    }
    const ref: FileRef = { path: trimmed };
    if (label?.trim()) ref.label = label.trim();
    return [...list, ref];
  });
}

/** 라벨만 고친다. 경로를 바꾸는 것은 다른 파일이므로 지우고 다시 건다. */
export function updateFileRef(
  doc: CairnDoc,
  id: string,
  path: string,
  patch: { label?: string | null },
): CairnDoc {
  return withFiles(doc, id, (list) => {
    if (!list.some((f) => f.path === path)) {
      throw new DecisionError(`걸려 있지 않은 파일이다: ${path}`);
    }
    return list.map((f) => {
      if (f.path !== path) return f;
      const next: FileRef = { ...f };
      const label = patch.label?.trim();
      if (label) next.label = label;
      else delete next.label;
      return next;
    });
  });
}

export function removeFileRef(doc: CairnDoc, id: string, path: string): CairnDoc {
  return withFiles(doc, id, (list) => {
    if (!list.some((f) => f.path === path)) {
      throw new DecisionError(`걸려 있지 않은 파일이다: ${path}`);
    }
    return list.filter((f) => f.path !== path);
  });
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

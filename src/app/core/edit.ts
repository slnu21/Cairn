/**
 * 문서 편집 — 활동·연결·단계·템플릿 항목·기준선·프로젝트 머리.
 *
 * `decisions.ts` 와 같은 규칙을 따른다: **전부 순수 함수**, 새 문서를 돌려주고 원본은
 * 건드리지 않는다. 화면이 스프레드로 문서를 주무르기 시작하면 규칙이 화면마다 갈라진다.
 *
 * 채택 여부(`adoption`)와 게이트 조건은 여기가 아니라 `decisions.ts` 에서 다룬다 —
 * "해당없음에는 사유 필수" 같은 규칙이 두 곳에 생기면 안 되기 때문이다.
 */

import { captureBaseline, type CaptureOptions } from "./baseline";
import type { DurationBasis, WorkCalendar } from "./calendar";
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
  TemplateItem,
  TemplateRequirement,
} from "./doc";
import { isAbsolutePath } from "./files";
import { KIND_LABEL, TERM } from "./labels";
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
  /**
   * 이 활동의 **뒤에** 잇는다(FS). 실무에서 활동은 대개 앞 활동 뒤에 붙는다 — 만들고 나서
   * 선행을 따로 고르게 하면 두 번 일이고, 그 사이 새 활동은 착수일에 홀로 떠 있다.
   */
  after?: string;
}

export function addActivity(doc: CairnDoc, input: NewActivityInput): { doc: CairnDoc; id: string } {
  if (!doc.phases.some((p) => p.id === input.phaseId)) {
    throw new DecisionError(`단계를 찾을 수 없다: ${input.phaseId}`);
  }
  const name = input.name.trim();
  if (!name) throw new DecisionError("활동 이름이 비어 있다");
  if (input.after !== undefined && !doc.activities.some((a) => a.id === input.after)) {
    throw new DecisionError(`활동을 찾을 수 없다: ${input.after}`);
  }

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

  const added = { ...doc, activities: [...doc.activities, activity] };
  // 새 노드로 들어오는 연결 하나는 순환을 만들 수 없다 — 그래도 규칙은 addLink 한 곳에 둔다
  return {
    doc: input.after === undefined ? added : addLink(added, { from: input.after, to: activity.id }),
    id: activity.id,
  };
}

// ── 이어 넣기 ────────────────────────────────────────────────────────────────

/** 이어 넣기의 한 줄. 이름이 빈 줄은 없는 줄로 친다 — 마지막 빈 줄은 "다음을 쓸 자리"다. */
export interface ChainRow {
  name: string;
  duration?: number;
  basis?: DurationBasis;
  /** 바로 위 줄과 **나란히** 시작한다(같은 선행). 첫 줄에서는 뜻이 없어 무시한다. */
  parallel?: boolean;
}

/** 기준 활동(이어 붙이는 자리)을 가리키는 선행 번호. */
export const CHAIN_ANCHOR = -1;

/**
 * 줄마다 선행이 될 줄 번호. 문법 없이 Enter 로 쌓은 순서를 연결로 바꾸는 규칙은 여기 하나다 —
 * 화면의 미리보기와 실제 적용이 같은 답을 써야 "보인 대로 만들어진다".
 *
 * - 보통 줄: 바로 위 **묶음** 전체가 끝나야 시작한다(나란히 갈라진 줄이 있으면 모두).
 * - 나란히 줄: 위 줄과 같은 선행을 갖는다.
 * - 첫 묶음의 선행은 기준 활동(`CHAIN_ANCHOR`) — 기준이 없으면 선행 없음.
 */
export function chainPredecessors(rows: readonly Pick<ChainRow, "parallel">[], hasAnchor: boolean): number[][] {
  let group: number[] = hasAnchor ? [CHAIN_ANCHOR] : [];
  let base: number[] = [];
  return rows.map((row, i) => {
    const parallel = Boolean(row.parallel) && i > 0;
    const preds = parallel ? [...base] : [...group];
    if (parallel) group.push(i);
    else {
      base = group;
      group = [i];
    }
    return preds;
  });
}

/**
 * 여러 활동을 한 번에 만들고 잇는다. **한 번의 편집**이라 되돌리기 한 번에 통째로 돌아간다.
 * 규칙은 `addActivity`·`addLink` 를 그대로 지난다 — 이름 빈칸, 없는 단계, 순환은 거기서 막힌다.
 */
export function addChain(
  doc: CairnDoc,
  input: { phaseId: string; after?: string; rows: readonly ChainRow[] },
): { doc: CairnDoc; ids: string[] } {
  const rows = input.rows.filter((r) => r.name.trim());
  if (rows.length === 0) throw new DecisionError("넣을 활동이 없다 — 이름을 한 줄 이상 적으세요");
  if (input.after !== undefined && !doc.activities.some((a) => a.id === input.after)) {
    throw new DecisionError(`활동을 찾을 수 없다: ${input.after}`);
  }
  for (const r of rows) {
    if (r.duration !== undefined && (!Number.isInteger(r.duration) || r.duration < 0)) {
      throw new DecisionError(`기간은 0 이상의 정수여야 한다: ${r.name} ${r.duration}`);
    }
  }

  let next = doc;
  const ids: string[] = [];
  for (const r of rows) {
    const made = addActivity(next, { phaseId: input.phaseId, name: r.name, duration: r.duration, basis: r.basis });
    next = made.doc;
    ids.push(made.id);
  }
  const preds = chainPredecessors(rows, input.after !== undefined);
  preds.forEach((list, i) => {
    for (const p of list) {
      next = addLink(next, { from: p === CHAIN_ANCHOR ? input.after! : ids[p], to: ids[i] });
    }
  });
  return { doc: next, ids };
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
  /** 실적. `null` 이면 지운다. 착수 실적을 적으면 상태가 `예정`이었을 때 `진행`으로, 종료 실적을 적으면 `완료`로 따라간다. */
  actualStart?: PlainDate | null;
  actualFinish?: PlainDate | null;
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
    throw new DecisionError(`마일스톤은 기간이 0이다 — 기간을 주려면 종류를 ${KIND_LABEL.task}으로 바꿀 것`);
  }
  if (patch.deadline !== undefined && patch.deadline !== null && !isPlainDate(patch.deadline)) {
    throw new DecisionError(`${TERM.deadline}이 날짜가 아니다: ${patch.deadline}`);
  }
  if (patch.constraint && !isPlainDate(patch.constraint.date)) {
    throw new DecisionError(`제약 날짜가 잘못됐다: ${patch.constraint.date}`);
  }
  for (const key of ["actualStart", "actualFinish"] as const) {
    if (patch[key] && !isPlainDate(patch[key])) {
      throw new DecisionError(`${key === "actualStart" ? TERM.actualStart : TERM.actualFinish}이 날짜가 아니다: ${patch[key]}`);
    }
  }
  const nextStart = patch.actualStart === undefined ? activity.actualStart : (patch.actualStart ?? undefined);
  const nextFinish = patch.actualFinish === undefined ? activity.actualFinish : (patch.actualFinish ?? undefined);
  if (nextStart && nextFinish && nextFinish < nextStart) {
    throw new DecisionError(`${TERM.actualFinish}이 ${TERM.actualStart}보다 앞이다: ${nextStart} → ${nextFinish}`);
  }
  // 종료 실적만 적는 것은 받지 않는다 — 시작 없이 끝난 일은 없고, 그러면 ES 가 계획인 채 EF 만 사실이 된다
  if (nextFinish && !nextStart) {
    throw new DecisionError(`${TERM.actualFinish}을 적으려면 ${TERM.actualStart}부터 적을 것`);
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
      if (patch.actualStart !== undefined && !patch.actualStart) delete next.actualStart;
      if (patch.actualFinish !== undefined && !patch.actualFinish) delete next.actualFinish;
      // 마일스톤의 실적은 하루 — 착수 실적이 곧 종료 실적이다
      if (next.kind === "milestone" && next.actualStart) next.actualFinish = next.actualStart;
      // 실적이 상태를 끌고 간다. 반대(상태가 실적을 만드는 것)는 하지 않는다 — 날짜를 추측하지 않는다.
      if (patch.actualStart && next.status === "todo") next.status = "doing";
      if (patch.actualFinish) next.status = "done";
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
    throw new DecisionError(`이 단계에 ${TERM.templateItem}이 ${items}건 남아 있다`);
  }
  return { ...doc, phases: doc.phases.filter((p) => p.id !== id) };
}

// ── 템플릿 항목 ──────────────────────────────────────────────────────────────
//
// 커버리지 판정의 **기준 자체**를 고치는 자리다. `doc.template` 을 바꾸는 곳은 여기뿐이다.
//
// 항목을 더해도 활동은 만들지 않는다. 새 항목은 `미결정`으로 남고, 채택할 때
// `decisions.instantiateTemplateItem` 이 비로소 활동을 만든다 — 더하자마자 활동까지
// 만들어 두면 "결정했다"는 기록이 거짓이 된다.
//
// **한 단계 안에서 이름은 곧 그 항목이다.** 점검 표는 단계로 묶어 이름만 보여주므로
// 같은 단계에 같은 이름이 둘이면 사람이 둘을 구별할 수 없다. id 로는 갈리지만
// 화면에서 갈리지 않으면 없는 것과 같다.

export interface NewTemplateItemInput {
  phaseId: string;
  name: string;
  /** 기본 `recommended`. */
  requirement?: TemplateRequirement;
}

function nextTemplateItemId(doc: CairnDoc): string {
  const used = new Set(doc.template.map((t) => t.id));
  for (let n = 1; n < 10_000; n++) {
    const candidate = `item${n}`;
    if (!used.has(candidate)) return candidate;
  }
  throw new DecisionError(`${TERM.templateItem} id 를 만들지 못했다`);
}

export function addTemplateItem(
  doc: CairnDoc,
  input: NewTemplateItemInput,
): { doc: CairnDoc; id: string } {
  if (!doc.phases.some((p) => p.id === input.phaseId)) {
    throw new DecisionError(`단계를 찾을 수 없다: ${input.phaseId}`);
  }
  const name = input.name.trim();
  if (!name) throw new DecisionError(`${TERM.templateItem} 이름이 비어 있다`);
  if (doc.template.some((t) => t.phaseId === input.phaseId && t.name === name)) {
    throw new DecisionError(`이 단계에 같은 이름의 항목이 이미 있다: ${name}`);
  }

  const item: TemplateItem = {
    id: nextTemplateItemId(doc),
    phaseId: input.phaseId,
    name,
    requirement: input.requirement ?? "recommended",
  };
  return { doc: { ...doc, template: [...doc.template, item] }, id: item.id };
}

/**
 * 항목을 고친다.
 *
 * 이름을 바꾸면 이 항목에서 나온 활동의 이름도 따라간다 — **활동 이름을 따로 고쳐 두지
 * 않았을 때만.** 점검 표는 항목 이름을, 흐름 지도는 활동 이름을 보여주므로 둘이 말없이
 * 갈라지면 같은 것을 두 이름으로 부르게 된다. 사람이 손댄 이름은 건드리지 않는다.
 *
 * 단계를 옮기면 활동도 함께 옮긴다. 단계는 이름표가 아니라 구조다 — 점검 표에서는 옮겨
 * 갔는데 흐름 지도에서는 제자리에 있으면 어느 쪽이 맞는지 알 수 없다.
 *
 * `requirement` 는 이미 내린 결정을 되돌리지 않는다. 권장을 필수로 올렸다고 해당없음이
 * 채택으로 바뀌면 결정 기록이 거짓이 된다.
 */
export function updateTemplateItem(
  doc: CairnDoc,
  id: string,
  patch: Partial<Pick<TemplateItem, "name" | "phaseId" | "requirement" | "condition" | "guidance" | "deliverables">>,
): CairnDoc {
  const item = doc.template.find((t) => t.id === id);
  if (!item) throw new DecisionError(`${TERM.templateItem}을 찾을 수 없다: ${id}`);

  const renamed = patch.name?.trim();
  if (patch.name !== undefined && !renamed) {
    throw new DecisionError(`${TERM.templateItem} 이름은 비울 수 없다`);
  }
  if (patch.phaseId !== undefined && !doc.phases.some((p) => p.id === patch.phaseId)) {
    throw new DecisionError(`단계를 찾을 수 없다: ${patch.phaseId}`);
  }

  const name = renamed ?? item.name;
  const phaseId = patch.phaseId ?? item.phaseId;
  if (
    (name !== item.name || phaseId !== item.phaseId) &&
    doc.template.some((t) => t.id !== id && t.phaseId === phaseId && t.name === name)
  ) {
    throw new DecisionError(`이 단계에 같은 이름의 항목이 이미 있다: ${name}`);
  }

  const template = doc.template.map((t) => {
    if (t.id !== id) return t;
    const next: TemplateItem = { ...t, name, phaseId, requirement: patch.requirement ?? t.requirement };
    // 조건·요령은 빈 값이면 필드를 지운다 — 저장 파일에 빈 문자열을 남기지 않는다
    for (const key of ["condition", "guidance"] as const) {
      if (patch[key] === undefined) continue;
      const v = patch[key]?.trim();
      if (v) next[key] = v;
      else delete next[key];
    }
    if (patch.deliverables !== undefined) {
      const names = [...new Set(patch.deliverables.map((d) => d.trim()).filter(Boolean))];
      if (names.length > 0) next.deliverables = names;
      else delete next.deliverables;
    }
    return next;
  });

  const activities = doc.activities.map((a) => {
    if (a.templateItemId !== id) return a;
    const next: Activity = { ...a, phaseId };
    if (a.name === item.name) next.name = name;
    return next;
  });

  return { ...doc, template, activities };
}

/**
 * 프로젝트 고유 활동을 **표준 항목으로 올린다** — "이번에 배운 것"이 표준이 되는 길.
 *
 * 그때그때 추가한 활동은 템플릿에 들어가지 않는다(`toProjectTemplate` 은 표준 항목과 이어진 활동만
 * 담는다). 그게 맞지만, 다음 프로젝트에서도 챙겨야 할 일이었다면 여기서 한 번 올리면 된다.
 * 새 표준 항목을 그 활동의 이름·단계로 만들고 활동에 잇는다. 결정은 `적용` 그대로 —
 * 이미 프로젝트에서 하고 있는 일이다.
 */
export function promoteActivity(
  doc: CairnDoc,
  activityId: string,
  options: { requirement?: TemplateRequirement } = {},
): { doc: CairnDoc; templateItemId: string } {
  const activity = doc.activities.find((a) => a.id === activityId);
  if (!activity) throw new DecisionError(`활동을 찾을 수 없다: ${activityId}`);
  if (activity.templateItemId) {
    throw new DecisionError(`이미 ${TERM.templateItem}과 이어진 활동이다: ${activity.templateItemId}`);
  }
  const { doc: withItem, id } = addTemplateItem(doc, {
    phaseId: activity.phaseId,
    name: activity.name,
    requirement: options.requirement ?? "recommended",
  });
  const deliverables = activity.deliverables?.map((d) => d.name);
  const template = withItem.template.map((t) =>
    t.id === id && deliverables?.length ? { ...t, deliverables } : t,
  );
  const activities = withItem.activities.map((a) =>
    a.id === activityId ? { ...a, templateItemId: id, adoption: "adopted" as const } : a,
  );
  return { doc: { ...withItem, template, activities }, templateItemId: id };
}

export interface TemplateItemRemoval {
  /** 이 항목에서 나온 활동. 없으면 `undefined`. */
  activityId?: string;
  /** 그 활동이 항목과 함께 사라지는가. */
  removesActivity: boolean;
}

/**
 * 항목을 지우면 무슨 일이 벌어지는지 미리 알려 준다. 화면은 묻기 전에 이것을 읽는다 —
 * 규칙을 view 에 옮겨 적으면 언젠가 둘이 갈라진다.
 */
export function templateItemRemoval(doc: CairnDoc, id: string): TemplateItemRemoval {
  const activity = doc.activities.find((a) => a.templateItemId === id);
  if (!activity) return { removesActivity: false };
  return { activityId: activity.id, removesActivity: activity.adoption === "na" };
}

/**
 * 템플릿 항목을 지운다 — 커버리지 기준에서 뺀다.
 *
 * 이 항목에서 나온 활동은 **프로젝트 고유 활동으로 남는다**(`templateItemId` 만 떨어진다).
 * 거기 들어간 날짜·산출물·파일을 항목 하나 지우는 김에 잃을 이유가 없다. 남은 활동은
 * 직접 추가한 활동과 같아지므로 채택으로 둔다 — 결정할 기준이 이제 없기 때문이다.
 *
 * 예외 하나: **해당없음으로 접어 둔 활동은 함께 사라진다.** 그것은 일이 아니라 "이 항목은
 * 우리에게 해당없다"는 사유를 적어 둔 자리였고, 항목이 사라지면 가리킬 것이 없다.
 */
export function removeTemplateItem(doc: CairnDoc, id: string): CairnDoc {
  if (!doc.template.some((t) => t.id === id)) {
    throw new DecisionError(`${TERM.templateItem}을 찾을 수 없다: ${id}`);
  }
  const template = doc.template.filter((t) => t.id !== id);
  const removal = templateItemRemoval(doc, id);
  if (removal.removesActivity) {
    return removeActivity({ ...doc, template }, removal.activityId!);
  }
  return {
    ...doc,
    template,
    activities: doc.activities.map((a) => {
      if (a.templateItemId !== id) return a;
      const next: Activity = { ...a, adoption: "adopted" };
      delete next.templateItemId;
      delete next.naReason;
      return next;
    }),
  };
}

// ── 기준선 ──────────────────────────────────────────────────────────────────
//
// 기준선은 얼려 두는 것이라 고치는 길이 없다. 다시 잡거나 지우거나, 이름만 바꾼다.

/**
 * 지금 계획을 기준선으로 잡는다. **이미 있으면 덮어쓴다** — 기준선이 여럿이면 "어느 것
 * 대비 지연인가"를 매번 물어야 하고, 그건 이 앱이 하지 않기로 한 무게다. 화면에서 한 번 묻는다.
 */
export function setBaseline(doc: CairnDoc, options: CaptureOptions): CairnDoc {
  if (!isPlainDate(options.savedAt)) {
    throw new DecisionError(`기준일이 날짜가 아니다: ${options.savedAt}`);
  }
  if (doc.activities.every((a) => a.adoption === "na")) {
    throw new DecisionError(`일정에 들어간 활동이 없다 — 잡을 ${TERM.baseline}이 없다`);
  }
  return { ...doc, baseline: captureBaseline(doc, options) };
}

/** 이름만 고친다. 얼려 둔 입력은 건드리지 않는다. */
export function renameBaseline(doc: CairnDoc, label: string): CairnDoc {
  if (!doc.baseline) throw new DecisionError(`${TERM.baseline}이 없다`);
  const trimmed = label.trim();
  const baseline = { ...doc.baseline };
  if (trimmed) baseline.label = trimmed;
  else delete baseline.label;
  return { ...doc, baseline };
}

export function clearBaseline(doc: CairnDoc): CairnDoc {
  if (!doc.baseline) throw new DecisionError(`${TERM.baseline}이 없다`);
  const next = { ...doc };
  delete next.baseline;
  return next;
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
  const project = {
    ...doc.project,
    ...head,
    ...(head.name !== undefined ? { name: head.name.trim() } : {}),
    ...(start ? { anchor: { ...doc.project.anchor, start } } : {}),
  };
  // 빈 문자열로 지우는 경우는 필드를 아예 없앤다 — 활동의 담당자와 같은 규칙
  for (const key of ["code", "owner"] as const) {
    if (head[key] !== undefined) {
      const v = head[key]?.trim();
      if (v) project[key] = v;
      else delete project[key];
    }
  }
  return { ...doc, project };
}

/**
 * 이 프로젝트가 어느 템플릿의 몇 판에서 왔는지 적는다. 프로젝트를 템플릿으로 저장하면 그 순간
 * 프로젝트는 그 판의 인스턴스다 — 뒤에 표준이 개정됐을 때 "어디서부터 달라졌나"의 기준점.
 */
export function setTemplateRef(doc: CairnDoc, ref: { id: string; version: number }): CairnDoc {
  if (!ref.id.trim()) throw new DecisionError("템플릿 id 가 비어 있다");
  if (!Number.isInteger(ref.version) || ref.version < 1) {
    throw new DecisionError(`템플릿 판은 1 이상 정수여야 한다: ${ref.version}`);
  }
  return { ...doc, project: { ...doc.project, templateRef: { id: ref.id.trim(), version: ref.version } } };
}

// ── 캘린더 ──────────────────────────────────────────────────────────────────

export interface CalendarPatch {
  /** 7자. 월=0 … 일=6. `'1'` 이 근무일. */
  weekMask?: string;
  /** 통째로 바꾼다. 더하고 빼는 것은 `addHolidays`·`removeHoliday`. */
  holidays?: PlainDate[];
}

/**
 * 프로젝트 캘린더를 고친다. **새 객체를 만든다** — `calendar.ts` 가 휴일 조회를 `WeakMap` 으로
 * 메모하므로 제자리에서 고치면 캐시가 어긋난다. `KR_FIVE_DAY` 상수를 여러 문서가 같이 가리키고
 * 있기도 하다.
 *
 * 휴일은 중복을 없애고 날짜순으로 둔다 — 저장 파일에서 사람이 읽는 목록이다.
 */
export function updateCalendar(doc: CairnDoc, patch: CalendarPatch): CairnDoc {
  const id = doc.project.calendarId;
  const current = doc.calendars.find((c) => c.id === id);
  if (!current) throw new DecisionError(`프로젝트 캘린더를 찾을 수 없다: ${id}`);

  if (patch.weekMask !== undefined) {
    if (!/^[01]{7}$/.test(patch.weekMask)) {
      throw new DecisionError(`주간 패턴은 0/1 7자여야 한다: ${patch.weekMask}`);
    }
    if (!patch.weekMask.includes("1")) throw new DecisionError("근무일이 하루도 없는 주간 패턴이다");
  }
  let holidays = current.holidays;
  if (patch.holidays !== undefined) {
    for (const h of patch.holidays) {
      if (!isPlainDate(h)) throw new DecisionError(`휴일이 날짜가 아니다: ${h}`);
    }
    holidays = [...new Set(patch.holidays)].sort();
  }

  const next: WorkCalendar = {
    id,
    weekMask: patch.weekMask ?? current.weekMask,
    holidays,
  };
  return { ...doc, calendars: doc.calendars.map((c) => (c.id === id ? next : c)) };
}

/** 휴일을 더한다. 이미 있는 날은 조용히 넘긴다 — 공휴일 표를 두 번 넣어도 두 배가 되지 않는다. */
export function addHolidays(doc: CairnDoc, dates: readonly PlainDate[]): CairnDoc {
  const current = doc.calendars.find((c) => c.id === doc.project.calendarId);
  if (!current) throw new DecisionError(`프로젝트 캘린더를 찾을 수 없다: ${doc.project.calendarId}`);
  return updateCalendar(doc, { holidays: [...current.holidays, ...dates] });
}

export function removeHoliday(doc: CairnDoc, date: PlainDate): CairnDoc {
  const current = doc.calendars.find((c) => c.id === doc.project.calendarId);
  if (!current) throw new DecisionError(`프로젝트 캘린더를 찾을 수 없다: ${doc.project.calendarId}`);
  if (!current.holidays.includes(date)) throw new DecisionError(`휴일 목록에 없는 날이다: ${date}`);
  return updateCalendar(doc, { holidays: current.holidays.filter((h) => h !== date) });
}

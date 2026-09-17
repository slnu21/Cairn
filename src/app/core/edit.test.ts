import { describe, expect, it } from "vitest";
import { coverage } from "./coverage";
import { DecisionError } from "./decisions";
import { validate } from "./doc";
import {
  addActivity,
  addDeliverable,
  addFileRef,
  addLink,
  addPhase,
  addTemplateItem,
  movePhase,
  removeActivity,
  removeDeliverable,
  removeFileRef,
  removeLink,
  removePhase,
  removeTemplateItem,
  setActivityKind,
  templateItemRemoval,
  updateActivity,
  updateDeliverable,
  updateFileRef,
  updateLink,
  updatePhase,
  updateProject,
  updateTemplateItem,
} from "./edit";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { blankProject } from "./template";

const doc = EQUIPMENT_INTRO_DOC;
const blank = blankProject({ name: "빈 프로젝트", start: "2026-09-07" });

describe("활동 추가", () => {
  it("추가하면 일정에 들어간다", () => {
    const { doc: next, id } = addActivity(blank, { phaseId: "P1", name: "현장 답사" });
    expect(next.activities).toHaveLength(1);
    expect(schedule(next).byId[id]).toBeDefined();
    expect(() => validate(next)).not.toThrow();
  });

  it("직접 추가한 활동은 만든 순간 채택이다 — 템플릿 밖이라 결정할 것이 없다", () => {
    const { doc: next, id } = addActivity(blank, { phaseId: "P1", name: "현장 답사" });
    const created = next.activities.find((a) => a.id === id)!;
    expect(created.adoption).toBe("adopted");
    expect(created.templateItemId).toBeUndefined();
  });

  it("id 가 겹치지 않는다", () => {
    let current = blank;
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = addActivity(current, { phaseId: "P1", name: `일 ${i}` });
      current = r.doc;
      ids.push(r.id);
    }
    expect(new Set(ids).size).toBe(5);
  });

  it("이름이 비었거나 단계가 없으면 거절한다", () => {
    expect(() => addActivity(blank, { phaseId: "P1", name: "  " })).toThrow(/이름/);
    expect(() => addActivity(blank, { phaseId: "없음", name: "x" })).toThrow(/단계/);
  });

  it("`after` 를 주면 그 활동의 후행(FS)으로 붙는다 — 만든 순간 앞 활동 뒤에 선다", () => {
    const first = addActivity(blank, { phaseId: "P1", name: "앞 일", duration: 5 });
    const second = addActivity(first.doc, { phaseId: "P1", name: "뒷 일", after: first.id });
    const link = second.doc.links.find((l) => l.from === first.id && l.to === second.id);
    expect(link).toMatchObject({ type: "FS", lag: 0 });
    const s = schedule(second.doc);
    expect(s.byId[second.id].es > s.byId[first.id].ef).toBe(true);
    expect(() => validate(second.doc)).not.toThrow();
  });

  it("`after` 가 없는 활동이면 거절한다 — 조용히 홀로 두지 않는다", () => {
    expect(() => addActivity(blank, { phaseId: "P1", name: "x", after: "없음" })).toThrow(/활동을 찾을 수 없다/);
  });

  it("원본을 건드리지 않는다", () => {
    addActivity(blank, { phaseId: "P1", name: "현장 답사" });
    expect(blank.activities).toHaveLength(0);
  });
});

describe("활동 수정", () => {
  it("이름·기간·기준을 바꾼다", () => {
    const next = updateActivity(doc, "C1", { name: "장비 제작(변경)", duration: 60 });
    const a = next.activities.find((x) => x.id === "C1")!;
    expect(a.name).toBe("장비 제작(변경)");
    expect(a.duration).toBe(60);
    expect(schedule(next).byId.C1.ef).not.toBe(schedule(doc).byId.C1.ef);
  });

  it("기간을 근무일에서 달력일로 바꾸면 종료가 앞당겨진다", () => {
    const before = schedule(doc).byId.C3.ef;
    const after = schedule(updateActivity(doc, "C3", { basis: "calendardays" })).byId.C3.ef;
    expect(after < before).toBe(true);
  });

  it("빈 이름·음수 기간·잘못된 날짜를 거절한다", () => {
    expect(() => updateActivity(doc, "C1", { name: " " })).toThrow(/이름/);
    expect(() => updateActivity(doc, "C1", { duration: -1 })).toThrow(/기간/);
    expect(() => updateActivity(doc, "C1", { duration: 1.5 })).toThrow(/기간/);
    expect(() => updateActivity(doc, "C1", { deadline: "어제" })).toThrow(/완료 기한/);
  });

  it("담당을 빈 값으로 주면 필드를 지운다 — 저장 파일이 지저분해지지 않게", () => {
    const next = updateActivity(doc, "A1", { owner: "  " });
    expect(next.activities.find((a) => a.id === "A1")).not.toHaveProperty("owner");
  });

  it("단계를 옮길 수 있다", () => {
    const next = updateActivity(doc, "A1", { phaseId: "P2" });
    expect(next.activities.find((a) => a.id === "A1")?.phaseId).toBe("P2");
    expect(() => validate(next)).not.toThrow();
  });

  it("없는 단계로는 못 옮긴다", () => {
    expect(() => updateActivity(doc, "A1", { phaseId: "없음" })).toThrow(/단계/);
  });
});

describe("활동 삭제", () => {
  it("걸려 있던 연결과 게이트도 함께 사라진다", () => {
    const next = removeActivity(doc, "B4"); // 게이트가 걸린 활동
    expect(next.activities.some((a) => a.id === "B4")).toBe(false);
    expect(next.links.some((l) => l.from === "B4" || l.to === "B4")).toBe(false);
    expect(next.gates.some((g) => g.activityId === "B4")).toBe(false);
    expect(() => validate(next)).not.toThrow();
  });

  it("없는 활동이면 던진다", () => {
    expect(() => removeActivity(doc, "없음")).toThrow(DecisionError);
  });
});

describe("연결", () => {
  it("이으면 일정이 따라 움직인다", () => {
    const { doc: withTwo, id: first } = addActivity(blank, { phaseId: "P1", name: "첫째" });
    const { doc: both, id: second } = addActivity(withTwo, { phaseId: "P1", name: "둘째" });
    const linked = addLink(both, { from: first, to: second });
    const s = schedule(linked);
    expect(s.byId[second].es > s.byId[first].ef).toBe(true);
  });

  it("순환을 만드는 연결은 거절한다 — 만들고 나서 알리는 것보다 낫다", () => {
    // A5 → B1 이 이미 있다. 반대로 이으면 순환이다
    expect(() => addLink(doc, { from: "B1", to: "A5" })).toThrow(/순환/);
    // 활동 이름으로 알려 준다
    expect(() => addLink(doc, { from: "B1", to: "A5" })).toThrow(/사양서 작성|업체 롱리스트/);
  });

  it("자기 자신·중복·없는 활동을 거절한다", () => {
    expect(() => addLink(doc, { from: "A1", to: "A1" })).toThrow(/자기 자신/);
    expect(() => addLink(doc, { from: "A1", to: "A2" })).toThrow(/이미/);
    expect(() => addLink(doc, { from: "없음", to: "A2" })).toThrow(/활동/);
  });

  it("유형과 간격을 바꾼다", () => {
    const link = doc.links.find((l) => l.from === "A1" && l.to === "A2")!;
    const next = updateLink(doc, link.id, { type: "SS", lag: 3 });
    const changed = next.links.find((l) => l.id === link.id)!;
    expect(changed.type).toBe("SS");
    expect(changed.lag).toBe(3);
    expect(schedule(next).byId.A2.es).not.toBe(schedule(doc).byId.A2.es);
  });

  it("지우면 후행이 앞당겨진다", () => {
    const link = doc.links.find((l) => l.from === "A1" && l.to === "A2")!;
    const next = removeLink(doc, link.id);
    expect(schedule(next).byId.A2.es < schedule(doc).byId.A2.es).toBe(true);
  });

  it("소수 간격은 거절한다", () => {
    const link = doc.links[0];
    expect(() => updateLink(doc, link.id, { lag: 1.5 })).toThrow(/정수/);
  });
});

describe("단계", () => {
  it("추가하면 색이 팔레트에서 나온다", () => {
    const { doc: next, id } = addPhase(blank, "새 단계");
    const phase = next.phases.find((p) => p.id === id)!;
    expect(phase.name).toBe("새 단계");
    expect(phase.color).toMatch(/^#[0-9A-F]{6}$/i);
    expect(next.phases).toHaveLength(2);
  });

  it("이름을 바꾼다", () => {
    const next = updatePhase(doc, "P1", { name: "기획" });
    expect(next.phases.find((p) => p.id === "P1")?.name).toBe("기획");
    expect(() => updatePhase(doc, "P1", { name: " " })).toThrow(/이름/);
  });

  it("순서를 이웃과 맞바꾼다", () => {
    const next = movePhase(doc, "P2", "up");
    const order = [...next.phases].sort((a, b) => a.order - b.order).map((p) => p.id);
    expect(order.slice(0, 2)).toEqual(["P2", "P1"]);
  });

  it("맨 끝에서 더 옮기려 하면 그대로 둔다", () => {
    expect(movePhase(doc, "P1", "up")).toBe(doc);
    expect(movePhase(doc, "P5", "down")).toBe(doc);
  });

  it("활동이 남아 있으면 지우지 않는다 — 조용히 잃지 않게", () => {
    expect(() => removePhase(doc, "P1")).toThrow(/활동이 \d+건/);
  });

  it("비어 있으면 지운다", () => {
    const { doc: added, id } = addPhase(blank);
    expect(removePhase(added, id).phases).toHaveLength(1);
  });

  it("마지막 단계는 지울 수 없다", () => {
    expect(() => removePhase(blank, "P1")).toThrow(/마지막/);
  });
});

describe("프로젝트 머리", () => {
  it("이름과 시작일을 바꾼다", () => {
    const next = updateProject(doc, { name: "  B라인 검사기 도입  ", start: "2026-08-03" });
    expect(next.project.name).toBe("B라인 검사기 도입");
    expect(schedule(next).projectStart).toBe("2026-08-03");
  });

  it("빈 이름·잘못된 날짜를 거절한다", () => {
    expect(() => updateProject(doc, { name: " " })).toThrow(/이름/);
    expect(() => updateProject(doc, { start: "2026-13-01" })).toThrow(/시작일/);
  });

  it("캘린더와 템플릿은 건드리지 않는다", () => {
    const next = updateProject(doc, { name: "다른 이름" });
    expect(next.project.calendarId).toBe(doc.project.calendarId);
    expect(next.template).toBe(doc.template);
  });

  it("코드·담당자는 다듬어 넣고, 빈 값이면 필드를 지운다 — 저장 파일에 빈 문자열을 남기지 않는다", () => {
    const withCode = updateProject(doc, { code: "  EQ-2026-099 ", owner: " 김PM " });
    expect(withCode.project.code).toBe("EQ-2026-099");
    expect(withCode.project.owner).toBe("김PM");
    const cleared = updateProject(withCode, { code: "", owner: "   " });
    expect("code" in cleared.project).toBe(false);
    expect("owner" in cleared.project).toBe(false);
    expect(() => validate(cleared)).not.toThrow();
  });
});

describe("편집한 문서는 언제나 검증을 통과한다", () => {
  it("여러 편집을 이어서 해도 성하다", () => {
    let current = blank;
    current = addPhase(current, "설계").doc;
    const a = addActivity(current, { phaseId: "P1", name: "요구 정리", duration: 10 });
    current = a.doc;
    const b = addActivity(current, { phaseId: "P2", name: "기본 설계", duration: 15 });
    current = b.doc;
    current = addLink(current, { from: a.id, to: b.id, lag: 2 });
    current = updateActivity(current, b.id, { owner: "설계팀" });
    current = updateProject(current, { name: "새 라인 구축" });

    expect(() => validate(current)).not.toThrow();
    const s = schedule(current);
    expect(s.cycles).toEqual([]);
    expect(s.order).toHaveLength(2);
    expect(s.byId[b.id].es > s.byId[a.id].ef).toBe(true);
  });
});

describe("활동 종류", () => {
  it("게이트로 바꾸면 통과 조건 레코드가 함께 생긴다", () => {
    const { doc: base, id } = addActivity(blank, { phaseId: "P1", name: "설계 검토" });
    const next = setActivityKind(base, id, "gate");
    expect(next.gates.find((g) => g.activityId === id)?.criteria).toEqual([]);
    expect(() => validate(next)).not.toThrow();
  });

  it("게이트에서 벗어나면 조건 레코드가 함께 사라진다 — 조건만 남는 상태를 만들지 않는다", () => {
    const next = setActivityKind(doc, "B4", "task");
    expect(next.gates.some((g) => g.activityId === "B4")).toBe(false);
    expect(next.activities.find((a) => a.id === "B4")!.kind).toBe("task");
    expect(() => validate(next)).not.toThrow();
  });

  it("마일스톤으로 바꾸면 기간이 0이 된다", () => {
    const next = setActivityKind(doc, "A1", "milestone");
    expect(next.activities.find((a) => a.id === "A1")!.duration).toBe(0);
    expect(() => validate(next)).not.toThrow();
  });

  it("게이트 활동을 마일스톤으로 바꾸면 조건도 사라지고 기간도 0이 된다", () => {
    const next = setActivityKind(doc, "C4", "milestone");
    expect(next.gates.some((g) => g.activityId === "C4")).toBe(false);
    expect(next.activities.find((a) => a.id === "C4")!.duration).toBe(0);
    expect(() => validate(next)).not.toThrow();
  });

  it("같은 종류면 문서를 그대로 돌려준다", () => {
    expect(setActivityKind(doc, "A1", "task")).toBe(doc);
  });

  it("없는 활동은 거절한다", () => {
    expect(() => setActivityKind(doc, "없음", "gate")).toThrow(DecisionError);
  });

  it("원본을 건드리지 않는다", () => {
    setActivityKind(doc, "B4", "task");
    expect(doc.gates.some((g) => g.activityId === "B4")).toBe(true);
  });
});

describe("마일스톤의 기간", () => {
  const withMilestone = setActivityKind(doc, "A1", "milestone");

  it("조용히 0으로 되돌리지 않고 거절한다 — 입력한 값이 어디로 갔는지 알 수 없게 된다", () => {
    expect(() => updateActivity(withMilestone, "A1", { duration: 5 })).toThrow(/마일스톤/);
  });

  it("0은 받는다", () => {
    expect(() => updateActivity(withMilestone, "A1", { duration: 0 })).not.toThrow();
  });
});

describe("착수 제약", () => {
  it("건다", () => {
    const next = updateActivity(doc, "A1", { constraint: { type: "SNET", date: "2026-08-03" } });
    expect(next.activities.find((a) => a.id === "A1")!.constraint).toEqual({
      type: "SNET",
      date: "2026-08-03",
    });
  });

  it("null 을 주면 지운다 — undefined 는 '안 건드림'이라 지우는 뜻을 담을 수 없다", () => {
    const next = updateActivity(doc, "X2", { constraint: null });
    expect(next.activities.find((a) => a.id === "X2")!).not.toHaveProperty("constraint");
    expect(() => validate(next)).not.toThrow();
  });

  it("날짜가 아니면 거절한다", () => {
    expect(() =>
      updateActivity(doc, "A1", { constraint: { type: "SNET", date: "2026-8-3" } }),
    ).toThrow(/제약 날짜/);
  });
});

describe("산출물 체크리스트", () => {
  it("추가하고 완료로 표시하고 지운다", () => {
    let d = addDeliverable(doc, "A1", "범위 정의서");
    d = addDeliverable(d, "A1", "회의록");
    expect(d.activities.find((a) => a.id === "A1")!.deliverables).toHaveLength(2);

    d = updateDeliverable(d, "A1", "회의록", { done: true });
    expect(d.activities.find((a) => a.id === "A1")!.deliverables![1].done).toBe(true);

    d = removeDeliverable(d, "A1", "회의록");
    expect(d.activities.find((a) => a.id === "A1")!.deliverables).toHaveLength(1);
    expect(() => validate(d)).not.toThrow();
  });

  it("이름이 곧 식별자라 중복을 막는다", () => {
    const d = addDeliverable(doc, "A1", "범위 정의서");
    expect(() => addDeliverable(d, "A1", " 범위 정의서 ")).toThrow(/이미 있다/);
  });

  it("이름을 바꿀 때도 중복을 막는다", () => {
    let d = addDeliverable(doc, "A1", "범위 정의서");
    d = addDeliverable(d, "A1", "회의록");
    expect(() => updateDeliverable(d, "A1", "회의록", { name: "범위 정의서" })).toThrow(/이미 있다/);
  });

  it("빈 이름을 거절한다", () => {
    expect(() => addDeliverable(doc, "A1", "   ")).toThrow(/비어/);
    const d = addDeliverable(doc, "A1", "범위 정의서");
    expect(() => updateDeliverable(d, "A1", "범위 정의서", { name: " " })).toThrow(/비울 수 없다/);
  });

  it("마지막 하나를 지우면 필드째 없앤다 — 저장 파일에 빈 배열을 남기지 않는다", () => {
    const d = removeDeliverable(addDeliverable(doc, "A1", "범위 정의서"), "A1", "범위 정의서");
    expect(d.activities.find((a) => a.id === "A1")!).not.toHaveProperty("deliverables");
  });

  it("없는 산출물·없는 활동을 거절한다", () => {
    expect(() => removeDeliverable(doc, "A1", "없는것")).toThrow(/찾을 수 없다/);
    expect(() => addDeliverable(doc, "없음", "x")).toThrow(/활동을 찾을 수 없다/);
  });
});

describe("파일 링크", () => {
  const path = "C:\\작업\\견적\\A사 견적서.pdf";

  it("건다 — 경로만 담고 내용은 담지 않는다", () => {
    const d = addFileRef(doc, "B2", path);
    expect(d.activities.find((a) => a.id === "B2")!.files).toEqual([{ path }]);
    expect(() => validate(d)).not.toThrow();
  });

  it("라벨을 함께 준다", () => {
    const d = addFileRef(doc, "B2", path, " A사 견적 ");
    expect(d.activities.find((a) => a.id === "B2")!.files![0].label).toBe("A사 견적");
  });

  it("상대 경로를 거절한다 — 문서를 옮기면 가리키는 곳이 달라진다", () => {
    expect(() => addFileRef(doc, "B2", "견적서.pdf")).toThrow(/전체 경로/);
    expect(() => addFileRef(doc, "B2", "  ")).toThrow(/비어/);
  });

  it("같은 파일을 두 번 걸지 않는다 — 경로가 곧 식별자다", () => {
    const d = addFileRef(doc, "B2", path);
    expect(() => addFileRef(d, "B2", path)).toThrow(/이미 걸려 있는/);
  });

  it("라벨을 비우면 필드에서 없앤다", () => {
    let d = addFileRef(doc, "B2", path, "A사 견적");
    d = updateFileRef(d, "B2", path, { label: "  " });
    expect(d.activities.find((a) => a.id === "B2")!.files![0]).not.toHaveProperty("label");
  });

  it("끊으면 목록에서 사라지고 마지막이면 필드째 없앤다", () => {
    const d = removeFileRef(addFileRef(doc, "B2", path), "B2", path);
    expect(d.activities.find((a) => a.id === "B2")!).not.toHaveProperty("files");
  });

  it("걸려 있지 않은 파일을 거절한다", () => {
    expect(() => removeFileRef(doc, "B2", path)).toThrow(/걸려 있지 않은/);
    expect(() => updateFileRef(doc, "B2", path, { label: "x" })).toThrow(/걸려 있지 않은/);
  });

  it("원본을 건드리지 않는다", () => {
    addFileRef(doc, "B2", path);
    expect(doc.activities.find((a) => a.id === "B2")!.files).toBeUndefined();
  });
});

// ── 템플릿 항목 ──────────────────────────────────────────────────────────────
//
// 커버리지 판정의 기준 자체를 고치는 자리라, 여기서 어긋나면 "빠진 것을 도구가 안다"는
// 이 앱의 주장이 통째로 흔들린다.

describe("템플릿 항목 추가", () => {
  it("더해도 활동은 만들지 않는다 — 새 항목은 미결정으로 남는다", () => {
    const { doc: next, id } = addTemplateItem(doc, { phaseId: "P1", name: "보전 교육 계획" });
    expect(next.template).toHaveLength(doc.template.length + 1);
    expect(next.activities).toHaveLength(doc.activities.length);

    const row = coverage(next).rows.find((r) => r.templateItemId === id)!;
    expect(row.state).toBe("undecided");
    expect(row.instantiated).toBe(false);
    expect(() => validate(next)).not.toThrow();
  });

  it("구분을 주지 않으면 권장이다", () => {
    const { doc: next, id } = addTemplateItem(doc, { phaseId: "P1", name: "보전 교육 계획" });
    expect(next.template.find((t) => t.id === id)!.requirement).toBe("recommended");
  });

  it("id 가 겹치지 않는다", () => {
    let current = doc;
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = addTemplateItem(current, { phaseId: "P1", name: `항목 ${i}` });
      current = r.doc;
      ids.push(r.id);
    }
    expect(new Set(ids).size).toBe(5);
    expect(() => validate(current)).not.toThrow();
  });

  it("이름이 비었거나 단계가 없으면 거절한다", () => {
    expect(() => addTemplateItem(doc, { phaseId: "P1", name: "  " })).toThrow(DecisionError);
    expect(() => addTemplateItem(doc, { phaseId: "없음", name: "x" })).toThrow(/단계/);
  });

  it("같은 단계에 같은 이름은 거절한다 — 점검 표에서 둘을 구별할 수 없다", () => {
    expect(() => addTemplateItem(doc, { phaseId: "P1", name: "사양서 작성" })).toThrow(/이미 있다/);
  });

  it("단계가 다르면 같은 이름을 허용한다", () => {
    const { doc: next } = addTemplateItem(doc, { phaseId: "P2", name: "사양서 작성" });
    expect(next.template.filter((t) => t.name === "사양서 작성")).toHaveLength(2);
    expect(() => validate(next)).not.toThrow();
  });
});

describe("템플릿 항목 수정", () => {
  it("이름을 바꾸면 항목에서 나온 활동도 따라간다", () => {
    const next = updateTemplateItem(doc, "spec", { name: "사양서 확정" });
    expect(next.template.find((t) => t.id === "spec")!.name).toBe("사양서 확정");
    expect(next.activities.find((a) => a.id === "A5")!.name).toBe("사양서 확정");
  });

  it("활동 이름을 따로 고쳐 뒀으면 건드리지 않는다", () => {
    const renamed = updateActivity(doc, "A5", { name: "사양서 작성 v2" });
    const next = updateTemplateItem(renamed, "spec", { name: "사양서 확정" });
    expect(next.activities.find((a) => a.id === "A5")!.name).toBe("사양서 작성 v2");
  });

  it("단계를 옮기면 활동도 함께 옮긴다 — 점검과 흐름이 갈라지지 않게", () => {
    const next = updateTemplateItem(doc, "spec", { phaseId: "P2" });
    expect(next.template.find((t) => t.id === "spec")!.phaseId).toBe("P2");
    expect(next.activities.find((a) => a.id === "A5")!.phaseId).toBe("P2");
    expect(() => validate(next)).not.toThrow();
  });

  it("구분을 바꿔도 이미 내린 결정은 그대로다", () => {
    const before = doc.activities.find((a) => a.id === "N1")!;
    const next = updateTemplateItem(doc, "feasibility", { requirement: "required" });
    const after = next.activities.find((a) => a.id === "N1")!;
    expect(next.template.find((t) => t.id === "feasibility")!.requirement).toBe("required");
    expect(after.adoption).toBe("na");
    expect(after.naReason).toBe(before.naReason);
  });

  it("빈 이름·없는 단계·없는 항목은 거절한다", () => {
    expect(() => updateTemplateItem(doc, "spec", { name: " " })).toThrow(/비울 수 없다/);
    expect(() => updateTemplateItem(doc, "spec", { phaseId: "없음" })).toThrow(/단계/);
    expect(() => updateTemplateItem(doc, "없음", { name: "x" })).toThrow(/표준 항목/);
  });

  it("옮겨 간 단계에 같은 이름이 있으면 거절한다", () => {
    const { doc: crowded } = addTemplateItem(doc, { phaseId: "P2", name: "사양서 작성" });
    expect(() => updateTemplateItem(crowded, "spec", { phaseId: "P2" })).toThrow(/이미 있다/);
  });

  it("원본을 건드리지 않는다", () => {
    const before = doc.activities.find((a) => a.id === "A5")!.name;
    updateTemplateItem(doc, "spec", { name: "사양서 확정" });
    expect(doc.activities.find((a) => a.id === "A5")!.name).toBe(before);
  });
});

describe("템플릿 항목 삭제", () => {
  it("활동이 없는 항목은 그냥 사라진다", () => {
    const { doc: added, id } = addTemplateItem(doc, { phaseId: "P1", name: "보전 교육 계획" });
    expect(templateItemRemoval(added, id)).toEqual({ removesActivity: false });

    const next = removeTemplateItem(added, id);
    expect(next.template).toHaveLength(doc.template.length);
    expect(next.activities).toHaveLength(doc.activities.length);
  });

  it("채택된 활동은 프로젝트 고유 활동으로 남는다 — 연결도 게이트도 그대로", () => {
    const links = doc.links.filter((l) => l.from === "A5" || l.to === "A5").length;
    expect(links).toBeGreaterThan(0);

    expect(templateItemRemoval(doc, "spec")).toEqual({ activityId: "A5", removesActivity: false });
    const next = removeTemplateItem(doc, "spec");

    const kept = next.activities.find((a) => a.id === "A5")!;
    expect(kept.templateItemId).toBeUndefined();
    expect(kept.adoption).toBe("adopted");
    expect(next.gates.some((g) => g.activityId === "A5")).toBe(true);
    expect(next.links.filter((l) => l.from === "A5" || l.to === "A5")).toHaveLength(links);
    expect(coverage(next).extraActivityIds).toContain("A5");
    expect(() => validate(next)).not.toThrow();
  });

  it("미결정이던 활동은 남으면서 채택이 된다 — 결정할 기준이 이제 없다", () => {
    expect(doc.activities.find((a) => a.id === "X2")!.adoption).toBe("undecided");
    const next = removeTemplateItem(doc, "spares");
    const kept = next.activities.find((a) => a.id === "X2")!;
    expect(kept.adoption).toBe("adopted");
    expect(kept.templateItemId).toBeUndefined();
    expect(coverage(next).undecided).toBe(coverage(doc).undecided - 1);
    expect(() => validate(next)).not.toThrow();
  });

  it("해당없음으로 접어 둔 활동은 함께 사라진다 — 가리킬 항목이 없어졌다", () => {
    expect(templateItemRemoval(doc, "feasibility")).toEqual({
      activityId: "N1",
      removesActivity: true,
    });

    const next = removeTemplateItem(doc, "feasibility");
    expect(next.activities.some((a) => a.id === "N1")).toBe(false);
    expect(next.links.some((l) => l.from === "N1" || l.to === "N1")).toBe(false);
    expect(next.template.some((t) => t.id === "feasibility")).toBe(false);
    expect(() => validate(next)).not.toThrow();
  });

  it("없는 항목은 거절한다", () => {
    expect(() => removeTemplateItem(doc, "없음")).toThrow(DecisionError);
  });

  it("원본을 건드리지 않는다", () => {
    const before = doc.template.length;
    removeTemplateItem(doc, "spec");
    expect(doc.template).toHaveLength(before);
    expect(doc.activities.find((a) => a.id === "A5")!.templateItemId).toBe("spec");
  });
});

describe("템플릿 참조", () => {
  it("템플릿으로 저장하면 프로젝트는 그 판의 인스턴스가 된다", async () => {
    const { setTemplateRef } = await import("./edit");
    const next = setTemplateRef(doc, { id: " custom-x ", version: 3 });
    expect(next.project.templateRef).toEqual({ id: "custom-x", version: 3 });
    expect(doc.project.templateRef).toEqual({ id: "equipment-intro", version: 2 });
    expect(() => setTemplateRef(doc, { id: " ", version: 1 })).toThrow(/비어/);
    expect(() => setTemplateRef(doc, { id: "x", version: 0 })).toThrow(/1 이상/);
    expect(() => validate(next)).not.toThrow();
  });
});

describe("캘린더", () => {
  it("휴일을 더하면 근무일 일정이 밀리고, 캘린더는 새 객체다", async () => {
    const { addHolidays, removeHoliday, updateCalendar } = await import("./edit");
    const before = schedule(doc);
    // 견적 요청·접수(B2)는 9/7 착수 15근무일. 그 안의 평일 하나를 휴일로
    const next = addHolidays(doc, ["2026-09-10"]);
    const after = schedule(next);
    const original = doc.calendars[0].holidays;
    expect(next.calendars[0]).not.toBe(doc.calendars[0]);
    expect(doc.calendars[0].holidays).toBe(original); // 원본은 그대로
    expect(after.byId["B2"].ef > before.byId["B2"].ef).toBe(true);
    expect(() => validate(next)).not.toThrow();

    // 두 번 넣어도 하나, 순서는 날짜순
    const twice = addHolidays(next, ["2026-09-10", "2026-08-03"]);
    expect(twice.calendars[0].holidays).toEqual([...original, "2026-08-03", "2026-09-10"].sort());

    const removed = removeHoliday(twice, "2026-09-10");
    expect(removed.calendars[0].holidays).toEqual([...original, "2026-08-03"].sort());
    expect(() => removeHoliday(removed, "2026-09-10")).toThrow(/없는 날/);

    const sixDay = updateCalendar(doc, { weekMask: "1111110" });
    expect(schedule(sixDay).projectFinish < before.projectFinish).toBe(true);
    expect(() => updateCalendar(doc, { weekMask: "0000000" })).toThrow(/하루도 없는/);
    expect(() => updateCalendar(doc, { weekMask: "11111" })).toThrow(/7자/);
    expect(() => updateCalendar(doc, { holidays: ["어제"] })).toThrow(/날짜가 아니다/);
  });

  it("기준 계획은 자기 캘린더를 들고 있어 휴일을 고쳐도 그때의 계산이 유지된다", async () => {
    const { addHolidays, setBaseline } = await import("./edit");
    const { compareToBaseline } = await import("./baseline");
    const frozen = setBaseline(doc, { savedAt: "2026-09-01" });
    const shifted = addHolidays(frozen, ["2026-09-10"]);
    const diff = compareToBaseline(shifted, shifted.baseline!, schedule(shifted));
    expect(diff.finishShift).toBeGreaterThan(0);
  });
});

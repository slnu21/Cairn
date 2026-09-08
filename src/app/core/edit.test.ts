import { describe, expect, it } from "vitest";
import { DecisionError } from "./decisions";
import { validate } from "./doc";
import {
  addActivity,
  addLink,
  addPhase,
  movePhase,
  removeActivity,
  removeLink,
  removePhase,
  updateActivity,
  updateLink,
  updatePhase,
  updateProject,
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
    expect(() => updateActivity(doc, "C1", { deadline: "어제" })).toThrow(/목표일/);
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

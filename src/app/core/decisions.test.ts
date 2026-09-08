import { describe, expect, it } from "vitest";
import { coverage, type TemplateItem } from "./coverage";
import {
  addGateCriterion,
  allGateStatuses,
  DecisionError,
  gateStatus,
  instantiateTemplateItem,
  nextActivityId,
  removeGateCriterion,
  setAdoption,
  setGateCriterion,
  updateGateCriterion,
} from "./decisions";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_ITEMS } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { validate } from "./doc";

const doc = EQUIPMENT_INTRO_DOC;

describe("setAdoption", () => {
  it("미결정을 채택으로 바꾼다", () => {
    const next = setAdoption(doc, "X1", "adopted");
    expect(next.activities.find((a) => a.id === "X1")?.adoption).toBe("adopted");
  });

  it("사유 없는 해당없음을 막는다 — 이 앱의 요지다", () => {
    expect(() => setAdoption(doc, "X1", "na")).toThrow(DecisionError);
    expect(() => setAdoption(doc, "X1", "na", "   ")).toThrow(/사유/);
  });

  it("사유를 붙이면 해당없음이 된다", () => {
    const next = setAdoption(doc, "X1", "na", "  대상 설비 등급 아님  ");
    const a = next.activities.find((x) => x.id === "X1")!;
    expect(a.adoption).toBe("na");
    expect(a.naReason).toBe("대상 설비 등급 아님"); // 앞뒤 공백은 다듬는다
  });

  it("해당없음을 풀면 사유도 지운다 — 남아 있으면 다음에 오해를 부른다", () => {
    const na = setAdoption(doc, "X1", "na", "대상 아님");
    const back = setAdoption(na, "X1", "adopted");
    expect(back.activities.find((a) => a.id === "X1")?.naReason).toBeUndefined();
  });

  it("원본 문서를 건드리지 않는다", () => {
    const before = doc.activities.find((a) => a.id === "X1")?.adoption;
    setAdoption(doc, "X1", "adopted");
    expect(doc.activities.find((a) => a.id === "X1")?.adoption).toBe(before);
  });

  it("없는 활동이면 던진다", () => {
    expect(() => setAdoption(doc, "없음", "adopted")).toThrow(DecisionError);
  });

  it("바꾼 문서도 검증을 통과한다", () => {
    expect(() => validate(setAdoption(doc, "X1", "na", "대상 아님"))).not.toThrow();
  });
});

describe("instantiateTemplateItem", () => {
  const orphan: TemplateItem = {
    id: "새항목",
    phaseId: "P3",
    name: "포장·운송 계획",
    requirement: "recommended",
  };

  it("템플릿에만 있던 항목을 프로젝트에 만든다", () => {
    const next = instantiateTemplateItem(doc, orphan, { adoption: "adopted" });
    const created = next.activities.find((a) => a.templateItemId === "새항목")!;
    expect(created.name).toBe("포장·운송 계획");
    expect(created.phaseId).toBe("P3");
    expect(created.adoption).toBe("adopted");
    expect(created.status).toBe("todo");
    expect(next.activities).toHaveLength(doc.activities.length + 1);
  });

  it("해당없음도 활동을 만든다 — 사유를 적을 자리가 필요하다", () => {
    const next = instantiateTemplateItem(doc, orphan, {
      adoption: "na",
      naReason: "업체가 포장까지 포함",
    });
    expect(next.activities[next.activities.length - 1].naReason).toBe("업체가 포장까지 포함");
  });

  it("사유 없는 해당없음은 여기서도 막는다", () => {
    expect(() => instantiateTemplateItem(doc, orphan, { adoption: "na" })).toThrow(/사유/);
  });

  it("이미 있는 항목을 두 번 만들지 않는다", () => {
    const existing = EQUIPMENT_INTRO_ITEMS.find((t) => t.id === "spares")!;
    expect(() => instantiateTemplateItem(doc, existing, { adoption: "adopted" })).toThrow(/이미/);
  });

  it("없는 단계를 가리키면 던진다", () => {
    expect(() =>
      instantiateTemplateItem(doc, { ...orphan, phaseId: "없음" }, { adoption: "adopted" }),
    ).toThrow(/단계/);
  });

  it("만든 문서도 검증을 통과하고 일정에 들어간다", () => {
    const next = instantiateTemplateItem(doc, orphan, { adoption: "adopted" });
    expect(() => validate(next)).not.toThrow();
    const created = next.activities.find((a) => a.templateItemId === "새항목")!;
    expect(schedule(next).byId[created.id]).toBeDefined();
  });
});

describe("nextActivityId", () => {
  it("쓰이지 않는 id 를 준다", () => {
    const id = nextActivityId(doc, "T");
    expect(doc.activities.some((a) => a.id === id)).toBe(false);
  });

  it("이미 쓰는 id 를 피한다", () => {
    const withT1 = { ...doc, activities: [...doc.activities, { ...doc.activities[0], id: "T1" }] };
    expect(nextActivityId(withT1, "T")).toBe("T2");
  });
});

describe("게이트", () => {
  it("필수 조건만 센다", () => {
    const status = gateStatus(doc, "B4")!;
    expect(status.total).toBe(4);
    expect(status.met).toBe(1);
    expect(status.unmet).toContain("견적 3개사 이상 접수");
    expect(status.passable).toBe(false);
  });

  it("조건을 다 채우면 통과 가능해진다", () => {
    let next = doc;
    for (const text of gateStatus(doc, "B4")!.unmet) {
      next = setGateCriterion(next, "B4", text, true);
    }
    expect(gateStatus(next, "B4")!.passable).toBe(true);
  });

  it("체크를 풀 수도 있다", () => {
    const next = setGateCriterion(doc, "B4", "예산 확보 확인", false);
    expect(gateStatus(next, "B4")!.met).toBe(0);
  });

  it("원본을 건드리지 않는다", () => {
    setGateCriterion(doc, "B4", "견적 3개사 이상 접수", true);
    expect(gateStatus(doc, "B4")!.met).toBe(1);
  });

  it("없는 게이트·조건이면 던진다", () => {
    expect(() => setGateCriterion(doc, "없음", "x", true)).toThrow(DecisionError);
    expect(() => setGateCriterion(doc, "B4", "없는 조건", true)).toThrow(/조건/);
  });

  it("게이트가 없는 활동은 null", () => {
    expect(gateStatus(doc, "A1")).toBeNull();
  });

  it("전체 게이트 상태를 모은다", () => {
    const all = allGateStatuses(doc);
    expect(all).toHaveLength(4);
    expect(all.filter((s) => s.passable).map((s) => s.activityId)).toEqual(["A5"]);
  });
});

describe("결정이 커버리지와 일정에 그대로 반영된다", () => {
  it("미결정 3건을 모두 정하면 미결정이 0이 된다", () => {
    let next = setAdoption(doc, "X1", "adopted");
    next = setAdoption(next, "X2", "na", "업체 유지보수 계약에 포함");
    next = setAdoption(next, "X3", "adopted");

    const cov = coverage(next);
    expect(cov.undecided).toBe(0);
    expect(cov.adopted).toBe(22);
    expect(cov.na).toBe(5);
  });

  it("해당없음으로 정하면 일정에서 빠진다", () => {
    const before = schedule(doc);
    const after = schedule(setAdoption(doc, "X2", "na", "업체 유지보수 계약에 포함"));
    expect(before.byId.X2).toBeDefined();
    expect(after.byId.X2).toBeUndefined();
  });
});

/** tsconfig 의 target 이 ES2020 이라 Array.prototype.at 을 못 쓴다 — docs/pitfalls.md */
const last = <T>(xs: readonly T[]): T => xs[xs.length - 1];

describe("게이트 조건 편집", () => {
  it("조건을 더한다 — 기본은 필수", () => {
    const next = addGateCriterion(doc, "B4", " 법무 검토 완료 ");
    const gate = next.gates.find((g) => g.activityId === "B4")!;
    expect(last(gate.criteria)).toEqual({ text: "법무 검토 완료", required: true, done: false });
    expect(() => validate(next)).not.toThrow();
  });

  it("선택 조건으로도 더할 수 있다", () => {
    const next = addGateCriterion(doc, "B4", "참고 자료 정리", false);
    expect(last(next.gates.find((g) => g.activityId === "B4")!.criteria).required).toBe(false);
  });

  it("문장이 곧 식별자라 중복을 막는다 — 같은 문장이 둘이면 어느 쪽이 켜졌는지 알 수 없다", () => {
    expect(() => addGateCriterion(doc, "B4", "예산 확보 확인")).toThrow(/이미 있다/);
  });

  it("빈 문장을 거절한다", () => {
    expect(() => addGateCriterion(doc, "B4", "   ")).toThrow(/비어/);
  });

  it("없는 게이트를 거절한다", () => {
    expect(() => addGateCriterion(doc, "A1", "무엇")).toThrow(DecisionError);
  });

  it("문장을 고친다", () => {
    const next = updateGateCriterion(doc, "B4", "예산 확보 확인", { text: "예산 집행 승인" });
    const texts = next.gates.find((g) => g.activityId === "B4")!.criteria.map((c) => c.text);
    expect(texts).toContain("예산 집행 승인");
    expect(texts).not.toContain("예산 확보 확인");
    expect(() => validate(next)).not.toThrow();
  });

  it("고칠 때도 중복을 막는다", () => {
    expect(() =>
      updateGateCriterion(doc, "B4", "예산 확보 확인", { text: "기술 검토 의견서" }),
    ).toThrow(/이미 있다/);
  });

  it("필수/선택을 바꾼다 — 통과 판정이 따라 움직인다", () => {
    const before = gateStatus(doc, "B4")!;
    const next = updateGateCriterion(doc, "B4", "사양서 최종본", { required: false });
    expect(gateStatus(next, "B4")!.total).toBe(before.total - 1);
  });

  it("체크 여부는 건드리지 않는다 — 그건 setGateCriterion 의 일이다", () => {
    const checked = setGateCriterion(doc, "B4", "예산 확보 확인", true);
    const next = updateGateCriterion(checked, "B4", "예산 확보 확인", { text: "예산 집행 승인" });
    expect(next.gates.find((g) => g.activityId === "B4")!.criteria.find((c) => c.text === "예산 집행 승인")!.done).toBe(true);
  });

  it("빈 문장으로 고치지 못한다", () => {
    expect(() => updateGateCriterion(doc, "B4", "예산 확보 확인", { text: " " })).toThrow(/비울 수 없다/);
  });

  it("조건을 지운다", () => {
    const next = removeGateCriterion(doc, "B4", "예산 확보 확인");
    const gate = next.gates.find((g) => g.activityId === "B4")!;
    expect(gate.criteria.map((c) => c.text)).not.toContain("예산 확보 확인");
    expect(() => validate(next)).not.toThrow();
  });

  it("없는 조건을 거절한다", () => {
    expect(() => removeGateCriterion(doc, "B4", "없는 조건")).toThrow(/찾을 수 없다/);
    expect(() => updateGateCriterion(doc, "B4", "없는 조건", { required: false })).toThrow(/찾을 수 없다/);
  });

  it("원본을 건드리지 않는다", () => {
    const before = doc.gates.find((g) => g.activityId === "B4")!.criteria.length;
    addGateCriterion(doc, "B4", "법무 검토 완료");
    removeGateCriterion(doc, "B4", "예산 확보 확인");
    expect(doc.gates.find((g) => g.activityId === "B4")!.criteria).toHaveLength(before);
  });
});

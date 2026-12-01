import { describe, expect, it } from "vitest";
import { coverage } from "./coverage";
import { instantiateTemplateItem, setAdoption } from "./decisions";
import { validate } from "./doc";
import { promoteActivity, removeTemplateItem, updateTemplateItem } from "./edit";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_ITEMS, EQUIPMENT_INTRO_PHASES } from "./fixtures/equipmentIntro";
import { instantiateProject, toProjectTemplate, type ProjectTemplate } from "./template";
import { EQUIPMENT_INTRO_TEMPLATE } from "./templates";
import {
  acceptAdded,
  acceptAll,
  acceptChanged,
  acceptRemoved,
  describeChange,
  diffTemplate,
  isEmptyDiff,
} from "./templateSync";

const doc = EQUIPMENT_INTRO_DOC;
/**
 * 픽스처가 가리키는 판(v2·27항목) 그대로의 표준 — 픽스처에서 만든다. 내장 템플릿은 v4 로 간소화돼
 * 더는 v2 와 같지 않다(2026-12-01). 기본 소요는 시험에 쓰이지 않아 5일로 둔다.
 */
const v2: ProjectTemplate = {
  id: "equipment-intro",
  name: EQUIPMENT_INTRO_TEMPLATE.name,
  version: doc.project.templateRef!.version,
  description: "",
  phases: EQUIPMENT_INTRO_PHASES,
  items: EQUIPMENT_INTRO_ITEMS.map((i) => ({ ...i, duration: 5 })),
  links: [],
};

/** v3: 항목 하나 추가(필수, 조건·산출물 포함) · 하나 삭제 · 하나 변경(권장 → 필수, 요령). */
const v3: ProjectTemplate = {
  ...v2,
  version: 3,
  items: [
    ...v2.items
      .filter((i) => i.id !== "backup")
      .map((i) =>
        i.id === "spares" ? { ...i, requirement: "required" as const, guidance: "발주와 함께 확정한다" } : i,
      ),
    {
      id: "electrical-check",
      phaseId: "P4",
      name: "전기 안전 검사",
      requirement: "required",
      duration: 3,
      condition: "고압 설비일 때",
      deliverables: ["검사 성적서", "접지 측정 기록"],
    },
  ],
};

describe("표준 개정 — 견주기", () => {
  it("같은 판이면 다른 것이 없다", () => {
    const diff = diffTemplate(doc, v2);
    expect(isEmptyDiff(diff)).toBe(true);
    expect(diff.docVersion).toBe(2);
    expect(diff.templateVersion).toBe(2);
  });

  it("추가·삭제·변경을 id 로 가른다", () => {
    const diff = diffTemplate(doc, v3);
    expect(diff.added.map((t) => t.id)).toEqual(["electrical-check"]);
    expect(diff.removed.map((t) => t.id)).toEqual(["backup"]);
    expect(diff.changed.map((c) => c.id)).toEqual(["spares"]);
    expect(diff.changed[0].fields).toEqual(["requirement", "guidance"]);
    expect(diff.missingPhases).toEqual([]);
    expect(describeChange(diff.changed[0], (id) => id)).toBe("요구 수준 권장 → 필수 · 요령 갱신");
  });

  it("문서에서 항목을 지웠으면 템플릿 쪽에서는 추가로 잡힌다 — 되살릴 수 있다", () => {
    const pruned = removeTemplateItem(doc, "backup");
    const diff = diffTemplate(pruned, v2);
    expect(diff.added.map((t) => t.id)).toEqual(["backup"]);
    expect(diff.removed).toEqual([]);
  });
});

describe("간소화(v4) — 옛 판으로 만든 프로젝트가 새 내장 템플릿을 만난다", () => {
  it("빠진 항목은 삭제로, 새로 생긴 항목은 추가로 보이고, 전부 받아들여도 문서가 성하다", () => {
    const diff = diffTemplate(doc, EQUIPMENT_INTRO_TEMPLATE);
    expect(diff.templateVersion).toBe(EQUIPMENT_INTRO_TEMPLATE.version);
    expect(diff.removed.map((t) => t.id)).toContain("backup");
    // v4 의 항목은 전부 v2 에도 있던 id 다 — 새 항목 없이 줄이고(27 → 13) 이름·요령을 고쳤다
    expect(diff.added).toEqual([]);
    expect(diff.removed).toHaveLength(14);
    expect(diff.changed.map((c) => c.id)).toContain("requirements");
    const next = acceptAll(doc, EQUIPMENT_INTRO_TEMPLATE);
    expect(() => validate(next)).not.toThrow();
    expect(isEmptyDiff(diffTemplate(next, EQUIPMENT_INTRO_TEMPLATE))).toBe(true);
    // 지운 기준의 활동은 사라지지 않고 프로젝트 고유 활동으로 남는다 — 해 온 일이 없어지면 안 된다
    expect(next.activities.find((a) => a.name === "백업·복구 절차")?.templateItemId).toBeUndefined();
    expect(next.activities.filter((a) => a.adoption !== "na").length).toBe(doc.activities.filter((a) => a.adoption !== "na").length);
  });
});

describe("표준 개정 — 받아들이기", () => {
  it("추가 항목은 템플릿의 id 로, 활동 없이, 미정으로 들어온다", () => {
    const next = acceptAdded(doc, v3, "electrical-check");
    const item = next.template.find((t) => t.id === "electrical-check")!;
    expect(item).toMatchObject({ name: "전기 안전 검사", requirement: "required", condition: "고압 설비일 때" });
    expect(item.deliverables).toEqual(["검사 성적서", "접지 측정 기록"]);
    expect(next.activities.some((a) => a.templateItemId === "electrical-check")).toBe(false);
    const row = coverage(next).rows.find((r) => r.templateItemId === "electrical-check")!;
    expect(row.state).toBe("undecided");
    expect(row.instantiated).toBe(false);
    expect(() => validate(next)).not.toThrow();
    // 두 번 받아들여도 하나
    expect(acceptAdded(next, v3, "electrical-check")).toBe(next);
  });

  it("추가 항목의 단계가 문서에 없으면 같은 id 로 단계를 만든다", () => {
    const withNewPhase: ProjectTemplate = {
      ...v3,
      phases: [...v3.phases, { id: "P6", name: "사후 관리", order: 6, color: "#2B5FA8" }],
      items: [
        ...v3.items,
        { id: "warranty", phaseId: "P6", name: "보증 기간 관리", requirement: "recommended", duration: 5 },
      ],
    };
    const diff = diffTemplate(doc, withNewPhase);
    expect(diff.missingPhases.map((p) => p.id)).toEqual(["P6"]);
    const next = acceptAdded(doc, withNewPhase, "warranty");
    expect(next.phases.find((p) => p.id === "P6")?.name).toBe("사후 관리");
    expect(next.template.find((t) => t.id === "warranty")?.phaseId).toBe("P6");
    expect(() => validate(next)).not.toThrow();
  });

  it("변경은 값을 맞추되 결정은 건드리지 않는다", () => {
    // spares 는 예시 문서에서 미정. 필수로 바뀌어도 미정은 미정이다 — 자동으로 적용하면 결정 기록이 거짓이 된다
    const next = acceptChanged(doc, v3, "spares");
    const item = next.template.find((t) => t.id === "spares")!;
    expect(item.requirement).toBe("required");
    expect(item.guidance).toBe("발주와 함께 확정한다");
    expect(next.activities.find((a) => a.templateItemId === "spares")?.adoption).toBe("undecided");
  });

  it("삭제는 기준에서 빼고 활동은 프로젝트 고유로 남긴다", () => {
    const next = acceptRemoved(doc, "backup");
    expect(next.template.some((t) => t.id === "backup")).toBe(false);
    const activity = next.activities.find((a) => a.name === "백업·복구 절차")!;
    expect(activity.templateItemId).toBeUndefined();
  });

  it("전부 받아들이면 판이 맞고 다시 견주면 다른 것이 없다", () => {
    const next = acceptAll(doc, v3);
    expect(next.project.templateRef).toEqual({ id: "equipment-intro", version: 3 });
    expect(isEmptyDiff(diffTemplate(next, v3))).toBe(true);
    expect(() => validate(next)).not.toThrow();
  });

  it("왕복: 새 판으로 만든 프로젝트를 템플릿으로 뽑으면 그 판과 같다 — 산출물·조건·요령이 살아남는다", () => {
    const fresh = instantiateProject(v3, { name: "x", start: "2026-10-05" });
    const back = toProjectTemplate(fresh, { id: v3.id, name: v3.name, version: 3, description: v3.description });
    expect(isEmptyDiff(diffTemplate(fresh, back))).toBe(true);
    const spec = back.items.find((i) => i.id === "electrical-check")!;
    expect(spec.deliverables).toEqual(["검사 성적서", "접지 측정 기록"]);
    expect(spec.condition).toBe("고압 설비일 때");
    // 활동에는 산출물이 체크리스트로 깔렸다
    const activity = fresh.activities.find((a) => a.templateItemId === "electrical-check")!;
    expect(activity.deliverables?.map((d) => d.name)).toEqual(["검사 성적서", "접지 측정 기록"]);
  });
});

describe("활동을 표준 항목으로 올리기", () => {
  it("프로젝트 고유 활동이 표준 항목이 되고 활동과 이어진다", () => {
    // 프로젝트 고유 활동 하나: backup 의 표준 항목을 뺀 뒤 그 활동을 다시 올린다
    const pruned = removeTemplateItem(doc, "backup");
    const activity = pruned.activities.find((a) => a.name === "백업·복구 절차")!;
    const { doc: next, templateItemId } = promoteActivity(pruned, activity.id, { requirement: "required" });
    const item = next.template.find((t) => t.id === templateItemId)!;
    expect(item).toMatchObject({ name: "백업·복구 절차", phaseId: activity.phaseId, requirement: "required" });
    expect(next.activities.find((a) => a.id === activity.id)?.templateItemId).toBe(templateItemId);
    expect(coverage(next).rows.find((r) => r.templateItemId === templateItemId)?.state).toBe("adopted");
    expect(() => validate(next)).not.toThrow();
    // 이미 이어진 활동은 거절
    expect(() => promoteActivity(next, activity.id)).toThrow(/이미/);
  });

  it("올린 항목은 템플릿으로 뽑을 때 들어간다 — 표준이 자란다", () => {
    const pruned = removeTemplateItem(doc, "backup");
    const activity = pruned.activities.find((a) => a.name === "백업·복구 절차")!;
    const { doc: next, templateItemId } = promoteActivity(pruned, activity.id);
    const template = toProjectTemplate(next, { id: "t", name: "t", version: 1, description: "" });
    expect(template.items.some((i) => i.id === templateItemId)).toBe(true);
  });
});

describe("표준 항목의 지식 편집", () => {
  it("조건·요령·산출물을 적고, 비우면 필드가 사라진다", () => {
    const next = updateTemplateItem(doc, "customs", {
      condition: " 해외 조달 시 ",
      guidance: "관세사 견적을 먼저",
      deliverables: ["수입신고필증", " ", "수입신고필증"],
    });
    const item = next.template.find((t) => t.id === "customs")!;
    expect(item.condition).toBe("해외 조달 시");
    expect(item.guidance).toBe("관세사 견적을 먼저");
    expect(item.deliverables).toEqual(["수입신고필증"]);
    const cleared = updateTemplateItem(next, "customs", { condition: "", guidance: " ", deliverables: [] });
    const c = cleared.template.find((t) => t.id === "customs")!;
    expect("condition" in c).toBe(false);
    expect("guidance" in c).toBe(false);
    expect("deliverables" in c).toBe(false);
    expect(() => validate(cleared)).not.toThrow();
  });

  it("문서에 없던 항목을 받아들인 뒤 결정하면 산출물이 활동에 깔린다", () => {
    const next = acceptAdded(doc, v3, "electrical-check");
    const item = next.template.find((t) => t.id === "electrical-check")!;
    const decided = instantiateTemplateItem(next, item, { adoption: "adopted" });
    const activity = decided.activities.find((a) => a.templateItemId === "electrical-check")!;
    expect(activity.deliverables?.map((d) => d.name)).toEqual(["검사 성적서", "접지 측정 기록"]);
    const na = setAdoption(decided, activity.id, "na", "저압 설비");
    expect(na.activities.find((a) => a.id === activity.id)?.adoption).toBe("na");
  });
});

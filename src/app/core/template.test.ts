import { describe, expect, it } from "vitest";
import { coverage } from "./coverage";
import { validate } from "./doc";
import { schedule } from "./schedule";
import {
  blankProject,
  instantiateProject,
  toProjectTemplate,
  type ProjectTemplate,
} from "./template";
import { BUILT_IN_TEMPLATES, EQUIPMENT_INTRO_TEMPLATE, findBuiltInTemplate } from "./templates";
import { EQUIPMENT_INTRO_KNOWLEDGE } from "./templates/equipmentIntro.knowledge";
import type { TemplateKnowledge } from "./templates/knowledge";
import { NEW_PRODUCT_KNOWLEDGE } from "./templates/newProduct.knowledge";
import { OUTSOURCING_KNOWLEDGE } from "./templates/outsourcing.knowledge";
import { POC_KNOWLEDGE } from "./templates/poc.knowledge";
import { SI_KNOWLEDGE } from "./templates/systemIntegration.knowledge";

const OPTIONS = { name: "테스트 프로젝트", start: "2026-09-07" };

describe("내장 템플릿은 전부 성해야 한다", () => {
  /**
   * 후행이 없는 활동은 프로젝트 끝에서 여유가 수십·수백 일로 잡힌다 — "보안 설계 여유 108일"을
   * 처음 보는 사람은 넉 달 미뤄도 된다고 읽는다. 끝에 걸리는 것이 맞는 활동(마지막 게이트·사후
   * 활동)과 진행 내내 도는 점검만 남긴다.
   */
  const OPEN_ENDS: Record<string, string[]> = {
    "equipment-intro": ["handover"],
    "system-integration": ["stabilize"],
    "new-product": ["mp-gate"],
    outsourcing: ["payment"],
    poc: ["decision"],
  };
  it.each(BUILT_IN_TEMPLATES.map((t) => [t.name, t] as const))("%s — 후행 없는 활동은 의도한 것만", (_name, template) => {
    const hasNext = new Set(template.links.map((l) => l.from));
    const open = template.items.filter((i) => !hasNext.has(i.id)).map((i) => i.id);
    expect(open.sort()).toEqual([...(OPEN_ENDS[template.id] ?? [])].sort());
  });

  it.each(BUILT_IN_TEMPLATES.map((t) => [t.name, t] as const))("%s", (_name, template) => {
    const phaseIds = new Set(template.phases.map((p) => p.id));
    const itemIds = new Set<string>();

    for (const item of template.items) {
      expect(itemIds.has(item.id), `항목 id 중복: ${item.id}`).toBe(false);
      itemIds.add(item.id);
      expect(phaseIds.has(item.phaseId), `${item.id} 의 단계 ${item.phaseId} 가 없다`).toBe(true);
      expect(item.duration).toBeGreaterThan(0);
    }

    for (const link of template.links) {
      expect(itemIds.has(link.from), `연결의 from ${link.from} 이 없다`).toBe(true);
      expect(itemIds.has(link.to), `연결의 to ${link.to} 가 없다`).toBe(true);
      expect(link.from).not.toBe(link.to);
    }

    // 단계 순서가 비어 있거나 겹치지 않는다
    const orders = template.phases.map((p) => p.order).sort((a, b) => a - b);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it.each(BUILT_IN_TEMPLATES.map((t) => [t.name, t] as const))(
    "%s — 인스턴스가 검증을 통과하고 순환이 없다",
    (_name, template) => {
      const doc = instantiateProject(template, OPTIONS);
      expect(() => validate(doc)).not.toThrow();
      const result = schedule(doc);
      expect(result.cycles).toEqual([]);
      // 모든 활동이 일정에 들어간다(해당없음이 없으므로)
      expect(result.order).toHaveLength(template.items.length);
    },
  );

  it("id 가 겹치지 않는다", () => {
    const ids = BUILT_IN_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("id 로 찾을 수 있다", () => {
    expect(findBuiltInTemplate("poc")?.name).toBe("기술 검증(PoC)");
    expect(findBuiltInTemplate("없는템플릿")).toBeUndefined();
    expect(findBuiltInTemplate(undefined)).toBeUndefined();
  });
});

describe("instantiateProject", () => {
  const doc = instantiateProject(EQUIPMENT_INTRO_TEMPLATE, OPTIONS);

  it("템플릿 항목을 문서에 함께 담는다", () => {
    expect(doc.template).toHaveLength(EQUIPMENT_INTRO_TEMPLATE.items.length);
    expect(doc.project.templateRef).toEqual({ id: "equipment-intro", version: EQUIPMENT_INTRO_TEMPLATE.version });
  });

  it("필수는 채택으로, 권장·조건부는 미결정으로 시작한다", () => {
    // 정하지 않은 것을 정한 척하지 않는다 — 그게 이 도구의 요지다
    const byId = new Map(doc.activities.map((a) => [a.id, a]));
    expect(byId.get("requirements")?.adoption).toBe("adopted");
    expect(byId.get("customs")?.adoption).toBe("undecided"); // 조건부
  });

  it("처음부터 결정할 것이 남아 있다", () => {
    const cov = coverage(doc);
    expect(cov.undecided).toBeGreaterThan(0);
    expect(cov.adopted + cov.na + cov.undecided).toBe(cov.total);
  });

  it("게이트 조건이 따라온다", () => {
    const gate = doc.gates.find((g) => g.activityId === "contract");
    expect(gate?.criteria.map((c) => c.text)).toContain("견적 비교표");
    expect(gate?.criteria.every((c) => c.required && !c.done)).toBe(true);
  });

  it("달력일 기준이 그대로 넘어온다", () => {
    expect(doc.activities.find((a) => a.id === "manufacture")?.basis).toBe("calendardays");
  });

  it("시작일과 이름이 반영된다", () => {
    expect(doc.project.name).toBe("테스트 프로젝트");
    expect(schedule(doc).projectStart).toBe("2026-09-07");
  });

  it("연결에 고유한 id 를 붙인다", () => {
    const ids = doc.links.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("blankProject", () => {
  const doc = blankProject({ name: "빈 프로젝트", start: "2026-09-07" });

  it("단계 하나만 있고 나머지는 비어 있다", () => {
    expect(doc.phases).toHaveLength(1);
    expect(doc.activities).toEqual([]);
    expect(doc.template).toEqual([]);
    expect(doc.project.templateRef).toBeUndefined();
  });

  it("검증을 통과한다", () => {
    expect(() => validate(doc)).not.toThrow();
  });
});

describe("toProjectTemplate — 지금 프로젝트를 템플릿으로", () => {
  const doc = instantiateProject(EQUIPMENT_INTRO_TEMPLATE, OPTIONS);
  const back = toProjectTemplate(doc, {
    id: "my-template",
    name: "우리 회사 설비 도입",
    version: 1,
    description: "한 번 해 본 것",
  });

  it("항목과 단계를 그대로 가져온다", () => {
    expect(back.items).toHaveLength(EQUIPMENT_INTRO_TEMPLATE.items.length);
    expect(back.phases.map((p) => p.id)).toEqual(EQUIPMENT_INTRO_TEMPLATE.phases.map((p) => p.id));
  });

  it("기간·기준·게이트가 살아 있다", () => {
    const manufacture = back.items.find((i) => i.id === "manufacture")!;
    expect(manufacture.duration).toBe(42);
    expect(manufacture.basis).toBe("calendardays");
    expect(back.items.find((i) => i.id === "contract")?.gate).toContain("견적 비교표");
  });

  it("다시 인스턴스로 만들면 같은 모양이 나온다", () => {
    const again = instantiateProject(back, OPTIONS);
    expect(again.activities.map((a) => a.id).sort()).toEqual(doc.activities.map((a) => a.id).sort());
    expect(again.links).toHaveLength(doc.links.length);
    expect(schedule(again).projectFinish).toBe(schedule(doc).projectFinish);
  });

  it("템플릿과 이어지지 않은 활동은 템플릿에 넣지 않는다", () => {
    const withExtra = {
      ...doc,
      activities: [
        ...doc.activities,
        {
          id: "AD-HOC",
          phaseId: "P1",
          name: "그때 급히 넣은 일",
          kind: "task" as const,
          adoption: "adopted" as const,
          status: "todo" as const,
          duration: 3,
          basis: "workdays" as const,
        },
      ],
    };
    const template = toProjectTemplate(withExtra, {
      id: "x",
      name: "x",
      version: 1,
      description: "",
    });
    expect(template.items.map((i) => i.id)).not.toContain("AD-HOC");
  });
});

/**
 * 내장 템플릿은 간소하게 둔다(2026-12-01 사용자 피드백: "너무 많으니까 오히려 확인하고 이해하기 어렵다 —
 * 필요한 걸 직접 추가하도록"). 늘리고 싶어지면 이 시험이 먼저 묻는다 — 항목은 프로젝트에서 더한다.
 */
describe("내장 템플릿은 간소하다", () => {
  it.each(BUILT_IN_TEMPLATES.map((t) => [t.name, t] as const))("%s — 항목 15개 이하·단계 4개 이하·조건부 2개 이하", (_name, template) => {
    expect(template.items.length).toBeLessThanOrEqual(15);
    expect(template.phases.length).toBeLessThanOrEqual(4);
    expect(template.items.filter((i) => i.requirement === "conditional").length).toBeLessThanOrEqual(2);
  });
});

/**
 * 지식. 이 도구의 품질은 템플릿에 담긴 지식의 품질이다 — "조건부: 보안 설계"를 보고 언제 해당하는지
 * 모르면 결정하는 사람이 매번 다시 묻는다(2026-11-18 사용성 검토).
 */
describe("내장 템플릿은 지식을 들고 있다", () => {
  const knowledge: Record<string, TemplateKnowledge> = {
    "equipment-intro": EQUIPMENT_INTRO_KNOWLEDGE,
    "system-integration": SI_KNOWLEDGE,
    "new-product": NEW_PRODUCT_KNOWLEDGE,
    poc: POC_KNOWLEDGE,
    outsourcing: OUTSOURCING_KNOWLEDGE,
  };
  it.each(BUILT_IN_TEMPLATES.map((t) => [t.name, t] as const))("%s", (_name, template) => {
    const k = knowledge[template.id];
    expect(k, "지식 파일이 없다").toBeDefined();
    const ids = new Set(template.items.map((i) => i.id));
    for (const id of Object.keys(k)) expect(ids.has(id), `지식의 ${id} 가 템플릿에 없다(오타?)`).toBe(true);
    for (const item of template.items) {
      expect(item.guidance?.trim(), `${item.id} 요령 없음`).toBeTruthy();
      if (item.requirement === "conditional") expect(item.condition?.trim(), `${item.id} 조건 없음`).toBeTruthy();
      else expect(item.condition, `${item.id} 는 조건부가 아닌데 조건이 있다`).toBeUndefined();
    }
    // 새 프로젝트에서는 산출물이 활동의 체크리스트로 깔린다
    const doc = instantiateProject(template, OPTIONS);
    const withDeliverables = doc.activities.filter((a) => a.deliverables?.length);
    expect(withDeliverables.length).toBeGreaterThan(0);
    expect(() => validate(doc)).not.toThrow();
  });
});

describe("빈 템플릿도 다룬다", () => {
  it("항목이 없어도 인스턴스가 된다", () => {
    const empty: ProjectTemplate = {
      id: "empty",
      name: "빈 것",
      version: 1,
      description: "",
      phases: [{ id: "P1", name: "단계", order: 1, color: "#2B5FA8" }],
      items: [],
      links: [],
    };
    const doc = instantiateProject(empty, OPTIONS);
    expect(() => validate(doc)).not.toThrow();
    expect(schedule(doc).order).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { coverage, undecidedRows, type TemplateItem } from "./coverage";
import type { CairnDoc } from "./doc";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_ITEMS } from "./fixtures/equipmentIntro";

describe("설비 도입 프로젝트의 커버리지", () => {
  const r = coverage(EQUIPMENT_INTRO_DOC);

  it("기준은 문서가 들고 있는 템플릿이다", () => {
    expect(EQUIPMENT_INTRO_DOC.template).toBe(EQUIPMENT_INTRO_ITEMS);
  });

  it("템플릿 항목을 빠짐없이 센다", () => {
    expect(r.total).toBe(EQUIPMENT_INTRO_ITEMS.length);
    expect(r.adopted + r.na + r.undecided).toBe(r.total);
  });

  it("채택·해당없음·미결정을 갈라 센다", () => {
    expect(r.adopted).toBe(20);
    expect(r.na).toBe(4);
    expect(r.undecided).toBe(3);
  });

  it("미결정 항목이 무엇인지 이름으로 답한다", () => {
    expect(undecidedRows(r).map((row) => row.name).sort()).toEqual([
      "백업·복구 절차",
      "예비품 확보 계획",
      "환경안전 검토",
    ]);
  });

  it("해당없음에는 사유가 따라온다", () => {
    const row = r.rows.find((x) => x.templateItemId === "customs");
    expect(row?.state).toBe("na");
    expect(row?.naReason).toBe("국내 업체 조달 — 통관 없음");
  });

  it("템플릿에 없는 추가 활동은 따로 모은다", () => {
    expect(r.extraActivityIds).toEqual([]);
  });
});

describe("결정하지 않으면 조용히 사라지지 않는다", () => {
  const template: TemplateItem[] = [
    { id: "t1", phaseId: "P", name: "챙긴 것", requirement: "required" },
    { id: "t2", phaseId: "P", name: "제외한 것", requirement: "conditional" },
    { id: "t3", phaseId: "P", name: "손도 안 댄 것", requirement: "required" },
  ];

  const doc: CairnDoc = {
    schemaVersion: 2,
    template,
    project: { name: "t", anchor: { start: "2026-09-07" }, calendarId: "c" },
    phases: [{ id: "P", name: "P", order: 1, color: "#2B5FA8" }],
    activities: [
      { id: "A", phaseId: "P", name: "챙긴 것", kind: "task", adoption: "adopted", status: "todo", duration: 1, basis: "workdays", templateItemId: "t1" },
      { id: "B", phaseId: "P", name: "제외한 것", kind: "task", adoption: "na", naReason: "대상 아님", status: "todo", duration: 1, basis: "workdays", templateItemId: "t2" },
      { id: "C", phaseId: "P", name: "템플릿에 없는 활동", kind: "task", adoption: "adopted", status: "todo", duration: 1, basis: "workdays" },
    ],
    links: [],
    gates: [],
    calendars: [{ id: "c", weekMask: "1111100", holidays: [] }],
  };

  const r = coverage(doc);

  it("활동조차 만들지 않은 템플릿 항목도 미결정으로 남는다", () => {
    const row = r.rows.find((x) => x.templateItemId === "t3");
    expect(row?.state).toBe("undecided");
    expect(row?.instantiated).toBe(false);
  });

  it("채택한 항목은 활동과 이어진다", () => {
    const row = r.rows.find((x) => x.templateItemId === "t1");
    expect(row?.state).toBe("adopted");
    expect(row?.instantiated).toBe(true);
    expect(row?.activityId).toBe("A");
  });

  it("템플릿에 없이 추가한 활동은 편차로 잡는다", () => {
    expect(r.extraActivityIds).toEqual(["C"]);
  });

  it("합계가 맞는다", () => {
    expect([r.adopted, r.na, r.undecided, r.total]).toEqual([1, 1, 1, 3]);
  });
});

import { describe, expect, it } from "vitest";
import { diffDays, weekdayIndex } from "./date";
import { EXAMPLE_STORY_TODAY, exampleDoc, shiftDocDates } from "./example";
import { EXAMPLE_DOC } from "./fixtures/example";
import { diffTemplate } from "./templateSync";
import { EQUIPMENT_INTRO_TEMPLATE } from "./templates";
import { attention } from "./attention";
import { coverage } from "./coverage";
import { schedule } from "./schedule";

describe("예시 프로젝트 — 오늘 기준으로 민다", () => {
  it("이야기 속 오늘이 실제 오늘이 있는 주에 온다(요일 유지)", () => {
    for (const today of ["2026-11-18", "2027-03-01", "2026-09-14", "2025-01-05"]) {
      const doc = exampleDoc(today);
      const shift = diffDays(EXAMPLE_DOC.project.anchor.start!, doc.project.anchor.start!);
      expect(Math.abs(shift % 7), today).toBe(0);
      const story = diffDays(EXAMPLE_STORY_TODAY, today) - shift;
      expect(story, today).toBeGreaterThanOrEqual(0);
      expect(story, today).toBeLessThan(7);
      expect(weekdayIndex(doc.project.anchor.start!)).toBe(weekdayIndex(EXAMPLE_DOC.project.anchor.start!));
    }
  });

  it("날짜 값만 바뀐다 — 휴일·제약도 같이, 이름·사유는 그대로", () => {
    const doc = shiftDocDates(EXAMPLE_DOC, 70);
    expect(doc.calendars[0].holidays).toEqual(["2026-12-03", "2026-12-04"]);
    expect(doc.project.anchor.start).toBe("2026-10-26");
    expect(doc.activities.map((a) => a.name)).toEqual(EXAMPLE_DOC.activities.map((a) => a.name));
    expect(shiftDocDates(EXAMPLE_DOC, 0)).toBe(EXAMPLE_DOC);
  });

  it("일정 모양은 같다 — 모든 활동이 같은 만큼 밀린다", () => {
    const a = schedule(EXAMPLE_DOC);
    const b = schedule(shiftDocDates(EXAMPLE_DOC, 7 * 10));
    expect(Object.keys(a.byId).length).toBeGreaterThan(10);
    for (const [id, r] of Object.entries(a.byId)) expect(diffDays(r.es, b.byId[id].es), id).toBe(70);
  });

  it("처음 연 사람에게 지연이 보이지 않는다 — 진행 중 활동은 계획 착수일에 시작한 것으로", () => {
    for (const today of ["2026-11-16", "2026-11-18", "2026-11-20", "2027-05-07"]) {
      const doc = exampleDoc(today);
      const doing = doc.activities.filter((a) => a.status === "doing");
      expect(doing.length).toBeGreaterThan(0);
      for (const a of doing) expect(a.actualStart, a.name).toBeDefined();
      const result = schedule(doc);
      const late = attention({ doc, result, coverage: coverage(doc), today }).filter((i) => i.title.includes("넘겼다"));
      expect(late.map((i) => i.title), today).toEqual([]);
    }
  });

  it("지금의 템플릿으로 만든다 — 점검 화면에 '표준이 바뀌었다'가 뜨지 않는다", () => {
    const diff = diffTemplate(EXAMPLE_DOC, EQUIPMENT_INTRO_TEMPLATE);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
    expect(diff.changed).toEqual([]);
    expect(EXAMPLE_DOC.project.templateRef).toEqual({ id: EQUIPMENT_INTRO_TEMPLATE.id, version: EQUIPMENT_INTRO_TEMPLATE.version });
  });

  it("이야기 — 견적 접수가 진행 중인 주가 이야기 속 오늘이고, 추석 이틀이 견적 마감을 민다", () => {
    const r = schedule(EXAMPLE_DOC).byId;
    expect(r.rfq.es).toBe("2026-09-07");
    expect(r.rfq.ef).toBe("2026-09-29");
    expect(EXAMPLE_DOC.activities.find((a) => a.id === "customs")?.adoption).toBe("na");
    expect(coverage(EXAMPLE_DOC).undecided).toBe(1);
  });
});

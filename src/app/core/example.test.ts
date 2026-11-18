import { describe, expect, it } from "vitest";
import { diffDays, weekdayIndex } from "./date";
import { EXAMPLE_STORY_TODAY, exampleDoc, shiftDocDates } from "./example";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { attention } from "./attention";
import { coverage } from "./coverage";
import { schedule } from "./schedule";

describe("예시 프로젝트 — 오늘 기준으로 민다", () => {
  it("이야기 속 오늘이 실제 오늘이 있는 주에 온다(요일 유지)", () => {
    for (const today of ["2026-11-18", "2027-03-01", "2026-09-14", "2025-01-05"]) {
      const doc = exampleDoc(today);
      const shift = diffDays(EQUIPMENT_INTRO_DOC.project.anchor.start!, doc.project.anchor.start!);
      expect(Math.abs(shift % 7), today).toBe(0);
      const story = diffDays(EXAMPLE_STORY_TODAY, today) - shift;
      expect(story, today).toBeGreaterThanOrEqual(0);
      expect(story, today).toBeLessThan(7);
      expect(weekdayIndex(doc.project.anchor.start!)).toBe(weekdayIndex(EQUIPMENT_INTRO_DOC.project.anchor.start!));
    }
  });

  it("날짜 값만 바뀐다 — 휴일·제약도 같이, 이름·사유는 그대로", () => {
    const doc = shiftDocDates(EQUIPMENT_INTRO_DOC, 70);
    expect(doc.calendars[0].holidays).toEqual(["2026-12-03", "2026-12-04"]);
    const x2 = doc.activities.find((a) => a.id === "X2")!;
    expect(x2.constraint?.date).toBe("2027-01-04");
    expect(doc.activities.map((a) => a.name)).toEqual(EQUIPMENT_INTRO_DOC.activities.map((a) => a.name));
    expect(shiftDocDates(EQUIPMENT_INTRO_DOC, 0)).toBe(EQUIPMENT_INTRO_DOC);
  });

  it("일정 모양은 같다 — 모든 활동이 같은 만큼 밀린다", () => {
    const a = schedule(EQUIPMENT_INTRO_DOC);
    const b = schedule(shiftDocDates(EQUIPMENT_INTRO_DOC, 7 * 10));
    expect(Object.keys(a.byId).length).toBeGreaterThan(20);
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
});

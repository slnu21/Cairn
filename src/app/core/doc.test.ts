import { describe, expect, it } from "vitest";
import { calendarOf, DocError, migrate, SCHEMA_VERSION, validate } from "./doc";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe("migrate", () => {
  it("현재 버전 문서는 그대로 통과한다", () => {
    const doc = migrate(clone(EQUIPMENT_INTRO_DOC));
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    expect(doc.activities).toHaveLength(EQUIPMENT_INTRO_DOC.activities.length);
  });

  it("Cairn 문서가 아니면 던진다", () => {
    expect(() => migrate({ hello: "world" })).toThrow(DocError);
    expect(() => migrate(null)).toThrow(DocError);
    expect(() => migrate([])).toThrow(DocError);
  });

  it("앱이 아는 것보다 새로운 버전은 반쯤 읽지 않고 던진다", () => {
    const future = { ...clone(EQUIPMENT_INTRO_DOC), schemaVersion: SCHEMA_VERSION + 1 };
    expect(() => migrate(future)).toThrow(/앱을 업데이트/);
  });
});

describe("validate", () => {
  it("픽스처는 통과한다", () => {
    expect(() => validate(clone(EQUIPMENT_INTRO_DOC))).not.toThrow();
  });

  it("사유 없는 해당없음을 막는다 — 이 앱의 요지다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    const na = doc.activities.find((a) => a.adoption === "na")!;
    delete na.naReason;
    expect(() => validate(doc)).toThrow(/사유/);
  });

  it("없는 단계를 가리키는 활동을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].phaseId = "없는단계";
    expect(() => validate(doc)).toThrow(/phaseId/);
  });

  it("없는 활동을 가리키는 연결을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.links[0].to = "없는활동";
    expect(() => validate(doc)).toThrow(/to/);
  });

  it("자기 자신을 가리키는 연결을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.links[0].to = doc.links[0].from;
    expect(() => validate(doc)).toThrow(/자기 자신/);
  });

  it("id 중복을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities.push(clone(doc.activities[0]));
    expect(() => validate(doc)).toThrow(/중복/);
  });

  it("잘못된 weekMask를 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.calendars[0].weekMask = "11111";
    expect(() => validate(doc)).toThrow(/weekMask/);
  });

  it("없는 캘린더를 가리키면 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.project.calendarId = "없는캘린더";
    expect(() => validate(doc)).toThrow(/캘린더가 없다/);
  });

  it("문제를 하나씩이 아니라 모아서 보고한다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].phaseId = "없는단계";
    doc.links[0].to = "없는활동";
    try {
      validate(doc);
      throw new Error("던졌어야 한다");
    } catch (e) {
      expect(e).toBeInstanceOf(DocError);
      expect((e as DocError).problems.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("calendarOf", () => {
  it("프로젝트가 가리키는 캘린더를 준다", () => {
    expect(calendarOf(EQUIPMENT_INTRO_DOC).holidays).toContain("2026-09-24");
  });
});

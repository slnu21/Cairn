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

describe("v2 → v3 마이그레이션", () => {
  /** v2 문서: 게이트 레코드는 있는데 kind 는 전부 task 였다. */
  const v2 = () => {
    const d = clone(EQUIPMENT_INTRO_DOC) as Record<string, any>;
    d.schemaVersion = 2;
    for (const a of d.activities) a.kind = "task";
    return d;
  };

  it("게이트 레코드가 있는 활동의 kind 를 gate 로 맞춘다", () => {
    const doc = migrate(v2());
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    const gated = new Set(doc.gates.map((g) => g.activityId));
    expect(gated.size).toBeGreaterThan(0);
    for (const a of doc.activities) {
      expect(a.kind === "gate").toBe(gated.has(a.id));
    }
  });

  it("게이트가 없는 v2 문서도 그대로 열린다", () => {
    const d = v2();
    d.gates = [];
    const doc = migrate(d);
    expect(doc.activities.every((a) => a.kind === "task")).toBe(true);
  });

  it("files 는 선택 필드라 v2 문서에 붙이지 않는다", () => {
    const doc = migrate(v2());
    expect(doc.activities.every((a) => a.files === undefined)).toBe(true);
  });
});

describe("validate — 게이트와 종류", () => {
  it("게이트 레코드가 있는데 kind 가 gate 가 아니면 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities.find((a) => a.id === "B4")!.kind = "task";
    expect(() => validate(doc)).toThrow(/kind가 'gate'가 아니다/);
  });

  it("kind 가 gate 인데 통과 조건 레코드가 없으면 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.gates = doc.gates.filter((g) => g.activityId !== "B4");
    expect(() => validate(doc)).toThrow(/통과 조건 레코드가 없다/);
  });

  it("한 활동에 게이트가 둘이면 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.gates.push(clone(doc.gates[0]));
    expect(() => validate(doc)).toThrow(/게이트가 둘/);
  });

  it("같은 통과 조건이 둘이면 잡는다 — 문장으로 찾아 체크하기 때문이다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.gates[0].criteria.push(clone(doc.gates[0].criteria[0]));
    expect(() => validate(doc)).toThrow(/조건이 중복/);
  });

  it("마일스톤인데 기간이 있으면 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].kind = "milestone";
    expect(() => validate(doc)).toThrow(/마일스톤은 0/);
  });
});

describe("validate — 산출물과 파일", () => {
  it("산출물 이름 중복을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].deliverables = [
      { name: "회의록", done: false },
      { name: "회의록", done: true },
    ];
    expect(() => validate(doc)).toThrow(/산출물 이름이 중복/);
  });

  it("빈 산출물 이름을 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].deliverables = [{ name: "  ", done: false }];
    expect(() => validate(doc)).toThrow(/산출물 이름이 비어/);
  });

  it("같은 파일이 두 번 걸리면 잡는다 — 경로로 지우고 열기 때문이다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].files = [{ path: "/견적/A.pdf" }, { path: "/견적/A.pdf" }];
    expect(() => validate(doc)).toThrow(/두 번 걸려/);
  });

  it("빈 파일 경로를 잡는다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].files = [{ path: "" }];
    expect(() => validate(doc)).toThrow(/파일 경로가 비어/);
  });

  it("파일 링크가 붙은 문서는 통과한다", () => {
    const doc = clone(EQUIPMENT_INTRO_DOC);
    doc.activities[0].files = [{ path: "/견적/A.pdf", label: "A사 견적" }];
    doc.activities[0].deliverables = [{ name: "회의록", done: false }];
    expect(() => validate(doc)).not.toThrow();
  });
});

describe("v4 → v5 마이그레이션 — 표준 항목의 조건·요령·산출물", () => {
  it("v4 문서는 그대로 열리고 최신 판이 된다 — 선택 필드라 붙일 것이 없다", () => {
    const v4 = { ...clone(EQUIPMENT_INTRO_DOC), schemaVersion: 4 };
    const doc = migrate(v4);
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(5);
    expect(doc.template.every((t) => t.condition === undefined && t.deliverables === undefined)).toBe(true);
  });

  it("v5 필드가 든 문서를 v4 앱이 열면 거절하는 쪽이 맞다 — 여기서는 우리가 v5 를 읽는지만 본다", () => {
    const d = clone(EQUIPMENT_INTRO_DOC) as Record<string, any>;
    d.schemaVersion = 5;
    d.template[0].condition = "고압 설비일 때";
    d.template[0].guidance = "검사 기관에 미리 연락";
    d.template[0].deliverables = ["검사 성적서"];
    const doc = migrate(d);
    expect(doc.template[0]).toMatchObject({ condition: "고압 설비일 때", deliverables: ["검사 성적서"] });
  });

  it("산출물 중복·빈 이름, 문자열 아닌 조건을 잡는다", () => {
    const d = clone(EQUIPMENT_INTRO_DOC) as Record<string, any>;
    d.template[0].deliverables = ["a", "a", " "];
    d.template[1].condition = 3;
    expect(() => validate(d)).toThrow(DocError);
    try {
      validate(d);
    } catch (e) {
      const problems = (e as DocError).problems;
      expect(problems.some((p) => p.includes("산출물이 중복"))).toBe(true);
      expect(problems.some((p) => p.includes("산출물 이름이 비어"))).toBe(true);
      expect(problems.some((p) => p.includes("condition가 문자열이 아니다"))).toBe(true);
    }
  });
});

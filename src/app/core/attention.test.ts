import { describe, expect, it } from "vitest";
import { attention, type AttentionItem } from "./attention";
import { coverage } from "./coverage";
import { EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_TEMPLATE } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";

function run(today: string) {
  const result = schedule(EQUIPMENT_INTRO_DOC, { today });
  const cov = coverage(EQUIPMENT_INTRO_DOC, EQUIPMENT_INTRO_TEMPLATE);
  return attention({ doc: EQUIPMENT_INTRO_DOC, result, coverage: cov, today });
}

const kinds = (items: AttentionItem[]) => items.map((i) => i.kind);

describe("설비 도입 프로젝트 — 착수 직후 (2026-07-06)", () => {
  const items = run("2026-07-06");

  it("아직 늦은 것이 없다", () => {
    expect(kinds(items)).not.toContain("late");
  });

  it("결정하지 않은 3건은 처음부터 올라온다", () => {
    expect(items.filter((i) => i.kind === "undecided")).toHaveLength(3);
  });

  it("리드타임이 긴 항목은 멀리 있어도 알린다 — 다만 급하지는 않다", () => {
    const lead = items.find((i) => i.kind === "long-lead");
    expect(lead?.activityId).toBe("C1");
    expect(lead?.severity).toBe(2);
    expect(lead?.value).toBe("2026-10-14");
    expect(lead?.valueLabel).toBe("최종 착수");
  });
});

describe("견적 접수가 하루 늦은 날 (2026-09-08)", () => {
  const items = run("2026-09-08");

  it("지연이 맨 위에 온다", () => {
    expect(items[0].kind).toBe("late");
    expect(items[0].activityId).toBe("B2");
    expect(items[0].severity).toBe(3);
    expect(items[0].value).toBe("1일");
  });

  it("여유가 없는 구간이라는 것을 말해 준다", () => {
    expect(items[0].detail).toContain("그대로 목표일이 밀린다");
  });

  it("심각도 순으로 정렬된다", () => {
    const severities = items.map((i) => i.severity);
    expect(severities).toEqual([...severities].sort((a, b) => b - a));
  });
});

describe("제작 착수가 코앞인 날 (2026-10-05)", () => {
  const items = run("2026-10-05");

  it("리드타임이 급해진다", () => {
    const lead = items.find((i) => i.kind === "long-lead");
    expect(lead?.activityId).toBe("C1");
    expect(lead?.severity).toBe(3); // 최종 착수일까지 14 근무일 이내
  });
});

describe("중복과 제외", () => {
  it("한 활동이 두 번 올라오지 않는다", () => {
    for (const today of ["2026-07-06", "2026-09-08", "2026-10-05", "2026-12-01"]) {
      const withActivity = run(today).filter((i) => i.activityId && i.kind !== "gate");
      const ids = withActivity.map((i) => i.activityId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("해당없음으로 결정한 항목은 올라오지 않는다", () => {
    const ids = run("2026-09-08").map((i) => i.activityId);
    for (const na of ["N1", "N2", "N3", "N4"]) expect(ids).not.toContain(na);
  });

  it("이미 끝난 활동은 올라오지 않는다", () => {
    const items = run("2026-09-08").filter((i) => i.kind !== "undecided");
    for (const done of ["A1", "A2", "A3", "A4", "A5", "B1"]) {
      expect(items.map((i) => i.activityId)).not.toContain(done);
    }
  });
});

describe("게이트", () => {
  it("멀리 있는 게이트는 아직 올리지 않는다", () => {
    const items = run("2026-07-06").filter((i) => i.kind === "gate");
    expect(items).toHaveLength(0);
  });

  it("가까워지면 남은 조건을 알려 준다", () => {
    const gate = run("2026-09-30").find((i) => i.kind === "gate");
    expect(gate?.activityId).toBe("B4"); // 발주 승인
    expect(gate?.detail).toContain("견적 3개사 이상 접수");
    expect(gate?.value).toBe("3건");
  });

  it("조건을 다 채운 게이트는 올라오지 않는다", () => {
    // A5(사양 확정)는 조건 4개가 모두 done 이다
    const ids = run("2026-08-20")
      .filter((i) => i.kind === "gate")
      .map((i) => i.activityId);
    expect(ids).not.toContain("A5");
  });
});

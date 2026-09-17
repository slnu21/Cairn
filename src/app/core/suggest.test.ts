import { describe, expect, it } from "vitest";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { knownOwners, knownParties } from "./suggest";
import { blankProject } from "./template";

describe("자동완성 후보", () => {
  it("문서에 적힌 담당자를 많이 쓰인 순으로, 한 번씩만 낸다", () => {
    const owners = knownOwners(EQUIPMENT_INTRO_DOC);
    expect(new Set(owners).size).toBe(owners.length);
    expect(owners).not.toContain("");
    // 예시 프로젝트에서 PM 이 가장 많다
    expect(owners[0]).toBe("PM");
    for (const o of owners) expect(o).toBe(o.trim());
  });

  it("업체는 party 에서만 낸다", () => {
    const parties = knownParties(EQUIPMENT_INTRO_DOC);
    expect(parties.length).toBeGreaterThan(0);
    for (const p of parties) {
      expect(EQUIPMENT_INTRO_DOC.activities.some((a) => a.party === p)).toBe(true);
    }
  });

  it("빈 프로젝트는 빈 목록이다 — 프로젝트 담당자만 있으면 그것 하나", () => {
    const blank = blankProject({ name: "x", start: "2026-01-05" });
    expect(knownOwners(blank)).toEqual([]);
    expect(knownParties(blank)).toEqual([]);
    const withOwner = { ...blank, project: { ...blank.project, owner: "  홍길동 " } };
    expect(knownOwners(withOwner)).toEqual(["홍길동"]);
  });
});

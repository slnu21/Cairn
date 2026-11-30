import { describe, expect, it } from "vitest";
import type { ActivityKind, ActivityStatus, Adoption, LinkType, TemplateRequirement } from "./doc";
import {
  ADOPTION_LABEL,
  BASIS_LABEL,
  KIND_HINT,
  KIND_LABEL,
  LINK_TYPE_LABEL,
  REQUIREMENT_LABEL,
  STATUS_LABEL,
  TERM,
  VIEW_LABEL,
} from "./labels";

/**
 * 사전에 빠진 값은 컴파일이 아니라 **화면에서** `undefined` 로 터진다 — `Record` 타입이
 * 막아 주지만 빈 문자열은 못 막는다. 값 목록은 `doc.ts` 의 것과 같다.
 */
const ADOPTIONS: Adoption[] = ["adopted", "na", "undecided"];
const STATUSES: ActivityStatus[] = ["todo", "doing", "blocked", "done"];
const KINDS: ActivityKind[] = ["task", "milestone", "gate"];
const LINK_TYPES: LinkType[] = ["FS", "SS", "FF", "SF"];
const REQUIREMENTS: TemplateRequirement[] = ["required", "recommended", "conditional"];

function distinct(values: string[]): boolean {
  return new Set(values).size === values.length;
}

describe("라벨 사전", () => {
  it("모든 값에 비어 있지 않은 라벨이 있다", () => {
    for (const v of ADOPTIONS) expect(ADOPTION_LABEL[v]).toMatch(/\S/);
    for (const v of STATUSES) expect(STATUS_LABEL[v]).toMatch(/\S/);
    for (const v of KINDS) {
      expect(KIND_LABEL[v]).toMatch(/\S/);
      expect(KIND_HINT[v]).toMatch(/\S/);
    }
    for (const v of LINK_TYPES) expect(LINK_TYPE_LABEL[v]).toMatch(/\S/);
    for (const v of REQUIREMENTS) expect(REQUIREMENT_LABEL[v]).toMatch(/\S/);
    expect(BASIS_LABEL.workdays).toMatch(/\S/);
    expect(BASIS_LABEL.calendardays).toMatch(/\S/);
  });

  it("한 사전 안에서 라벨이 겹치지 않는다 — 두 값이 같은 말이면 화면에서 구별할 수 없다", () => {
    expect(distinct(Object.values(ADOPTION_LABEL))).toBe(true);
    expect(distinct(Object.values(STATUS_LABEL))).toBe(true);
    expect(distinct(Object.values(KIND_LABEL))).toBe(true);
    expect(distinct(Object.values(LINK_TYPE_LABEL))).toBe(true);
    expect(distinct(Object.values(REQUIREMENT_LABEL))).toBe(true);
  });

  it("결정 삼항은 한국 체크리스트의 관용어다 — 적용 / 해당없음 / 미정", () => {
    expect(ADOPTION_LABEL).toEqual({ adopted: "적용", na: "해당없음", undecided: "미정" });
  });

  it("종류 라벨에 '작업'이 없다 — '활동' 아래 '작업'이면 상위어가 헷갈린다", () => {
    expect(Object.values(KIND_LABEL)).not.toContain("작업");
  });

  it("탭은 ko/en 병기다", () => {
    for (const v of Object.values(VIEW_LABEL)) {
      expect(v.ko).toMatch(/\S/);
      expect(v.en).toMatch(/^[A-Za-z]+$/);
    }
  });
});

describe("프로젝트 시작일 (이슈 #1)", () => {
  it("프로젝트 첫날은 '시작일' — '착수'는 계약·공식 시작이라 PoC 를 앞에 둘 자리가 없어 보였다", () => {
    expect(TERM.start).toBe("시작일");
    expect(TERM.startHint).toMatch(/마일스톤/);
  });
});
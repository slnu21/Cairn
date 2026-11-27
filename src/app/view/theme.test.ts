import { describe, expect, it } from "vitest";
import { PHASE_COLORS } from "../core/edit";
import { T } from "./theme";

// view 의 모든 화면 소스. 단계 색이 조작 색으로 다시 박히면 화면이 한 색으로 돌아간다(2026-11-27 검토안).
const sources = import.meta.glob(["./**/*.tsx", "../App.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

describe("색 역할", () => {
  it("단계 색을 화면 소스에 직접 쓰지 않는다 — 조작·선택은 T.act", () => {
    const offenders: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const c of PHASE_COLORS) if (text.toUpperCase().includes(c.toUpperCase())) offenders.push(`${file}: ${c}`);
    }
    expect(offenders).toEqual([]);
  });

  it("조작 색은 단계 색과 다르다", () => {
    expect(PHASE_COLORS.map((c) => c.toUpperCase())).not.toContain(T.act.toUpperCase());
  });
});

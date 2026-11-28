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

/**
 * 색각 이상 분리(2026-11-28). 조작 색(청록)이 단계 색과 적록 색각 이상에서도 갈리는지 본다 — 단계 띠 위에서
 * 선택한 활동이 보여야 한다. 시뮬레이션은 Machado 2009(심도 1.0), 차이는 CIE76 ΔE.
 * 결과(작성 시): 적록 두 유형 모두 최소 ΔE ≈ 27(단계 1 파랑). 청황(제3색각)은 약하지만(≈ 9) 드물고, 선택은
 * 색이 아니라 테두리·후광 모양으로도 표시된다 — 그래서 적록 두 유형만 못 박는다.
 */
describe("색각 이상 분리", () => {
  const MACHADO = {
    protan: [
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998],
    ],
    deutan: [
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ],
  } as const;
  const toLin = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const lab = (lin: number[]) => {
    const [r, g, b] = lin.map((c) => Math.min(1, Math.max(0, c)));
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const seen = (hex: string, m: readonly (readonly number[])[]) => {
    const l = rgb(hex).map(toLin);
    return lab(m.map((row) => row[0] * l[0] + row[1] * l[1] + row[2] * l[2]));
  };
  const deltaE = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  for (const [kind, m] of Object.entries(MACHADO)) {
    it(`${kind}: 조작 색이 모든 단계 색과 ΔE 20 이상 떨어진다`, () => {
      for (const phase of PHASE_COLORS) expect(deltaE(seen(T.act, m), seen(phase, m)), `${T.act} ↔ ${phase}`).toBeGreaterThan(20);
    });
  }
});

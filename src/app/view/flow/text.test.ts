import { describe, expect, it } from "vitest";
import { charWidth, clipText, textWidth } from "./text";

describe("charWidth", () => {
  it("한글은 라틴보다 넓다 — 글자 수로 자르면 한글이 일찍 잘린다", () => {
    expect(charWidth("가", 12)).toBe(12);
    expect(charWidth("a", 12)).toBeCloseTo(6.72);
    expect(charWidth("가", 12)).toBeGreaterThan(charWidth("a", 12));
  });

  it("숫자·기호도 반각으로 친다", () => {
    expect(charWidth("7", 10)).toBeCloseTo(5.6);
    expect(charWidth("·", 10)).toBeCloseTo(5.6);
  });
});

describe("textWidth", () => {
  it("섞인 문자열도 문자별로 더한다", () => {
    // '검사' 2자(24) + ' ' (5.6) + 'FAT' 3자(16.8)
    expect(textWidth("검사 FAT", 12)).toBeCloseTo(24 + 6.72 + 20.16, 1);
  });

  it("빈 문자열은 0", () => {
    expect(textWidth("", 12)).toBe(0);
  });
});

describe("clipText", () => {
  it("들어가면 그대로 둔다", () => {
    expect(clipText("검사", 100, 12)).toBe("검사");
  });

  it("넘치면 말줄임표를 붙인다", () => {
    const clipped = clipText("검사 요구사항 정의", 60, 12);
    expect(clipped.endsWith("…")).toBe(true);
    expect(textWidth(clipped, 12)).toBeLessThanOrEqual(60);
  });

  it("잘라도 폭 안에 들어간다 — 어떤 길이에서도", () => {
    const name = "부대공사 시공 (전기·에어)";
    for (let w = 10; w <= 220; w += 7) {
      expect(textWidth(clipText(name, w, 12.2), 12.2)).toBeLessThanOrEqual(w);
    }
  });

  it("한글이 라틴보다 적게 들어간다", () => {
    const ko = clipText("가나다라마바사아자차", 80, 12);
    const en = clipText("abcdefghijklmnopqrst", 80, 12);
    expect([...ko].length).toBeLessThan([...en].length);
  });

  it("자리가 없으면 말줄임표만 남기지 않는다", () => {
    expect(clipText("검사 요구사항", 6, 12)).toBe("");
    expect(clipText("검사 요구사항", 0, 12)).toBe("");
    expect(clipText("검사 요구사항", -5, 12)).toBe("");
  });
});

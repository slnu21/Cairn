/**
 * 인쇄할 문서를 고르는 판정만 본다. iframe·`print()` 는 DOM 이라 여기(node 환경)서 못 보고
 * `e2e/browser.spec.ts` 가 **실제로 어느 문서에 print() 가 갔는지**로 본다.
 */

import { describe, expect, it } from "vitest";
import { isPrintable } from "./print";

describe("isPrintable", () => {
  it("끼워 넣는 순간 뜨는 초기 빈 문서는 인쇄하지 않는다", () => {
    // v0.10 의 버그가 정확히 이 한 줄이었다 — 이 load 에서 인쇄해 빈 장이 나갔다
    expect(isPrintable("about:blank", false)).toBe(false);
  });

  it("주소가 초기 빈 문서면 몸통이 차 있어도 인쇄하지 않는다", () => {
    expect(isPrintable("about:blank", true)).toBe(false);
  });

  it("요약이 들어온 srcdoc 문서는 인쇄한다", () => {
    expect(isPrintable("about:srcdoc", true)).toBe(true);
  });

  it("몸통이 비었으면 주소가 무엇이든 인쇄하지 않는다", () => {
    expect(isPrintable("about:srcdoc", false)).toBe(false);
  });
});

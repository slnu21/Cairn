import { describe, expect, test } from "vitest";
import { isExportEnabled } from "./features";

describe("isExportEnabled", () => {
  test("플래그가 없으면 숨긴다 — 릴리스 빌드의 기본값", () => {
    expect(isExportEnabled({})).toBe(false);
    expect(isExportEnabled({ VITE_CAIRN_EXPORT: undefined })).toBe(false);
  });

  test('정확히 "1" 일 때만 켠다', () => {
    expect(isExportEnabled({ VITE_CAIRN_EXPORT: "1" })).toBe(true);
    for (const value of ["true", "yes", "on", "0", "", " 1"]) {
      expect(isExportEnabled({ VITE_CAIRN_EXPORT: value }), `'${value}' 로 켜졌다`).toBe(false);
    }
  });
});

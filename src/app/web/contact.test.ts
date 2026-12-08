import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL, MAIL_TAG, mailto } from "./contact";

/** 저장소 루트의 처리방침 — 사이트 바닥글과 같은 주소를 적어야 한다 */
const PRIVACY = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "PRIVACY.md");

describe("문의 메일", () => {
  it("앱 전용 주소로, 제목에 [Cairn] 말머리", () => {
    const url = mailto("문의");
    expect(url.startsWith(`mailto:${CONTACT_EMAIL}?`)).toBe(true);
    expect(CONTACT_EMAIL).toBe("cairn@ondolworks.com");
    expect(new URLSearchParams(url.slice(url.indexOf("?") + 1)).get("subject")).toBe(`${MAIL_TAG} 문의`);
  });

  it("본문이 없으면 subject 만", () => {
    expect(mailto("문의")).not.toContain("body=");
  });

  it("제목·본문의 한글·공백·&·줄바꿈을 인코딩한다(주소가 끊기지 않는다)", () => {
    const url = mailto("버그 & 제안", "1행\n2행 a=b");
    const q = url.slice(url.indexOf("?") + 1);
    expect(q).not.toMatch(/[\s가-힣]/);
    expect(q.split("&")).toHaveLength(2);
    const p = new URLSearchParams(q);
    expect(p.get("subject")).toBe("[Cairn] 버그 & 제안");
    expect(p.get("body")).toBe("1행\n2행 a=b");
  });

  it("처리방침(PRIVACY.md)의 문의 주소가 이 주소다 — 옛 주소가 남지 않는다", () => {
    const text = readFileSync(PRIVACY, "utf8");
    const mails = [...text.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)].map((m) => m[0]);
    expect(mails.length).toBeGreaterThanOrEqual(3); // 머리·한국어·영어
    expect(new Set(mails)).toEqual(new Set([CONTACT_EMAIL]));
  });
});

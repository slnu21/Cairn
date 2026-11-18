import { describe, expect, it } from "vitest";
import { isWebPage, takeTemplateParam } from "./page";

const cls = (...c: string[]) => ({ classList: { contains: (x: string) => c.includes(x) } });

describe("웹판 페이지", () => {
  it("html.web 이 있을 때만 웹판", () => {
    expect(isWebPage(cls("web"))).toBe(true);
    expect(isWebPage(cls())).toBe(false);
    expect(isWebPage(undefined)).toBe(false);
  });

  it("?template= 을 읽고 주소에서 지운다 — 다른 쿼리·해시는 남긴다", () => {
    const urls: string[] = [];
    const known = (id: string) => id === "poc";
    expect(takeTemplateParam({ pathname: "/", search: "?template=poc", hash: "" }, (u) => urls.push(u), known)).toBe("poc");
    expect(takeTemplateParam({ pathname: "/", search: "?a=1&template=poc", hash: "#about" }, (u) => urls.push(u), known)).toBe("poc");
    expect(urls).toEqual(["/", "/?a=1#about"]);
  });

  it("모르는 id 는 지우기만, 없으면 손대지 않는다", () => {
    const urls: string[] = [];
    expect(takeTemplateParam({ pathname: "/", search: "?template=nope", hash: "" }, (u) => urls.push(u), () => false)).toBeNull();
    expect(takeTemplateParam({ pathname: "/", search: "?x=1", hash: "" }, (u) => urls.push(u), () => true)).toBeNull();
    expect(urls).toEqual(["/"]);
  });
});

import { describe, expect, it } from "vitest";
import { EQUIPMENT_INTRO_TEMPLATE, POC_TEMPLATE } from "../core/templates";
import { LIBRARY_LIMIT, parseLibrary, removeTemplate, serializeLibrary, upsertTemplate } from "./library";

const a = { ...EQUIPMENT_INTRO_TEMPLATE, id: "my-a", name: "내 설비 표준", version: 1 };
const b = { ...POC_TEMPLATE, id: "my-b", name: "내 PoC 표준", version: 1 };

describe("템플릿 보관함", () => {
  it("저장하면 맨 앞에 오고, 같은 id 는 새 판으로 덮는다", () => {
    const list = upsertTemplate(upsertTemplate([], a), b);
    expect(list.map((t) => t.id)).toEqual(["my-b", "my-a"]);
    const again = upsertTemplate(list, { ...a, version: 2, name: "내 설비 표준 v2" });
    expect(again.map((t) => t.id)).toEqual(["my-a", "my-b"]);
    expect(again[0].version).toBe(2);
    expect(list[1].version).toBe(1); // 원본 불변
  });

  it("빼면 그 id 만 사라진다", () => {
    expect(removeTemplate([a, b], "my-a").map((t) => t.id)).toEqual(["my-b"]);
    expect(removeTemplate([a, b], "없음")).toHaveLength(2);
  });

  it("직렬화 → 파싱이 왕복한다", () => {
    expect(parseLibrary(serializeLibrary([a, b]))).toEqual([a, b]);
  });

  it("깨진 항목은 버리고 나머지는 살린다 — 하나 때문에 보관함이 사라지면 안 된다", () => {
    const json = JSON.stringify({ templates: [a, { id: "bad" }, "문자열", b] });
    expect(parseLibrary(json).map((t) => t.id)).toEqual(["my-a", "my-b"]);
  });

  it("없거나 깨진 저장본은 빈 목록이다", () => {
    expect(parseLibrary(null)).toEqual([]);
    expect(parseLibrary("")).toEqual([]);
    expect(parseLibrary("{not json")).toEqual([]);
    expect(parseLibrary('{"templates": "x"}')).toEqual([]);
    expect(parseLibrary("[]")).toEqual([]);
  });

  it("같은 id 가 둘이면 앞의 것만 남고, 개수는 상한까지", () => {
    const many = Array.from({ length: LIBRARY_LIMIT + 5 }, (_, i) => ({ ...a, id: `t${i}` }));
    expect(parseLibrary(serializeLibrary(many))).toHaveLength(LIBRARY_LIMIT);
    expect(parseLibrary(JSON.stringify([a, { ...a, name: "둘째" }])).map((t) => t.name)).toEqual(["내 설비 표준"]);
  });
});

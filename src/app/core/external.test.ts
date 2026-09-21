import { describe, expect, it } from "vitest";
import { migrate, type CairnDoc } from "./doc";
import { inspectExternal } from "./external";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";

const parse = (text: string): CairnDoc => migrate(JSON.parse(text));
const text = (doc: CairnDoc, indent = 2) => JSON.stringify(doc, null, indent);
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe("inspectExternal", () => {
  const known = text(EQUIPMENT_INTRO_DOC);

  it("같은 문자열이면 아무 일도 없다", () => {
    expect(inspectExternal(known, known, true, { parse })).toEqual({ kind: "none" });
  });

  it("들여쓰기·키 순서만 다른 같은 문서는 바뀐 것이 아니다 — 에이전트가 다시 써 놓은 파일", () => {
    const reordered = clone(EQUIPMENT_INTRO_DOC);
    // 키 순서를 뒤집어 다시 만든다
    const flipped = Object.fromEntries(Object.entries(reordered).reverse()) as unknown as CairnDoc;
    expect(inspectExternal(known, text(flipped, 4), true, { parse })).toEqual({ kind: "none" });
  });

  it("내 편집이 없으면 바깥 내용으로 다시 읽는다", () => {
    const changed = clone(EQUIPMENT_INTRO_DOC);
    changed.project.name = "바깥에서 고친 이름";
    const result = inspectExternal(known, text(changed), false, { parse });
    expect(result.kind).toBe("reload");
    if (result.kind === "reload") expect(result.doc.project.name).toBe("바깥에서 고친 이름");
  });

  it("내 편집이 있으면 충돌 — 사람이 정한다", () => {
    const changed = clone(EQUIPMENT_INTRO_DOC);
    changed.project.name = "바깥에서 고친 이름";
    const result = inspectExternal(known, text(changed), true, { parse });
    expect(result.kind).toBe("conflict");
  });

  it("바깥 내용이 읽히지 않으면 broken — 편집 유무와 상관없이 덮어쓰지 않는다", () => {
    for (const dirty of [true, false]) {
      const result = inspectExternal(known, "{ 반쯤 쓴", dirty, { parse });
      expect(result.kind).toBe("broken");
      if (result.kind === "broken") expect(result.error).toMatch(/JSON/);
    }
    // JSON 이지만 Cairn 문서가 아닌 것도 마찬가지
    const notDoc = inspectExternal(known, JSON.stringify({ hello: 1 }), false, { parse });
    expect(notDoc.kind).toBe("broken");
  });

  it("알던 내용이 안 읽혀도 바깥 내용이 읽히면 바뀐 것으로 본다", () => {
    const result = inspectExternal("깨진 알던 내용", known, false, { parse });
    expect(result.kind).toBe("reload");
  });
});

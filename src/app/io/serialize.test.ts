import { describe, expect, it } from "vitest";
import { DocError, SCHEMA_VERSION } from "../core/doc";
import { EQUIPMENT_INTRO_DOC } from "../core/fixtures/equipmentIntro";
import { schedule } from "../core/schedule";
import { parseDoc, serializeDoc, toExportFileName, toFileName } from "./serialize";

describe("직렬화 왕복", () => {
  it("저장했다 열면 같은 문서다", () => {
    const restored = parseDoc(serializeDoc(EQUIPMENT_INTRO_DOC));
    expect(restored).toEqual({ ...EQUIPMENT_INTRO_DOC, schemaVersion: SCHEMA_VERSION });
  });

  it("왕복해도 일정 계산 결과가 같다", () => {
    const before = schedule(EQUIPMENT_INTRO_DOC);
    const after = schedule(parseDoc(serializeDoc(EQUIPMENT_INTRO_DOC)));
    expect(after.byId).toEqual(before.byId);
    expect(after.projectFinish).toBe(before.projectFinish);
    expect(after.criticalPath).toEqual(before.criticalPath);
  });

  it("사람이 읽을 수 있게 들여쓰고 개행으로 끝낸다", () => {
    const text = serializeDoc(EQUIPMENT_INTRO_DOC);
    expect(text.startsWith("{\n  ")).toBe(true);
    expect(text.endsWith("\n")).toBe(true);
  });

  it("파생값은 저장하지 않는다", () => {
    const text = serializeDoc(EQUIPMENT_INTRO_DOC);
    for (const key of ["totalFloat", "criticalPath", '"es"', '"ef"', '"ls"', '"lf"']) {
      expect(text).not.toContain(key);
    }
  });
});

describe("parseDoc", () => {
  it("JSON 이 아니면 무엇이 문제인지 말한다", () => {
    expect(() => parseDoc("{ 이건 JSON 이 아니다")).toThrow(/JSON/);
  });

  it("Cairn 문서가 아니면 던진다", () => {
    expect(() => parseDoc('{"hello":"world"}')).toThrow(DocError);
  });

  it("깨진 문서는 무엇이 잘못됐는지 모아서 알려준다", () => {
    const broken = JSON.parse(serializeDoc(EQUIPMENT_INTRO_DOC));
    broken.links[0].to = "없는활동";
    broken.activities[0].phaseId = "없는단계";
    try {
      parseDoc(JSON.stringify(broken));
      throw new Error("던졌어야 한다");
    } catch (e) {
      expect((e as DocError).problems.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("toFileName", () => {
  it("프로젝트 이름을 파일명으로 쓴다", () => {
    expect(toFileName("A라인 비전검사기 도입")).toBe("A라인 비전검사기 도입.cairn");
  });

  it("Windows 가 싫어하는 문자를 걷어낸다", () => {
    expect(toFileName('설비 도입 <2026> "A/B" 라인:1')).toBe("설비 도입 2026 A B 라인 1.cairn");
  });

  it("이름이 비면 대체값을 쓴다", () => {
    expect(toFileName("   ")).toBe("프로젝트.cairn");
    expect(toFileName("///")).toBe("프로젝트.cairn");
  });

  it("점으로 끝나는 이름을 만들지 않는다", () => {
    expect(toFileName("보고서...")).toBe("보고서.cairn");
  });
});

describe("toExportFileName", () => {
  it("무엇을 언제 뽑았는지가 이름에 남는다", () => {
    expect(toExportFileName("A라인 비전검사기 도입", "요약", "html", "2026-09-09")).toBe(
      "A라인 비전검사기 도입-요약-2026-09-09.html",
    );
    expect(toExportFileName("A라인 비전검사기 도입", "흐름지도", "png", "2026-09-09")).toBe(
      "A라인 비전검사기 도입-흐름지도-2026-09-09.png",
    );
  });

  it("Windows 파일명에 못 쓰는 문자를 걷어낸다", () => {
    expect(toExportFileName('A/B: "C"', "요약", "html", "2026-09-09")).toBe(
      "A B C-요약-2026-09-09.html",
    );
  });

  it("이름이 비면 대체값을 쓴다", () => {
    expect(toExportFileName("   ", "요약", "html", "2026-09-09")).toBe(
      "프로젝트-요약-2026-09-09.html",
    );
  });
});

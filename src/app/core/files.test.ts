import { describe, expect, it } from "vitest";
import { displayName, fileName, isAbsolutePath } from "./files";

describe("fileName", () => {
  it("Windows 경로에서 파일명을 뽑는다", () => {
    expect(fileName("C:\\작업\\견적\\A사 견적서.pdf")).toBe("A사 견적서.pdf");
  });

  it("POSIX 경로도 받는다 — 브라우저에서 손으로 적을 수 있다", () => {
    expect(fileName("/home/kim/도면.dwg")).toBe("도면.dwg");
  });

  it("섞인 구분자와 뒤에 붙은 구분자를 무시한다", () => {
    expect(fileName("C:/작업\\사진/")).toBe("사진");
  });

  it("구분자가 없으면 그대로 준다", () => {
    expect(fileName("메모.txt")).toBe("메모.txt");
  });
});

describe("isAbsolutePath", () => {
  it("드라이브 문자·UNC·루트를 절대로 본다", () => {
    expect(isAbsolutePath("C:\\a\\b.txt")).toBe(true);
    expect(isAbsolutePath("d:/a/b.txt")).toBe(true);
    expect(isAbsolutePath("\\\\서버\\공유\\b.txt")).toBe(true);
    expect(isAbsolutePath("/srv/b.txt")).toBe(true);
  });

  it("상대 경로를 거절한다 — 문서를 옮기면 가리키는 곳이 조용히 달라진다", () => {
    expect(isAbsolutePath("도면.dwg")).toBe(false);
    expect(isAbsolutePath(".\\도면.dwg")).toBe(false);
    expect(isAbsolutePath("..\\옆폴더\\도면.dwg")).toBe(false);
    expect(isAbsolutePath("   ")).toBe(false);
  });

  it("드라이브 문자 뒤에 구분자가 없으면 절대가 아니다", () => {
    expect(isAbsolutePath("C:도면.dwg")).toBe(false);
  });
});

describe("displayName", () => {
  it("라벨이 있으면 라벨, 없으면 파일명", () => {
    expect(displayName({ path: "C:\\a\\견적서.pdf" })).toBe("견적서.pdf");
    expect(displayName({ path: "C:\\a\\견적서.pdf", label: "A사 견적" })).toBe("A사 견적");
    expect(displayName({ path: "C:\\a\\견적서.pdf", label: "   " })).toBe("견적서.pdf");
  });
});

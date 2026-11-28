import { describe, expect, it } from "vitest";
import { leaveRisk, pickLaunchFile } from "./lifecycle";

describe("leaveRisk", () => {
  it("고친 것이 없으면 그냥 닫는다", () => {
    expect(leaveRisk({ dirty: false, path: null, conflict: false })).toBe("none");
    expect(leaveRisk({ dirty: false, path: "C:\\a.cairn", conflict: true })).toBe("none");
  });

  it("경로가 있으면 묻지 않고 저장하고 닫는다 — 자동 저장 2초를 기다리지 못했을 뿐이다", () => {
    expect(leaveRisk({ dirty: true, path: "C:\\a.cairn", conflict: false })).toBe("flush");
  });

  it("한 번도 저장하지 않은 문서는 묻는다 — 닫으면 사라진다", () => {
    expect(leaveRisk({ dirty: true, path: null, conflict: false })).toBe("ask");
  });

  it("바깥 변경과 겹쳐 저장을 멈춘 문서는 묻는다 — 몰래 덮어쓰면 물어본 의미가 없다", () => {
    expect(leaveRisk({ dirty: true, path: "C:\\a.cairn", conflict: true })).toBe("ask");
  });
});

describe("pickLaunchFile", () => {
  it("더블클릭으로 넘어온 프로젝트 경로", () => {
    expect(pickLaunchFile(["C:\\계획\\A라인.cairn"])).toEqual({ path: "C:\\계획\\A라인.cairn", kind: "project" });
  });

  it("템플릿 파일은 템플릿으로", () => {
    expect(pickLaunchFile(["D:\\표준\\설비 도입.cairnt"])).toEqual({ path: "D:\\표준\\설비 도입.cairnt", kind: "template" });
  });

  it("확장자 대소문자를 가리지 않는다", () => {
    expect(pickLaunchFile(["C:\\A.CAIRN"])?.kind).toBe("project");
  });

  it("따옴표로 감싸 와도 벗긴다", () => {
    expect(pickLaunchFile(['"C:\\내 문서\\a.cairn"'])?.path).toBe("C:\\내 문서\\a.cairn");
  });

  it("플래그와 모르는 파일은 건너뛰고 첫 번째 아는 파일을 고른다", () => {
    expect(pickLaunchFile(["--flag", "C:\\note.txt", "C:\\a.cairn", "C:\\b.cairn"])?.path).toBe("C:\\a.cairn");
  });

  it("아무것도 없으면 null — 예시로 시작한다", () => {
    expect(pickLaunchFile([])).toBeNull();
    expect(pickLaunchFile(["", "C:\\a.cairn.bak1"])).toBeNull();
  });
});

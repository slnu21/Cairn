import { describe, expect, it } from "vitest";
import { describeLink, josa, LINK_TYPE_HINT, LINK_TYPE_LABEL, offeredLinkTypes } from "./labels";

describe("연결 유형 — 이름이 동작을 말한다 (이슈 #4)", () => {
  it("이름은 '선행이 ~해야 후행을 ~' 꼴 — 동시를 뜻하는 '같이' 를 쓰지 않는다", () => {
    expect(LINK_TYPE_LABEL).toEqual({ FS: "끝나야 시작", SS: "시작해야 시작", FF: "끝나야 끝남", SF: "시작해야 끝남" });
    for (const label of Object.values(LINK_TYPE_LABEL)) expect(label).not.toMatch(/같이/);
    for (const hint of Object.values(LINK_TYPE_HINT)) expect(hint).toMatch(/\S/);
  });

  it("새로 고를 때 SF 는 숨긴다 — 이미 SF 인 연결에서만 보인다", () => {
    expect(offeredLinkTypes("FS")).toEqual(["FS", "SS", "FF"]);
    expect(offeredLinkTypes("SS")).toEqual(["FS", "SS", "FF"]);
    expect(offeredLinkTypes("SF")).toEqual(["FS", "SS", "FF", "SF"]);
  });

  it("문장 — 유형마다 선행의 어느 끝이 후행의 어느 끝을 막는지", () => {
    expect(describeLink("업체 선정", "구매 품의", "FS", 0)).toBe("‘업체 선정’이 끝나야 ‘구매 품의’를 시작할 수 있습니다");
    expect(describeLink("설계", "시공", "SS", 0)).toBe("‘설계’가 시작해야 ‘시공’을 시작할 수 있습니다");
    expect(describeLink("개발", "문서화", "FF", 0)).toBe("‘개발’이 끝나야 ‘문서화’를 끝낼 수 있습니다");
    expect(describeLink("야간 근무", "주간 근무", "SF", 0)).toBe("‘야간 근무’가 시작해야 ‘주간 근무’를 끝낼 수 있습니다");
  });

  it("문장 — 간격은 '며칠 뒤에야' / '며칠 전부터'", () => {
    expect(describeLink("업체 선정", "구매 품의", "FS", 3)).toBe("‘업체 선정’이 끝나고 3일 뒤에야 ‘구매 품의’를 시작할 수 있습니다");
    expect(describeLink("설계", "시공", "SS", 5)).toBe("‘설계’가 시작하고 5일 뒤에야 ‘시공’을 시작할 수 있습니다");
    expect(describeLink("설계", "시공", "FS", -2)).toBe("‘설계’가 끝나기 2일 전부터 ‘시공’을 시작할 수 있습니다");
  });
});

describe("조사", () => {
  it("받침 유무로 고른다", () => {
    expect(josa("설계", "이", "가")).toBe("가");
    expect(josa("개발", "이", "가")).toBe("이");
    expect(josa("구매 품의", "을", "를")).toBe("를");
  });

  it("닫는 괄호는 건너뛰고 안쪽 글자로 본다", () => {
    expect(josa("FAT (업체 공장)", "을", "를")).toBe("을");
  });

  it("숫자는 읽는 소리로, 모르는 글자는 둘 다", () => {
    expect(josa("1차 시험 3", "이", "가")).toBe("이");
    expect(josa("단계 2", "이", "가")).toBe("가");
    expect(josa("단계 9", "을", "를")).toBe("를");
    expect(josa("SAT", "을", "를")).toBe("을(를)");
  });
});
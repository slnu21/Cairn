import { describe, expect, it } from "vitest";
import { parseRecent, pushRecent, RECENT_LIMIT, removeRecent, serializeRecent, type RecentEntry } from "./recent";

const entry = (path: string, openedAt = "2026-09-08"): RecentEntry => ({
  path,
  name: path.split("\\").pop() ?? path,
  openedAt,
});

describe("pushRecent", () => {
  it("맨 앞에 넣는다", () => {
    const list = pushRecent([entry("C:\\a.cairn")], entry("C:\\b.cairn"));
    expect(list.map((e) => e.path)).toEqual(["C:\\b.cairn", "C:\\a.cairn"]);
  });

  it("같은 파일을 두 줄로 남기지 않는다", () => {
    const list = pushRecent([entry("C:\\a.cairn"), entry("C:\\b.cairn")], entry("C:\\a.cairn", "2026-09-09"));
    expect(list.map((e) => e.path)).toEqual(["C:\\a.cairn", "C:\\b.cairn"]);
    expect(list[0].openedAt).toBe("2026-09-09");
  });

  it("Windows 경로는 대소문자를 구분하지 않는다", () => {
    const list = pushRecent([entry("C:\\Projects\\A.cairn")], entry("c:\\projects\\a.cairn"));
    expect(list).toHaveLength(1);
  });

  it("개수를 넘기지 않는다", () => {
    let list: RecentEntry[] = [];
    for (let i = 0; i < RECENT_LIMIT + 5; i++) list = pushRecent(list, entry(`C:\\p${i}.cairn`));
    expect(list).toHaveLength(RECENT_LIMIT);
    expect(list[0].path).toBe(`C:\\p${RECENT_LIMIT + 4}.cairn`);
  });

  it("원본 배열을 건드리지 않는다", () => {
    const original = [entry("C:\\a.cairn")];
    pushRecent(original, entry("C:\\b.cairn"));
    expect(original).toHaveLength(1);
  });
});

describe("removeRecent", () => {
  it("경로로 지운다", () => {
    const list = removeRecent([entry("C:\\a.cairn"), entry("C:\\b.cairn")], "c:\\A.cairn");
    expect(list.map((e) => e.path)).toEqual(["C:\\b.cairn"]);
  });
});

describe("parseRecent — 깨져 있어도 앱이 열려야 한다", () => {
  it("정상 목록을 읽는다", () => {
    const list = [entry("C:\\a.cairn")];
    expect(parseRecent(serializeRecent(list))).toEqual(list);
  });

  it("JSON 이 아니면 빈 목록", () => {
    expect(parseRecent("망가진 파일")).toEqual([]);
  });

  it("배열이 아니면 빈 목록", () => {
    expect(parseRecent('{"path":"C:\\\\a.cairn"}')).toEqual([]);
  });

  it("읽을 수 있는 항목만 남긴다", () => {
    const list = parseRecent('[{"path":"C:\\\\a.cairn"},{"nope":1},null,{"path":""}]');
    expect(list).toEqual([{ path: "C:\\a.cairn", name: "C:\\a.cairn", openedAt: "" }]);
  });

  it("저장된 목록이 길어도 잘라서 준다", () => {
    const many = Array.from({ length: 40 }, (_, i) => entry(`C:\\p${i}.cairn`));
    expect(parseRecent(JSON.stringify(many))).toHaveLength(RECENT_LIMIT);
  });
});

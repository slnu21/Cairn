import { describe, expect, it } from "vitest";
import {
  DASHBOARD_FILES_LIMIT,
  parseDashboardSources,
  serializeDashboardSources,
  type DashboardSources,
} from "./dashboardSources";

describe("현황판 읽는 곳 — 저장과 복원", () => {
  it("폴더는 왕복한다", () => {
    const s: DashboardSources = { kind: "folder", path: "D:\\프로젝트" };
    expect(parseDashboardSources(serializeDashboardSources(s))).toEqual(s);
  });

  it("파일 목록은 왕복한다", () => {
    const s: DashboardSources = { kind: "files", paths: ["C:\\a.cairn", "C:\\b.cairn"] };
    expect(parseDashboardSources(serializeDashboardSources(s))).toEqual(s);
  });

  it("없거나 깨져 있어도 던지지 않는다 — 편의 데이터 때문에 앱이 안 열리면 안 된다", () => {
    expect(parseDashboardSources(null)).toBeNull();
    expect(parseDashboardSources("")).toBeNull();
    expect(parseDashboardSources("{ 깨짐")).toBeNull();
    expect(parseDashboardSources("[]")).toBeNull();
    expect(parseDashboardSources('{"kind":"folder"}')).toBeNull();
    expect(parseDashboardSources('{"kind":"folder","path":""}')).toBeNull();
    expect(parseDashboardSources('{"kind":"files","paths":"C:\\\\a"}')).toBeNull();
    expect(parseDashboardSources('{"kind":"what","path":"x"}')).toBeNull();
  });

  it("파일 목록에서 문자열이 아닌 것은 걷어내고, 하나도 안 남으면 없는 것으로 본다", () => {
    expect(parseDashboardSources('{"kind":"files","paths":[1, null, "C:\\\\a.cairn", ""]}')).toEqual({
      kind: "files",
      paths: ["C:\\a.cairn"],
    });
    expect(parseDashboardSources('{"kind":"files","paths":[1, null]}')).toBeNull();
  });

  it("파일 목록 상한을 넘기지 않는다", () => {
    const paths = Array.from({ length: DASHBOARD_FILES_LIMIT + 10 }, (_, i) => `C:\\p${i}.cairn`);
    const back = parseDashboardSources(JSON.stringify({ kind: "files", paths }));
    expect(back?.kind).toBe("files");
    expect(back?.kind === "files" && back.paths).toHaveLength(DASHBOARD_FILES_LIMIT);
  });
});

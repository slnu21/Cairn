/**
 * `agent/cairn/reference/` 는 에이전트가 읽는 참고 자료다. 코드와 어긋나면 에이전트가 틀린 id 로 파일을 만든다 —
 * 그래서 생성물은 생성기와, 예시는 검증기와 같은지 여기서 못 박는다.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { BUILT_IN_TEMPLATES } from "../app/core/templates";
import { parseDoc } from "../app/io/serialize";
import { templatesMarkdown } from "./run";

const REFERENCE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "agent", "cairn", "reference");
const read = (name: string) => readFileSync(join(REFERENCE, name), "utf8").replace(/\r\n/g, "\n");

describe("agent/cairn/reference", () => {
  it("templates.md 는 `cairn templates --md` 와 같다 — 다르면 다시 생성할 것", () => {
    expect(read("templates.md")).toBe(templatesMarkdown(BUILT_IN_TEMPLATES));
  });

  it("example.cairn 은 검증을 통과하고, 가이드가 말하는 형태를 실제로 담고 있다", () => {
    const doc = parseDoc(read("example.cairn"));
    expect(doc.activities.some((a) => a.kind === "gate")).toBe(true);
    expect(doc.activities.some((a) => a.kind === "milestone")).toBe(true);
    expect(doc.activities.some((a) => a.adoption === "na" && a.naReason)).toBe(true);
    expect(doc.activities.some((a) => a.basis === "calendardays")).toBe(true);
  });

  it("format.md 는 다섯 단계 색을 정확히 적고 있다", () => {
    const md = read("format.md");
    for (const color of ["#2B5FA8", "#B5761E", "#3E9E63", "#8E2547", "#6B4FB0"]) expect(md).toContain(color);
  });

  it("SKILL.md 는 프론트매터와 '결정은 사람이 한다' 원칙을 갖고 있다", () => {
    // autocrlf 체크아웃이면 CRLF 다 — 프론트매터 판정도 줄바꿈을 고른 뒤에 (워크트리 새 파일은 LF 라 거기서만 통과했다)
    const skill = readFileSync(join(REFERENCE, "..", "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
    expect(skill.startsWith("---\nname: cairn\n")).toBe(true);
    expect(skill).toMatch(/결정은 사람이 한다/);
    expect(skill).toMatch(/English summary/);
  });
});

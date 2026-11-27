import { describe, expect, it } from "vitest";
import { addLink } from "./edit";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { choseong, isChoseongQuery, linkCandidates, matchName } from "./search";
import { schedule } from "./schedule";

describe("초성", () => {
  it("음절은 초성으로, 나머지는 그대로 — 길이가 같다", () => {
    expect(choseong("견적 요청·접수")).toBe("ㄱㅈ ㅇㅊ·ㅈㅅ");
    expect(choseong("FAT (업체)")).toBe("FAT (ㅇㅊ)");
  });

  it("자음만 친 것만 초성 검색이다", () => {
    expect(isChoseongQuery("ㄱㅈ")).toBe(true);
    expect(isChoseongQuery("견ㅈ")).toBe(false);
  });
});

describe("matchName", () => {
  it("부분 일치 자리를 돌려준다", () => {
    expect(matchName("구매 품의·계약", "품의")).toEqual({ start: 3, length: 2 });
  });
  it("영문은 대소문자를 가리지 않는다", () => {
    expect(matchName("FAT (업체 공장)", "fat")).toEqual({ start: 0, length: 3 });
  });
  it("초성으로 찾는다", () => {
    expect(matchName("견적 요청·접수", "ㅇㅊ")).toEqual({ start: 3, length: 2 });
  });
  it("없으면 null, 빈 검색어는 맞는다", () => {
    expect(matchName("장비 제작", "설계")).toBeNull();
    expect(matchName("장비 제작", " ")).toEqual({ start: 0, length: 0 });
  });
});

describe("linkCandidates", () => {
  const doc = EQUIPMENT_INTRO_DOC;
  const result = schedule(doc);
  const target = doc.activities.find((a) => doc.links.some((l) => l.to === a.id))!;

  it("자기 자신과 이미 이어진 활동은 뺀다", () => {
    const linked = new Set(doc.links.filter((l) => l.to === target.id || l.from === target.id).flatMap((l) => [l.from, l.to]));
    const ids = linkCandidates(doc, result, target.id, "", 100).map((c) => c.id);
    expect(ids).not.toContain(target.id);
    for (const id of ids) expect(linked.has(id)).toBe(false);
  });

  it("검색어가 없으면 날짜가 가까운 순이다", () => {
    const list = linkCandidates(doc, result, target.id, "", 100).filter((c) => c.es);
    const anchor = result.byId[target.id].es;
    const dist = list.map((c) => Math.abs(Date.parse(c.es!) - Date.parse(anchor)));
    expect([...dist].sort((a, b) => a - b)).toEqual(dist);
  });

  it("이름 앞에서 맞은 것이 먼저 온다", () => {
    const list = linkCandidates(doc, result, target.id, "검", 100);
    const firstNonPrefix = list.findIndex((c) => c.match.start !== 0);
    const lastPrefix = list.map((c) => c.match.start === 0).lastIndexOf(true);
    if (firstNonPrefix >= 0 && lastPrefix >= 0) expect(lastPrefix).toBeLessThan(firstNonPrefix);
  });

  it("새로 이으면 후보에서 빠진다", () => {
    const other = linkCandidates(doc, result, target.id, "", 1)[0];
    const next = addLink(doc, { from: other.id, to: target.id });
    expect(linkCandidates(next, schedule(next), target.id, "", 100).map((c) => c.id)).not.toContain(other.id);
  });

  it("개수를 자른다", () => {
    expect(linkCandidates(doc, result, target.id, "", 3)).toHaveLength(3);
  });
});

import { describe, expect, it } from "vitest";
import { DecisionError } from "./decisions";
import { validate } from "./doc";
import { addChain, CHAIN_ANCHOR, chainPredecessors } from "./edit";
import { schedule } from "./schedule";
import { blankProject } from "./template";

const blank = blankProject({ name: "빈 프로젝트", start: "2026-09-07" });

describe("chainPredecessors — Enter 로 쌓은 순서를 연결로", () => {
  it("보통 줄은 바로 위 줄 뒤에 붙는다", () => {
    expect(chainPredecessors([{}, {}, {}], true)).toEqual([[CHAIN_ANCHOR], [0], [1]]);
  });

  it("기준 활동이 없으면 첫 줄은 선행이 없다", () => {
    expect(chainPredecessors([{}, {}], false)).toEqual([[], [0]]);
  });

  it("나란히 줄은 위 줄과 같은 선행을 갖고, 다음 보통 줄은 둘 다 끝나야 시작한다", () => {
    expect(chainPredecessors([{}, { parallel: true }, {}], true)).toEqual([[CHAIN_ANCHOR], [CHAIN_ANCHOR], [0, 1]]);
  });

  it("나란히가 셋이어도 같은 선행 하나를 나눠 갖는다", () => {
    expect(chainPredecessors([{}, {}, { parallel: true }, { parallel: true }, {}], false)).toEqual([
      [],
      [0],
      [0],
      [0],
      [1, 2, 3],
    ]);
  });

  it("첫 줄의 나란히는 뜻이 없어 보통 줄로 친다", () => {
    expect(chainPredecessors([{ parallel: true }, {}], true)).toEqual([[CHAIN_ANCHOR], [0]]);
  });
});

describe("addChain", () => {
  it("활동과 연결을 한 번에 만든다", () => {
    const first = blankProject({ name: "x", start: "2026-09-07" });
    const { doc: withAnchor, ids: [anchor] } = addChain(first, { phaseId: "P1", rows: [{ name: "착수" }] });
    const { doc, ids } = addChain(withAnchor, {
      phaseId: "P1",
      after: anchor,
      rows: [{ name: "견적 요청", duration: 5 }, { name: "기술 검토", duration: 3, parallel: true }, { name: "업체 선정", duration: 2 }, { name: "" }],
    });
    expect(ids).toHaveLength(3); // 빈 줄은 없는 줄
    expect(() => validate(doc)).not.toThrow();
    const pairs = doc.links.map((l) => [l.from, l.to]);
    expect(pairs).toContainEqual([anchor, ids[0]]);
    expect(pairs).toContainEqual([anchor, ids[1]]);
    expect(pairs).toContainEqual([ids[0], ids[2]]);
    expect(pairs).toContainEqual([ids[1], ids[2]]);
    const s = schedule(doc).byId;
    expect(s[ids[2]].es > s[ids[0]].ef).toBe(true);
  });

  it("기간 단위(달력일)를 그대로 넣는다", () => {
    const { doc, ids } = addChain(blank, { phaseId: "P1", rows: [{ name: "장비 제작", duration: 42, basis: "calendardays" }] });
    const a = doc.activities.find((x) => x.id === ids[0])!;
    expect([a.duration, a.basis]).toEqual([42, "calendardays"]);
  });

  it("이름이 하나도 없으면 거절한다", () => {
    expect(() => addChain(blank, { phaseId: "P1", rows: [{ name: "  " }] })).toThrow(DecisionError);
  });

  it("음수·소수 기간은 거절한다", () => {
    expect(() => addChain(blank, { phaseId: "P1", rows: [{ name: "a", duration: -1 }] })).toThrow(DecisionError);
    expect(() => addChain(blank, { phaseId: "P1", rows: [{ name: "a", duration: 1.5 }] })).toThrow(DecisionError);
  });

  it("없는 기준 활동은 거절한다", () => {
    expect(() => addChain(blank, { phaseId: "P1", after: "NOPE", rows: [{ name: "a" }] })).toThrow(DecisionError);
  });

  it("원본은 건드리지 않는다", () => {
    const before = JSON.stringify(blank);
    addChain(blank, { phaseId: "P1", rows: [{ name: "a" }, { name: "b" }] });
    expect(JSON.stringify(blank)).toBe(before);
  });
});

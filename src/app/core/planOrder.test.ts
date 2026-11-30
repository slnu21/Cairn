import { describe, expect, it } from "vitest";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { planGroups, planOrder } from "./planOrder";
import { schedule } from "./schedule";

const doc = EQUIPMENT_INTRO_DOC;
const result = schedule(doc, { today: "2026-11-30" });
const phaseOf = (id: string) => doc.activities.find((a) => a.id === id)!.phaseId;
const phaseRank = new Map(doc.phases.map((p) => [p.id, p.order]));

describe("사람이 읽는 순서 — 단계 → 시작일", () => {
  it("일정이 있는 활동을 하나도 빼거나 겹치지 않는다", () => {
    const ids = planOrder(doc, result);
    expect([...ids].sort()).toEqual([...result.order].sort());
  });

  it("단계가 뒤섞이지 않는다 — 단계 순서대로 묶인다", () => {
    const ranks = planOrder(doc, result).map((id) => phaseRank.get(phaseOf(id))!);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it("단계 안에서는 시작일 → 종료일 순", () => {
    for (const g of planGroups(doc, result)) {
      const keys = g.ids.map((id) => `${result.byId[id].es} ${result.byId[id].ef}`);
      expect(keys).toEqual([...keys].sort());
    }
  });

  it("위상 순서만 쓰면 날짜가 뒤집히던 예시가 바로잡힌다", () => {
    // 예시 1단계: 위상 순서로는 기술 조사(늦게 시작)가 검사 요구사항 정의(먼저 시작)보다 앞에 왔다
    const p1 = planGroups(doc, result)[0].ids.map((id) => doc.activities.find((a) => a.id === id)!.name);
    expect(p1.indexOf("검사 요구사항 정의")).toBeLessThan(p1.indexOf("기술 조사·벤치마킹"));
  });

  it("시작·종료가 같으면 선행이 먼저 — 위상 순서로 가른다", () => {
    const topo = new Map(result.order.map((id, i) => [id, i]));
    const ids = planOrder(doc, result);
    for (let i = 1; i < ids.length; i++) {
      const a = result.byId[ids[i - 1]];
      const b = result.byId[ids[i]];
      if (phaseOf(ids[i - 1]) === phaseOf(ids[i]) && a.es === b.es && a.ef === b.ef) {
        expect(topo.get(ids[i - 1])!).toBeLessThan(topo.get(ids[i])!);
      }
    }
  });

  it("빈 단계는 묶음에 없다", () => {
    expect(planGroups(doc, result).every((g) => g.ids.length > 0)).toBe(true);
  });
});

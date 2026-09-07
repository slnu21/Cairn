import { describe, expect, it } from "vitest";
import { createScale, monthTicks, padDomain, weekTicks, ZOOM_LEVELS } from "./scale";

describe("createScale", () => {
  const scale = createScale("2026-07-01", "2026-07-31", 10);

  it("기준일이 0이다", () => {
    expect(scale.x("2026-07-01")).toBe(0);
    expect(scale.x("2026-07-11")).toBe(100);
  });

  it("기준일 앞은 음수다", () => {
    expect(scale.x("2026-06-29")).toBe(-20);
  });

  it("구간 폭은 양끝을 포함한다 — 하루짜리도 하루만큼 넓다", () => {
    expect(scale.span("2026-07-01", "2026-07-01")).toBe(10);
    expect(scale.span("2026-07-01", "2026-07-05")).toBe(50);
  });

  it("전체 폭도 양끝을 포함한다", () => {
    expect(scale.width).toBe(310); // 7/1~7/31 = 31일
  });

  it("배율이 0 이하면 던진다", () => {
    expect(() => createScale("2026-07-01", "2026-07-31", 0)).toThrow(RangeError);
    expect(() => createScale("2026-07-01", "2026-07-31", -1)).toThrow(RangeError);
  });
});

describe("padDomain", () => {
  it("앞뒤로 여백을 둔다", () => {
    expect(padDomain("2026-07-06", "2027-01-22")).toEqual({
      start: "2026-06-29",
      end: "2027-01-29",
    });
  });
});

describe("monthTicks", () => {
  it("월 첫날마다 눈금을 놓는다", () => {
    const ticks = monthTicks(createScale("2026-07-06", "2026-10-03", 8));
    expect(ticks.map((t) => t.date)).toEqual([
      "2026-07-01",
      "2026-08-01",
      "2026-09-01",
      "2026-10-01",
    ]);
  });

  it("기준일보다 앞선 첫 눈금은 x가 음수다", () => {
    const ticks = monthTicks(createScale("2026-07-06", "2026-08-10", 8));
    expect(ticks[0].x).toBe(-40); // 7/1 은 7/6 보다 5일 앞
  });

  it("1월에는 연도를 붙인다 — 연이 바뀐 걸 놓치면 일정을 오독한다", () => {
    const ticks = monthTicks(createScale("2026-12-01", "2027-02-15", 8));
    expect(ticks.map((t) => t.label)).toEqual(["12월", "2027년 1월", "2월"]);
  });
});

describe("weekTicks", () => {
  it("기준일부터 7일 간격이다", () => {
    const ticks = weekTicks(createScale("2026-07-06", "2026-07-27", 10));
    expect(ticks).toEqual([0, 70, 140, 210]);
  });
});

describe("ZOOM_LEVELS", () => {
  it("월 → 주 → 일 순으로 촘촘해진다", () => {
    const px = ZOOM_LEVELS.map((z) => z.pxPerDay);
    expect(px).toEqual([...px].sort((a, b) => a - b));
    expect(ZOOM_LEVELS.map((z) => z.id)).toEqual(["month", "week", "day"]);
  });
});

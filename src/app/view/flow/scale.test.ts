import { describe, expect, it } from "vitest";
import { anchorScroll, createScale, FIT_MAX_PX_PER_DAY, fitPxPerDay, MAX_PX_PER_DAY, MIN_PX_PER_DAY, monthTicks, padDomain, presetFor, viewCenter, weekTicks, wheelZoom, ZOOM_LEVELS } from "./scale";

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

describe("휠 확대", () => {
  it("위로 굴리면 커지고 아래로 굴리면 작아진다", () => {
    expect(wheelZoom(8, -100)).toBeGreaterThan(8);
    expect(wheelZoom(8, 100)).toBeLessThan(8);
  });

  it("같은 만큼 올렸다 내리면 거의 제자리다", () => {
    expect(wheelZoom(wheelZoom(8, -100), 100)).toBeCloseTo(8, 1);
  });

  it("한계 밖으로 나가지 않는다", () => {
    expect(wheelZoom(MAX_PX_PER_DAY, -10_000)).toBe(MAX_PX_PER_DAY);
    expect(wheelZoom(MIN_PX_PER_DAY, 10_000)).toBe(MIN_PX_PER_DAY);
  });

  it("포인터 아래 날짜가 제자리에 머문다", () => {
    // 거터 136, 스크롤 400, 포인터 300 → 그림 x 564 = 70.5일(배율 8). 배율 16이면 그 날은 x 1128.
    const next = anchorScroll(400, 300, 136, 8, 16);
    expect(next + 300 - 136).toBe(1128);
  });

  it("포인터가 거터 위면 그림 왼쪽 끝이 기준이다", () => {
    expect(anchorScroll(0, 10, 136, 16, 2)).toBe(0);
    expect(anchorScroll(160, 10, 136, 16, 8)).toBe(80);
  });

  it("미리 정한 단계와 같을 때만 그 단계로 본다", () => {
    expect(presetFor(8)?.id).toBe("week");
    expect(presetFor(9.3)).toBeUndefined();
  });
});

describe("viewCenter", () => {
  it("거터를 뺀 그림 영역의 가운데", () => {
    expect(viewCenter(1136, 136)).toBe(636);
  });
  it("거터보다 좁으면 그림의 왼쪽 끝", () => {
    expect(viewCenter(100, 136)).toBe(136);
  });
  it("가운데를 축으로 배율을 바꾸면 가운데 날짜가 제자리에 머문다", () => {
    const offset = 136;
    const center = viewCenter(1136, offset);
    const before = 400 + center - offset; // 가운데에 있는 그림 x
    const after = anchorScroll(400, center, offset, 8, 12);
    expect(after + center - offset).toBeCloseTo((before * 12) / 8, 6);
  });
});

describe("그림 배율 — 전체 기간이 정해진 폭에", () => {
  it("기간 × 배율 ≈ 목표 폭", () => {
    expect(fitPxPerDay(200, 2000)).toBe(10);
    expect(fitPxPerDay(400, 2000)).toBe(5);
  });

  it("짧으면 상한, 아주 길면 하한에서 멈춘다", () => {
    expect(fitPxPerDay(30, 2000)).toBe(FIT_MAX_PX_PER_DAY);
    expect(fitPxPerDay(5000, 2000)).toBe(MIN_PX_PER_DAY);
    expect(fitPxPerDay(0, 2000)).toBe(FIT_MAX_PX_PER_DAY);
  });
});
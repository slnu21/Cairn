import { describe, expect, it } from "vitest";
import {
  addDays,
  compareDates,
  diffDays,
  formatShort,
  fromEpochDay,
  isPlainDate,
  maxDate,
  minDate,
  toEpochDay,
  todayLocal,
  weekdayIndex,
} from "./date";

describe("isPlainDate", () => {
  it("형식이 맞고 실재하는 날짜만 통과시킨다", () => {
    expect(isPlainDate("2026-09-07")).toBe(true);
    expect(isPlainDate("2024-02-29")).toBe(true); // 윤년
  });

  it("형식은 맞지만 없는 날짜를 거른다", () => {
    expect(isPlainDate("2026-02-30")).toBe(false);
    expect(isPlainDate("2026-13-01")).toBe(false);
    expect(isPlainDate("2025-02-29")).toBe(false); // 평년
  });

  it("형식이 어긋나면 거른다", () => {
    expect(isPlainDate("2026-9-7")).toBe(false);
    expect(isPlainDate("20260907")).toBe(false);
    expect(isPlainDate("")).toBe(false);
    expect(isPlainDate(20260907)).toBe(false);
    expect(isPlainDate(null)).toBe(false);
  });
});

describe("epoch day 왕복", () => {
  it("기준일이 0이다", () => {
    expect(toEpochDay("1970-01-01")).toBe(0);
    expect(fromEpochDay(0)).toBe("1970-01-01");
  });

  it("왕복해도 같은 문자열이다", () => {
    for (const d of ["2026-01-01", "2026-02-28", "2024-02-29", "2026-12-31", "2027-01-01"]) {
      expect(fromEpochDay(toEpochDay(d))).toBe(d);
    }
  });

  it("형식이 아니면 던진다", () => {
    expect(() => toEpochDay("어제")).toThrow(RangeError);
  });
});

describe("addDays / diffDays", () => {
  it("월 경계를 넘는다", () => {
    expect(addDays("2026-08-31", 1)).toBe("2026-09-01");
    expect(addDays("2026-09-01", -1)).toBe("2026-08-31");
  });

  it("연 경계를 넘는다", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("윤일을 지난다", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
  });

  it("diffDays는 to - from 이다", () => {
    expect(diffDays("2026-09-07", "2026-09-25")).toBe(18);
    expect(diffDays("2026-09-25", "2026-09-07")).toBe(-18);
    expect(diffDays("2026-09-07", "2026-09-07")).toBe(0);
  });

  it("서머타임이 있는 시간대에서도 하루는 하루다", () => {
    // 로컬 시간대와 무관하게 UTC 기준으로만 계산하므로 3월 DST 전환 주에도 어긋나지 않는다
    expect(diffDays("2026-03-07", "2026-03-14")).toBe(7);
    expect(addDays("2026-03-07", 7)).toBe("2026-03-14");
  });
});

describe("compareDates / minDate / maxDate", () => {
  it("문자열 비교가 곧 날짜 순서다", () => {
    expect(compareDates("2026-09-07", "2026-09-25")).toBe(-1);
    expect(compareDates("2026-09-25", "2026-09-07")).toBe(1);
    expect(compareDates("2026-09-07", "2026-09-07")).toBe(0);
  });

  it("정렬 비교자로 쓸 수 있다", () => {
    const sorted = ["2026-12-31", "2026-01-05", "2026-09-07"].sort(compareDates);
    expect(sorted).toEqual(["2026-01-05", "2026-09-07", "2026-12-31"]);
  });

  it("min/max", () => {
    expect(minDate("2026-09-07", "2026-01-05", "2026-12-31")).toBe("2026-01-05");
    expect(maxDate("2026-09-07", "2026-01-05", "2026-12-31")).toBe("2026-12-31");
    expect(() => minDate()).toThrow(RangeError);
  });
});

describe("weekdayIndex", () => {
  it("0=월 … 6=일", () => {
    // 2026-09-07은 월요일
    expect(weekdayIndex("2026-09-07")).toBe(0);
    expect(weekdayIndex("2026-09-11")).toBe(4); // 금
    expect(weekdayIndex("2026-09-12")).toBe(5); // 토
    expect(weekdayIndex("2026-09-13")).toBe(6); // 일
  });
});

describe("formatShort", () => {
  it("앞의 0을 뗀다", () => {
    expect(formatShort("2026-09-07")).toBe("9/7");
    expect(formatShort("2026-12-31")).toBe("12/31");
  });
});

describe("todayLocal", () => {
  it("로컬 달력 기준으로 읽는다", () => {
    // 로컬 23:30 — UTC로 바꾸면 날짜가 달라질 수 있는 시각이지만 로컬 기준을 지켜야 한다
    const now = new Date(2026, 8, 7, 23, 30);
    expect(todayLocal(now)).toBe("2026-09-07");
  });
});

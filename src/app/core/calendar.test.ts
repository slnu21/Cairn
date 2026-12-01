import { describe, expect, it } from "vitest";
import { addDays, compareDates } from "./date";
import {
  advanceWorkdays,
  durationBetween,
  finishOf,
  isWorkday,
  KR_FIVE_DAY,
  nextWorkday,
  prevWorkday,
  retreatWorkdays,
  startOf,
  type WorkCalendar,
  workdaysBetween,
  workdaySlack,
} from "./calendar";

// 2026-09-07(월) ~ 09-13(일) 이 기준 주다.
const cal = KR_FIVE_DAY;

const withHolidays: WorkCalendar = {
  id: "kr-with-chuseok",
  weekMask: "1111100",
  // 2026 추석 연휴 가정 (9/24 목 ~ 9/25 금)
  holidays: ["2026-09-24", "2026-09-25"],
};

describe("isWorkday", () => {
  it("주말을 제외한다", () => {
    expect(isWorkday(cal, "2026-09-11")).toBe(true); // 금
    expect(isWorkday(cal, "2026-09-12")).toBe(false); // 토
    expect(isWorkday(cal, "2026-09-13")).toBe(false); // 일
  });

  it("휴일을 제외한다", () => {
    expect(isWorkday(cal, "2026-09-24")).toBe(true);
    expect(isWorkday(withHolidays, "2026-09-24")).toBe(false);
  });

  it("주간 마스크를 따른다", () => {
    const sixDay: WorkCalendar = { id: "six", weekMask: "1111110", holidays: [] };
    expect(isWorkday(sixDay, "2026-09-12")).toBe(true); // 토
    expect(isWorkday(sixDay, "2026-09-13")).toBe(false); // 일
  });
});

describe("nextWorkday / prevWorkday", () => {
  it("근무일이면 그대로 둔다", () => {
    expect(nextWorkday(cal, "2026-09-07")).toBe("2026-09-07");
    expect(prevWorkday(cal, "2026-09-07")).toBe("2026-09-07");
  });

  it("주말이면 밀거나 당긴다", () => {
    expect(nextWorkday(cal, "2026-09-12")).toBe("2026-09-14"); // 토 → 월
    expect(prevWorkday(cal, "2026-09-12")).toBe("2026-09-11"); // 토 → 금
  });

  it("휴일이 주말에 붙으면 그만큼 더 건너뛴다", () => {
    // 9/24(목)·9/25(금)이 휴일 → 9/23(수) 다음 근무일은 9/28(월)
    expect(nextWorkday(withHolidays, "2026-09-24")).toBe("2026-09-28");
  });

  it("근무일이 하나도 없으면 던진다", () => {
    const never: WorkCalendar = { id: "never", weekMask: "0000000", holidays: [] };
    expect(() => nextWorkday(never, "2026-09-07")).toThrow(RangeError);
  });
});

describe("advanceWorkdays / retreatWorkdays", () => {
  it("steps=0은 근무일로 스냅만 한다", () => {
    expect(advanceWorkdays(cal, "2026-09-12", 0)).toBe("2026-09-14");
    expect(retreatWorkdays(cal, "2026-09-12", 0)).toBe("2026-09-11");
  });

  it("주말을 건너뛰며 센다", () => {
    // 월요일에서 5 근무일 앞 = 다음 주 월요일
    expect(advanceWorkdays(cal, "2026-09-07", 5)).toBe("2026-09-14");
    expect(retreatWorkdays(cal, "2026-09-14", 5)).toBe("2026-09-07");
  });

  it("휴일도 건너뛴다", () => {
    // 9/23(수)에서 1 근무일 앞: 9/24·9/25가 휴일이므로 9/28(월)
    expect(advanceWorkdays(withHolidays, "2026-09-23", 1)).toBe("2026-09-28");
  });

  it("음수/소수는 던진다", () => {
    expect(() => advanceWorkdays(cal, "2026-09-07", -1)).toThrow(RangeError);
    expect(() => retreatWorkdays(cal, "2026-09-07", 1.5)).toThrow(RangeError);
  });
});

describe("workdaysBetween", () => {
  it("양끝을 포함해 센다", () => {
    expect(workdaysBetween(cal, "2026-09-07", "2026-09-07")).toBe(1);
    expect(workdaysBetween(cal, "2026-09-07", "2026-09-11")).toBe(5);
    expect(workdaysBetween(cal, "2026-09-07", "2026-09-13")).toBe(5); // 주말 제외
    expect(workdaysBetween(cal, "2026-09-07", "2026-09-14")).toBe(6);
  });

  it("순서가 뒤집히면 0", () => {
    expect(workdaysBetween(cal, "2026-09-14", "2026-09-07")).toBe(0);
  });

  it("하루씩 센 값과 같다 — 주 패턴·휴일(주말에 걸친 것·중복·형식 틀린 것 포함)·연도 경계 (이슈 #6)", () => {
    const naive = (c: WorkCalendar, from: string, to: string) => {
      let n = 0;
      for (let d = from; compareDates(d, to) <= 0; d = addDays(d, 1)) if (isWorkday(c, d)) n++;
      return n;
    };
    const cals: WorkCalendar[] = [
      cal,
      withHolidays,
      { id: "six", weekMask: "1111110", holidays: ["2026-12-25", "2026-12-26", "2026-12-27", "2027-01-01", "2027-01-01"] },
      { id: "odd", weekMask: "1010101", holidays: ["2026-02-30", "nope", "2025-12-31", "2026-01-05"] },
      { id: "none", weekMask: "0000000", holidays: [] },
    ];
    // 고정 시드 — 실패하면 같은 값으로 다시 돈다
    let seed = 42;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % n);
    for (const c of cals) {
      for (let i = 0; i < 200; i++) {
        const from = addDays("2025-11-01", rand(500));
        const to = addDays(from, rand(120) - 5);
        expect(workdaysBetween(c, from, to), `${c.id} ${from}~${to}`).toBe(compareDates(from, to) > 0 ? 0 : naive(c, from, to));
      }
    }
  });
});

describe("workdaySlack", () => {
  it("같은 날이면 여유가 없다", () => {
    expect(workdaySlack(cal, "2026-09-07", "2026-09-07")).toBe(0);
  });

  it("늦출 수 있는 근무일 수를 센다", () => {
    // 월요일에 시작할 수 있는데 금요일까지 미룰 수 있으면 여유 4일
    expect(workdaySlack(cal, "2026-09-07", "2026-09-11")).toBe(4);
    // 주말은 여유가 아니다 — 월→다음 주 월은 5일
    expect(workdaySlack(cal, "2026-09-07", "2026-09-14")).toBe(5);
  });

  it("이미 늦었으면 음수", () => {
    expect(workdaySlack(cal, "2026-09-14", "2026-09-07")).toBe(-5);
  });
});

describe("finishOf / startOf", () => {
  it("기간은 착수일을 1일째로 세는 포함 계산이다", () => {
    expect(finishOf(cal, "2026-09-07", 1, "workdays")).toBe("2026-09-07");
    expect(finishOf(cal, "2026-09-07", 5, "workdays")).toBe("2026-09-11");
  });

  it("근무일 기준은 주말을 건너뛴다", () => {
    // 5일짜리를 목요일에 시작하면 다음 주 수요일에 끝난다
    expect(finishOf(cal, "2026-09-10", 5, "workdays")).toBe("2026-09-16");
  });

  it("달력일 기준은 주말에도 흐른다 — 외부 리드타임이 이쪽이다", () => {
    // 6주(42일) 제작을 10/12(월)에 시작하면 11/22(일)에 끝난다
    expect(finishOf(cal, "2026-10-12", 42, "calendardays")).toBe("2026-11-22");
    // 같은 42를 근무일로 세면 12/8 — 2주 넘게 낙관적이 된다
    expect(finishOf(cal, "2026-10-12", 42, "workdays")).toBe("2026-12-08");
  });

  it("startOf는 finishOf의 역이다", () => {
    for (const [start, duration, basis] of [
      ["2026-09-07", 5, "workdays"],
      ["2026-09-10", 12, "workdays"],
      ["2026-10-12", 42, "calendardays"],
    ] as const) {
      expect(startOf(cal, finishOf(cal, start, duration, basis), duration, basis)).toBe(start);
    }
  });

  it("기간 0(마일스톤)은 착수일이 곧 종료일", () => {
    expect(finishOf(cal, "2026-09-07", 0, "workdays")).toBe("2026-09-07");
    expect(startOf(cal, "2026-09-07", 0, "workdays")).toBe("2026-09-07");
  });
});

describe("durationBetween — finishOf 의 역", () => {
  it("근무일 기준: finishOf 로 돌아온다", () => {
    for (const d of [1, 2, 5, 10, 42]) {
      const finish = finishOf(KR_FIVE_DAY, "2026-07-06", d, "workdays");
      expect(durationBetween(KR_FIVE_DAY, "2026-07-06", finish, "workdays")).toBe(d);
    }
  });

  it("달력일 기준: finishOf 로 돌아온다", () => {
    for (const d of [1, 3, 14, 42]) {
      const finish = finishOf(KR_FIVE_DAY, "2026-07-06", d, "calendardays");
      expect(durationBetween(KR_FIVE_DAY, "2026-07-06", finish, "calendardays")).toBe(d);
    }
  });

  it("주말을 지나도 근무일만 센다 — dx/pxPerDay 로 어림하면 여기서 어긋난다", () => {
    // 2026-07-06(월) ~ 2026-07-17(금) = 달력 12일, 근무일 10일
    expect(durationBetween(KR_FIVE_DAY, "2026-07-06", "2026-07-17", "workdays")).toBe(10);
    expect(durationBetween(KR_FIVE_DAY, "2026-07-06", "2026-07-17", "calendardays")).toBe(12);
  });

  it("휴일을 뺀다", () => {
    const cal = { id: "h", weekMask: "1111100", holidays: ["2026-07-08" as const] };
    expect(durationBetween(cal, "2026-07-06", "2026-07-10", "workdays")).toBe(4);
  });

  it("종료가 착수보다 앞이면 0 — 마일스톤으로 접는다", () => {
    expect(durationBetween(KR_FIVE_DAY, "2026-07-10", "2026-07-06", "workdays")).toBe(0);
    expect(durationBetween(KR_FIVE_DAY, "2026-07-10", "2026-07-06", "calendardays")).toBe(0);
  });

  it("같은 날이면 1일이다", () => {
    expect(durationBetween(KR_FIVE_DAY, "2026-07-06", "2026-07-06", "workdays")).toBe(1);
    expect(durationBetween(KR_FIVE_DAY, "2026-07-06", "2026-07-06", "calendardays")).toBe(1);
  });
});

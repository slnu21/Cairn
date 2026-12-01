/**
 * 근무일 캘린더. 주간 근무 패턴 + 휴일 목록으로 "이 날 일을 하는가"를 답하고,
 * 근무일 단위 가감산을 제공한다.
 *
 * 캘린더는 **불변으로 다룬다** — 휴일 조회를 Set으로 메모하므로 `holidays` 배열을
 * 제자리에서 고치면 캐시가 어긋난다. 바꿀 때는 새 객체를 만든다.
 */

import { addDays, compareDates, diffDays as daysBetween, isPlainDate, type PlainDate, toEpochDay, weekdayIndex } from "./date";

/**
 * 기간을 세는 단위.
 * - `workdays` — 근무일만 센다. 사내 작업의 기본값.
 * - `calendardays` — 달력일을 센다. **외부 리드타임은 반드시 이쪽이다.**
 *   업체 제작 6주는 주말에도 흐른다. 근무일로 세면 일정이 2주 낙관적으로 나온다.
 */
export type DurationBasis = "workdays" | "calendardays";

export interface WorkCalendar {
  id: string;
  /** 7자. 인덱스 0=월 … 6=일. `'1'`이 근무일. 예: 주5일 = `"1111100"`. */
  weekMask: string;
  /** 근무일에서 빼는 날. 공휴일·회사 휴무일. 순서는 상관없다. */
  holidays: PlainDate[];
}

export const KR_FIVE_DAY: WorkCalendar = {
  id: "kr-5day",
  weekMask: "1111100",
  holidays: [],
};

/** 근무일을 하나도 찾지 못하고 헤매는 것을 막는 상한. 약 11년치. */
const MAX_SCAN_DAYS = 4000;

const holidayCache = new WeakMap<WorkCalendar, Set<PlainDate>>();

function holidaysOf(cal: WorkCalendar): Set<PlainDate> {
  let set = holidayCache.get(cal);
  if (!set) {
    set = new Set(cal.holidays);
    holidayCache.set(cal, set);
  }
  return set;
}

export function isWorkday(cal: WorkCalendar, date: PlainDate): boolean {
  if (cal.weekMask[weekdayIndex(date)] !== "1") return false;
  return !holidaysOf(cal).has(date);
}

function scan(cal: WorkCalendar, from: PlainDate, step: 1 | -1): PlainDate {
  let cursor = from;
  for (let i = 0; i < MAX_SCAN_DAYS; i++) {
    if (isWorkday(cal, cursor)) return cursor;
    cursor = addDays(cursor, step);
  }
  throw new RangeError(
    `${MAX_SCAN_DAYS}일을 훑어도 근무일이 없다 — 캘린더 '${cal.id}'의 weekMask/휴일 설정을 확인할 것`,
  );
}

/** `date` 포함, 앞으로 가장 가까운 근무일. `date`가 근무일이면 그대로. */
export function nextWorkday(cal: WorkCalendar, date: PlainDate): PlainDate {
  return scan(cal, date, 1);
}

/** `date` 포함, 뒤로 가장 가까운 근무일. */
export function prevWorkday(cal: WorkCalendar, date: PlainDate): PlainDate {
  return scan(cal, date, -1);
}

/**
 * `from`을 근무일로 스냅한 뒤 근무일 `steps`개만큼 앞으로. `steps = 0`이면 스냅만 한다.
 * 기간이 아니라 **간격**을 세는 함수다 — 기간은 `finishOf`를 쓴다.
 */
export function advanceWorkdays(cal: WorkCalendar, from: PlainDate, steps: number): PlainDate {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new RangeError(`advanceWorkdays: steps는 0 이상 정수여야 한다 (받은 값 ${steps})`);
  }
  let cursor = nextWorkday(cal, from);
  for (let i = 0; i < steps; i++) cursor = nextWorkday(cal, addDays(cursor, 1));
  return cursor;
}

/** `advanceWorkdays`의 반대 방향. */
export function retreatWorkdays(cal: WorkCalendar, from: PlainDate, steps: number): PlainDate {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new RangeError(`retreatWorkdays: steps는 0 이상 정수여야 한다 (받은 값 ${steps})`);
  }
  let cursor = prevWorkday(cal, from);
  for (let i = 0; i < steps; i++) cursor = prevWorkday(cal, addDays(cursor, -1));
  return cursor;
}

/**
 * 근무 요일에 떨어지는 휴일의 epoch day, 오름차순·중복 없음. 주말 휴일은 이미 쉬는 날이라 빼지 않는다.
 * 형식이 틀린 휴일은 건너뛴다(`validate` 가 따로 잡는다) — 세다가 던지면 화면이 백지가 된다.
 */
const workdayHolidayCache = new WeakMap<WorkCalendar, number[]>();

function workdayHolidays(cal: WorkCalendar): number[] {
  let days = workdayHolidayCache.get(cal);
  if (!days) {
    const set = new Set<number>();
    for (const h of cal.holidays) {
      if (isPlainDate(h) && cal.weekMask[weekdayIndex(h)] === "1") set.add(toEpochDay(h));
    }
    days = [...set].sort((a, b) => a - b);
    workdayHolidayCache.set(cal, days);
  }
  return days;
}

/** 오름차순 배열에서 `x` 미만인 원소 수. */
function countBelow(sorted: number[], x: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** epoch day 의 요일 인덱스(0=월). 1970-01-01 은 목요일(3). */
function weekdayOfEpoch(day: number): number {
  return (((day + 3) % 7) + 7) % 7;
}

/**
 * `from`~`to` 사이 근무일 수, 양끝 포함. `from`이 더 뒤면 0.
 *
 * **하루씩 세지 않는다.** 온전한 주는 주당 근무일로 한 번에, 남는 며칠만 요일을 보고, 휴일은
 * 정렬된 목록에서 이분 탐색으로 뺀다. 일정 계산이 활동마다 여유일을 세는데, 하루씩 세면
 * 활동 100개짜리 계획에서 흐름도를 끌 때 프레임마다 수만 번 날짜 문자열을 만들었다(이슈 #6).
 */
export function workdaysBetween(cal: WorkCalendar, from: PlainDate, to: PlainDate): number {
  if (compareDates(from, to) > 0) return 0;
  const a = toEpochDay(from);
  const b = toEpochDay(to);
  const span = b - a + 1;
  const weeks = Math.floor(span / 7);
  let perWeek = 0;
  for (let i = 0; i < 7; i++) if (cal.weekMask[i] === "1") perWeek++;
  let count = weeks * perWeek;
  for (let d = a + weeks * 7; d <= b; d++) if (cal.weekMask[weekdayOfEpoch(d)] === "1") count++;
  const holidays = workdayHolidays(cal);
  if (holidays.length > 0) count -= countBelow(holidays, b + 1) - countBelow(holidays, a);
  return count;
}

/**
 * `from`에서 `to`까지 **늦출 수 있는 근무일 수**. 총여유를 세는 단위다.
 * 같은 날이면 0, `to`가 앞서면 음수. 양끝을 다 세면 하루를 겹쳐 세므로 1을 뺀다.
 */
export function workdaySlack(cal: WorkCalendar, from: PlainDate, to: PlainDate): number {
  const cmp = compareDates(from, to);
  if (cmp === 0) return 0;
  if (cmp < 0) return Math.max(0, workdaysBetween(cal, from, to) - 1);
  return -Math.max(0, workdaysBetween(cal, to, from) - 1);
}

/**
 * 착수일과 기간에서 종료일. 기간은 착수일을 1일째로 세는 **포함 계산**이다.
 * `duration <= 0`(마일스톤)이면 착수일이 곧 종료일.
 */
export function finishOf(
  cal: WorkCalendar,
  start: PlainDate,
  duration: number,
  basis: DurationBasis,
): PlainDate {
  if (duration <= 0) return start;
  return basis === "workdays"
    ? advanceWorkdays(cal, start, duration - 1)
    : addDays(start, duration - 1);
}

/**
 * `finishOf`의 역 중 다른 하나 — 착수일과 종료일에서 **기간**.
 *
 * 막대 끝을 끌어 기간을 바꿀 때 쓴다. 화면은 픽셀에서 날짜를 얻고, 그 날짜에 맞는 기간이
 * 얼마인지는 기준(근무일/달력일)이 정한다. 화면에서 `dx / pxPerDay` 로 어림하면
 * **근무일 기준 활동이 주말을 지날 때마다 어긋난다.**
 *
 * 종료일이 착수일보다 앞이면 0(마일스톤)으로 접는다.
 */
export function durationBetween(
  cal: WorkCalendar,
  start: PlainDate,
  finish: PlainDate,
  basis: DurationBasis,
): number {
  if (compareDates(finish, start) < 0) return 0;
  return basis === "workdays"
    ? workdaysBetween(cal, start, finish)
    : Math.max(0, daysBetween(start, finish) + 1);
}

/** `finishOf`의 역. 종료일과 기간에서 착수일. */
export function startOf(
  cal: WorkCalendar,
  finish: PlainDate,
  duration: number,
  basis: DurationBasis,
): PlainDate {
  if (duration <= 0) return finish;
  return basis === "workdays"
    ? retreatWorkdays(cal, finish, duration - 1)
    : addDays(finish, -(duration - 1));
}

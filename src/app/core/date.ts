/**
 * 날짜는 전부 `YYYY-MM-DD` 문자열이다. 시각도 시간대도 다루지 않는다.
 *
 * `new Date("2026-09-07")`은 UTC 자정으로 해석되므로 로컬 시간대가 UTC보다 뒤면
 * `getDate()`가 하루 전을 돌려준다. 그래서 이 모듈은 계산이 필요할 때만 UTC 기준
 * epoch day(1970-01-01부터의 일수)로 바꿨다가 즉시 문자열로 돌려놓는다.
 * `Date` 객체는 이 파일 밖으로 나가지 않는다.
 */

export type PlainDate = string;

const MS_PER_DAY = 86_400_000;
const SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;

function utcEpochDay(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

/** epoch day → `YYYY-MM-DD`. */
export function fromEpochDay(day: number): PlainDate {
  const t = new Date(day * MS_PER_DAY);
  const y = String(t.getUTCFullYear()).padStart(4, "0");
  const m = String(t.getUTCMonth() + 1).padStart(2, "0");
  const d = String(t.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * 형식뿐 아니라 실재하는 날짜인지까지 본다. `2026-02-30`은 형식은 맞지만 false다
 * (왕복 변환하면 `2026-03-02`가 되므로 원래 문자열과 달라진다).
 */
export function isPlainDate(value: unknown): value is PlainDate {
  if (typeof value !== "string") return false;
  const m = SHAPE.exec(value);
  if (!m) return false;
  return fromEpochDay(utcEpochDay(+m[1], +m[2], +m[3])) === value;
}

export function toEpochDay(date: PlainDate): number {
  const m = SHAPE.exec(date);
  if (!m) throw new RangeError(`YYYY-MM-DD 형식이 아니다: ${JSON.stringify(date)}`);
  return utcEpochDay(+m[1], +m[2], +m[3]);
}

export function addDays(date: PlainDate, days: number): PlainDate {
  return fromEpochDay(toEpochDay(date) + days);
}

/** `to - from`, 달력일 수. `from`이 더 뒤면 음수. */
export function diffDays(from: PlainDate, to: PlainDate): number {
  return toEpochDay(to) - toEpochDay(from);
}

/** 음수/0/양수. 정렬 비교자로 그대로 쓸 수 있다. */
export function compareDates(a: PlainDate, b: PlainDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function minDate(...dates: PlainDate[]): PlainDate {
  if (dates.length === 0) throw new RangeError("minDate: 날짜가 없다");
  return dates.reduce((acc, d) => (d < acc ? d : acc));
}

export function maxDate(...dates: PlainDate[]): PlainDate {
  if (dates.length === 0) throw new RangeError("maxDate: 날짜가 없다");
  return dates.reduce((acc, d) => (d > acc ? d : acc));
}

/** 0=월 … 6=일. JS의 `getUTCDay()`(0=일)와 다르니 주의. weekMask 인덱스와 같다. */
export function weekdayIndex(date: PlainDate): number {
  return (new Date(toEpochDay(date) * MS_PER_DAY).getUTCDay() + 6) % 7;
}

/** 화면용 짧은 표기. `2026-09-07` → `9/7`. */
export function formatShort(date: PlainDate): PlainDate {
  const m = SHAPE.exec(date);
  if (!m) throw new RangeError(`YYYY-MM-DD 형식이 아니다: ${JSON.stringify(date)}`);
  return `${+m[2]}/${+m[3]}`;
}

/** 오늘. 사용자가 보는 달력은 로컬이므로 로컬 기준으로 읽는다. */
export function todayLocal(now: Date = new Date()): PlainDate {
  const y = String(now.getFullYear()).padStart(4, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

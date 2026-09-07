/**
 * 날짜 → x 좌표. 흐름 지도의 가로축은 시간이고, 그게 이 화면의 전부다.
 *
 * 순수 함수만 둔다 — SVG 도, React 도 모른다.
 */

import { addDays, diffDays, type PlainDate } from "../../core/date";

export interface ZoomLevel {
  id: "month" | "week" | "day";
  label: string;
  pxPerDay: number;
}

export const ZOOM_LEVELS: readonly ZoomLevel[] = [
  { id: "month", label: "월", pxPerDay: 5.5 },
  { id: "week", label: "주", pxPerDay: 8 },
  { id: "day", label: "일", pxPerDay: 12 },
];

export interface TimeScale {
  start: PlainDate;
  end: PlainDate;
  pxPerDay: number;
  width: number;
  /** 그 날 0시의 x. */
  x(date: PlainDate): number;
  /** 양끝을 포함하는 구간의 폭. 하루짜리도 하루만큼 넓다. */
  span(from: PlainDate, toInclusive: PlainDate): number;
}

export function createScale(start: PlainDate, end: PlainDate, pxPerDay: number): TimeScale {
  if (pxPerDay <= 0) throw new RangeError(`pxPerDay 는 0보다 커야 한다: ${pxPerDay}`);
  return {
    start,
    end,
    pxPerDay,
    width: Math.max(0, (diffDays(start, end) + 1) * pxPerDay),
    x: (date) => diffDays(start, date) * pxPerDay,
    span: (from, toInclusive) => (diffDays(from, toInclusive) + 1) * pxPerDay,
  };
}

/** 프로젝트 앞뒤로 여백을 둔다. 첫 노드가 화면 왼쪽 끝에 붙으면 읽기 나쁘다. */
export function padDomain(
  from: PlainDate,
  to: PlainDate,
  padDays = 7,
): { start: PlainDate; end: PlainDate } {
  return { start: addDays(from, -padDays), end: addDays(to, padDays) };
}

function monthStart(date: PlainDate): PlainDate {
  return `${date.slice(0, 7)}-01`;
}

function nextMonth(monthFirst: PlainDate): PlainDate {
  const year = Number(monthFirst.slice(0, 4));
  const month = Number(monthFirst.slice(5, 7));
  return month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
}

export interface MonthTick {
  date: PlainDate;
  x: number;
  /** 1월에는 연도를 붙인다 — 연이 바뀐 걸 놓치면 일정을 오독한다. */
  label: string;
}

export function monthTicks(scale: TimeScale): MonthTick[] {
  const ticks: MonthTick[] = [];
  for (let m = monthStart(scale.start); m <= scale.end; m = nextMonth(m)) {
    const month = Number(m.slice(5, 7));
    ticks.push({
      date: m,
      x: scale.x(m),
      label: month === 1 ? `${Number(m.slice(0, 4))}년 1월` : `${month}월`,
    });
  }
  return ticks;
}

/** 주 격자의 x 좌표. 기준일부터 7일 간격이라 요일이 흔들리지 않는다. */
export function weekTicks(scale: TimeScale): number[] {
  const out: number[] = [];
  const days = diffDays(scale.start, scale.end);
  for (let d = 0; d <= days; d += 7) out.push(d * scale.pxPerDay);
  return out;
}

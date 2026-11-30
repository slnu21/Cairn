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

// ── 휠 확대 ─────────────────────────────────────────────────────────────────

/** 휠 확대의 한계. 너무 작으면 노드가 겹쳐 읽을 수 없고, 너무 크면 하루가 화면을 넘는다. */
export const MIN_PX_PER_DAY = 2;
export const MAX_PX_PER_DAY = 32;
/** 휠 한 칸(deltaY 100)에 약 16% — 트랙패드의 잘게 쪼갠 delta 도 같은 비율로 쌓인다. */
const WHEEL_RATE = 0.0015;

/** Ctrl+휠 한 번 뒤의 배율. 위로 굴리면(deltaY < 0) 확대. 한계 밖으로 나가지 않는다. */
export function wheelZoom(pxPerDay: number, deltaY: number): number {
  const next = pxPerDay * Math.exp(-deltaY * WHEEL_RATE);
  return Math.round(Math.min(MAX_PX_PER_DAY, Math.max(MIN_PX_PER_DAY, next)) * 100) / 100;
}

/**
 * 배율이 바뀐 뒤의 가로 스크롤 위치. **포인터 아래의 날짜가 그 자리에 머문다** — 지도 앱처럼.
 *
 * `pointerX` 는 스크롤 상자 왼쪽 끝에서 잰 포인터 위치, `offset` 은 그림이 시작되기 전의 폭(단계 거터).
 * 그림의 x 는 날짜에 배율을 곱한 값이라 배율 비만큼 늘이면 된다.
 */
export function anchorScroll(
  scrollLeft: number,
  pointerX: number,
  offset: number,
  fromPx: number,
  toPx: number,
): number {
  // 포인터가 거터(단계 이름) 위면 그림의 왼쪽 끝을 기준으로 삼는다
  const px = Math.max(pointerX, offset);
  const contentX = scrollLeft + px - offset;
  return Math.max(0, (contentX * toPx) / fromPx + offset - px);
}

/** 흐름도 그림의 기본 배율 상한 — 짧은 프로젝트가 화면 '일'보다 크게 늘어나지 않게. */
export const FIT_MAX_PX_PER_DAY = 12;

/**
 * 그림으로 내보낼 때의 배율 — 전체 기간(`days`, 앞뒤 여백 포함)이 `targetWidth` 에 들어가게.
 * 지금 화면 배율과 상관없이 같은 크기의 그림이 나와야 보고서에 붙이기 좋다. 한계 안으로 자른다.
 */
export function fitPxPerDay(days: number, targetWidth = 2000): number {
  const raw = targetWidth / Math.max(1, days);
  return Math.round(Math.min(FIT_MAX_PX_PER_DAY, Math.max(MIN_PX_PER_DAY, raw)) * 100) / 100;
}

/** 미리 정한 단계(월·주·일) 중 지금 배율과 같은 것. 휠로 바꿨으면 없다. */
export function presetFor(pxPerDay: number): ZoomLevel | undefined {
  return ZOOM_LEVELS.find((z) => z.pxPerDay === pxPerDay);
}

/**
 * 단추(월·주·일)로 배율을 바꿀 때 제자리에 둘 지점 — 그림이 보이는 부분의 가운데.
 * `anchorScroll` 의 `pointerX` 로 넣는다. 예전에는 단추를 누르면 보던 곳이 왼쪽 끝으로 튀었다.
 */
export function viewCenter(clientWidth: number, offset: number): number {
  return offset + Math.max(0, clientWidth - offset) / 2;
}

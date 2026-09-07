/**
 * 선·후행 연결선. 목업(`docs/design/mockup.html`)에서 브라우저로 다듬은 로직을 옮긴 것이다.
 *
 * 판정을 **간격(px) 하나로 하면 안 된다.** 같은 줄에서 바로 옆으로 이어지는 짧은 연결까지
 * 우회 조건에 걸려 한 바퀴 돈다. 그래서 네 갈래로 나눈다.
 *
 * 그리고 **꺾인 선의 마지막 직선 구간은 화살촉보다 길어야 한다.** 짧으면 화살촉이 모서리
 * 곡선 위에 얹혀 "선과 떨어져 앞에 떠 있는" 것처럼 보인다.
 */

import type { NodeBox } from "./layout";
import { ROW_HEIGHT } from "./layout";

export type EdgeShape =
  /** 같은 줄, 앞으로 — 직선 */
  | "straight"
  /** 앞으로 충분히 나아감 — 곡선 */
  | "curve"
  /** 앞이지만 간격이 화살촉보다 좁음 — 사선 */
  | "diagonal"
  /** 후행이 선행 오른쪽 끝보다 왼쪽에서 시작 — 우회 */
  | "detour";

export interface EdgeRoute {
  d: string;
  shape: EdgeShape;
}

/** 화살촉 길이(사용자 좌표). marker 는 `markerUnits="userSpaceOnUse"` 로 둔다. */
export const ARROW_LENGTH = 9;
/** 곡선으로 그릴 최소 간격. 이보다 좁으면 마지막 구간이 화살촉을 못 담는다. */
const CURVE_MIN_GAP = 22;
/** 우회할 때 후행 앞에 확보하는 직선 구간. */
const DETOUR_RUN = 22;
/** 노드 경계에 딱 붙지 않게 띄우는 여백. */
const START_GAP = 2;
const END_GAP = 2;

export function edgeRoute(from: NodeBox, to: NodeBox, rowHeight: number = ROW_HEIGHT): EdgeRoute {
  const x1 = from.x + from.w + START_GAP;
  const y1 = from.y + from.h / 2;
  const x2 = to.x - END_GAP;
  const y2 = to.y + to.h / 2;
  const dy = y2 - y1;
  const sameRow = Math.abs(dy) < 3;

  if (sameRow && x2 > x1) {
    return { shape: "straight", d: `M${x1},${y1} H${x2}` };
  }

  if (x2 - x1 >= CURVE_MIN_GAP) {
    // 제어점을 간격의 절반 미만으로 묶어 곡선이 뒤로 부풀지 않게 한다
    const dx = Math.max(10, Math.min(56, (x2 - x1) * 0.45));
    return {
      shape: "curve",
      d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`,
    };
  }

  if (x2 > x1) {
    return { shape: "diagonal", d: `M${x1},${y1} L${x2},${y2}` };
  }

  const ax = x1 + 16;
  const bx = x2 - DETOUR_RUN;
  const my = Math.abs(dy) < 4 ? y1 + rowHeight * 0.46 : (y1 + y2) / 2;
  const s1 = my >= y1 ? 1 : -1;
  const s2 = y2 >= my ? 1 : -1;
  const r = Math.min(7, Math.abs(my - y1) / 2, Math.abs(y2 - my) / 2, (ax - bx) / 2);

  if (r < 2) {
    return { shape: "detour", d: `M${x1},${y1} H${ax} V${my} H${bx} V${y2} H${x2}` };
  }
  return {
    shape: "detour",
    d:
      `M${x1},${y1} H${ax - r} Q${ax},${y1} ${ax},${y1 + s1 * r} V${my - s1 * r} Q${ax},${my} ${ax - r},${my}` +
      ` H${bx + r} Q${bx},${my} ${bx},${my + s2 * r} V${y2 - s2 * r} Q${bx},${y2} ${bx + r},${y2} H${x2}`,
  };
}

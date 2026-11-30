/**
 * 선·후행 연결선. 목업(`docs/design/mockup.html`)에서 브라우저로 다듬은 로직을 옮긴 것이다.
 *
 * 판정을 **간격(px) 하나로 하면 안 된다.** 같은 줄에서 바로 옆으로 이어지는 짧은 연결까지
 * 우회 조건에 걸려 한 바퀴 돈다. 그래서 네 갈래로 나눈다.
 *
 * 그리고 **꺾인 선의 마지막 직선 구간은 화살촉보다 길어야 한다.** 짧으면 화살촉이 모서리
 * 곡선 위에 얹혀 "선과 떨어져 앞에 떠 있는" 것처럼 보인다.
 */

import type { LinkType } from "../../core/doc";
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
  | "detour"
  /** SS — 두 노드의 왼쪽 끝(시작)끼리, 왼쪽 괄호 모양 */
  | "start-start"
  /** FF — 두 노드의 오른쪽 끝(종료)끼리, 오른쪽 괄호 모양 */
  | "finish-finish"
  /** SF — 선행의 시작에서 후행의 종료로 */
  | "start-finish";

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

// ── 유형별 연결선 (이슈 #4) ───────────────────────────────────────────────────
//
// 예전엔 유형과 상관없이 **선행의 끝 → 후행의 시작**으로 그렸다. 그러면 SS(시작해야 시작)가
// 겹쳐 진행하는 두 활동 사이를 한 바퀴 도는 우회선으로 그려져, 선을 보고는 관계를 알 수 없었다.
// 선이 붙는 쪽이 곧 유형이다 — 왼쪽 끝은 시작, 오른쪽 끝은 종료.

/** 괄호 선이 노드 끝에서 바깥으로 나가는 거리. 마지막 직선이 화살촉(+모서리)보다 길어야 한다. */
const BRACKET = 20;
/** 괄호 모서리 반지름. `BRACKET - CORNER` 가 화살촉 길이보다 커야 한다. */
const CORNER = 6;

type Point = readonly [number, number];

/** 꺾인 선을 모서리만 둥글게. 같은 자리·한 줄에 놓인 점은 먼저 걸러 낸다. */
export function orthoPath(points: readonly Point[], radius = CORNER): string {
  const pts: Point[] = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (last && last[0] === p[0] && last[1] === p[1]) continue;
    const prev = pts[pts.length - 2];
    // 세 점이 한 직선 위면 가운데 점은 모서리가 아니다
    if (prev && last && ((prev[0] === last[0] && last[0] === p[0]) || (prev[1] === last[1] && last[1] === p[1]))) pts.pop();
    pts.push(p);
  }
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const inLen = Math.hypot(cx - px, cy - py);
    const outLen = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, inLen / 2, outLen / 2);
    if (r < 1) {
      d += ` L${cx},${cy}`;
      continue;
    }
    const ax = cx - ((cx - px) / inLen) * r;
    const ay = cy - ((cy - py) / inLen) * r;
    const bx = cx + ((nx - cx) / outLen) * r;
    const by = cy + ((ny - cy) / outLen) * r;
    d += ` L${round(ax)},${round(ay)} Q${cx},${cy} ${round(bx)},${round(by)}`;
  }
  const end = pts[pts.length - 1];
  return `${d} L${end[0]},${end[1]}`;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * 연결 유형에 맞는 선. FS 는 기존 `edgeRoute`(네 갈래), 나머지는 붙는 끝을 바꾼 괄호 모양.
 * 같은 줄이면 괄호가 노드를 가로지르지 않게 줄 사이 틈(노드 아래)으로 돈다.
 */
export function linkRoute(from: NodeBox, to: NodeBox, type: LinkType, rowHeight: number = ROW_HEIGHT): EdgeRoute {
  if (type === "FS") return edgeRoute(from, to, rowHeight);

  const y1 = from.y + from.h / 2;
  const y2 = to.y + to.h / 2;
  const sameRow = Math.abs(y2 - y1) < 3;
  // 같은 줄일 때 도는 높이 — 노드 아래, 다음 줄과의 틈
  const under = Math.max(from.y + from.h, to.y + to.h) + (rowHeight - from.h) / 2;
  const fromLeft = from.x - START_GAP;
  const toLeft = to.x - END_GAP;
  const fromRight = from.x + from.w + START_GAP;
  const toRight = to.x + to.w + END_GAP;

  if (type === "SS") {
    if (sameRow) {
      return {
        shape: "start-start",
        d: orthoPath([[fromLeft, y1], [from.x - BRACKET, y1], [from.x - BRACKET, under], [to.x - BRACKET, under], [to.x - BRACKET, y2], [toLeft, y2]]),
      };
    }
    const x = Math.min(from.x, to.x) - BRACKET;
    return { shape: "start-start", d: orthoPath([[fromLeft, y1], [x, y1], [x, y2], [toLeft, y2]]) };
  }

  if (type === "FF") {
    if (sameRow) {
      const a = from.x + from.w + BRACKET;
      const b = to.x + to.w + BRACKET;
      return {
        shape: "finish-finish",
        d: orthoPath([[fromRight, y1], [a, y1], [a, under], [b, under], [b, y2], [toRight, y2]]),
      };
    }
    const x = Math.max(from.x + from.w, to.x + to.w) + BRACKET;
    return { shape: "finish-finish", d: orthoPath([[fromRight, y1], [x, y1], [x, y2], [toRight, y2]]) };
  }

  // SF — 선행의 왼쪽(시작)에서 나와 후행의 오른쪽(종료)으로 들어간다
  const left = from.x - BRACKET;
  const right = to.x + to.w + BRACKET;
  const mid = sameRow ? under : (y1 + y2) / 2;
  return { shape: "start-finish", d: orthoPath([[fromLeft, y1], [left, y1], [left, mid], [right, mid], [right, y2], [toRight, y2]]) };
}
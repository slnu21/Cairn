import { describe, expect, it } from "vitest";
import { ARROW_LENGTH, edgeRoute } from "./edgePath";
import { NODE_HEIGHT, ROW_HEIGHT, type NodeBox } from "./layout";

const box = (x: number, y: number, w = 100): NodeBox => ({
  id: `n${x}-${y}`,
  phaseId: "P",
  x,
  y,
  w,
  h: NODE_HEIGHT,
  track: 0,
  label: { outside: false, width: w - 20 },
});

/** 마지막 직선 구간의 길이. 화살촉이 곧은 선 위에 앉는지 보려면 이게 필요하다. */
function finalRunLength(d: string): number {
  const rounded = /Q[-\d.]+,[-\d.]+ ([-\d.]+),[-\d.]+ H([-\d.]+)$/.exec(d);
  if (rounded) return Number(rounded[2]) - Number(rounded[1]);
  const plain = /V[-\d.]+ H([-\d.]+)$/.exec(d);
  if (plain) {
    const before = /H([-\d.]+) V[-\d.]+ H[-\d.]+$/.exec(d);
    if (before) return Number(plain[1]) - Number(before[1]);
  }
  return Infinity; // 꺾이지 않는 경로는 해당 없음
}

describe("네 갈래 판정", () => {
  it("같은 줄에서 앞으로 이어지면 직선 — 간격이 좁아도 돌지 않는다", () => {
    // 이게 무너지면 옆으로 붙은 활동끼리 한 바퀴 돈다.
    // 배치가 같은 트랙 이웃에 TRACK_GAP(10px)을 보장하므로 실제로 이보다 좁아지지 않는다.
    const route = edgeRoute(box(0, 0), box(110, 0));
    expect(route.shape).toBe("straight");
    expect(route.d).toBe(`M102,${NODE_HEIGHT / 2} H108`);
  });

  it("앞으로 충분히 나아가면 곡선", () => {
    const route = edgeRoute(box(0, 0), box(160, ROW_HEIGHT));
    expect(route.shape).toBe("curve");
    expect(route.d.startsWith("M102,23 C")).toBe(true);
  });

  it("앞이지만 간격이 화살촉보다 좁으면 사선 — 꺾으면 화살촉이 모서리에 얹힌다", () => {
    const route = edgeRoute(box(0, 0), box(112, ROW_HEIGHT));
    expect(route.shape).toBe("diagonal");
    expect(route.d).toMatch(/^M102,23 L110,79$/);
  });

  it("후행이 선행 오른쪽 끝보다 왼쪽에서 시작하면 우회", () => {
    const route = edgeRoute(box(0, 0), box(60, ROW_HEIGHT));
    expect(route.shape).toBe("detour");
  });
});

describe("화살촉이 앉을 자리", () => {
  it("우회 경로의 마지막 직선 구간은 화살촉보다 길다", () => {
    for (const dy of [ROW_HEIGHT, -ROW_HEIGHT, ROW_HEIGHT * 3, 0]) {
      const route = edgeRoute(box(0, 200), box(40, 200 + dy));
      expect(route.shape).toBe("detour");
      expect(finalRunLength(route.d)).toBeGreaterThan(ARROW_LENGTH);
    }
  });

  it("같은 줄로 되돌아가는 경우에도 아래로 우회한다 — 선이 겹치지 않는다", () => {
    const route = edgeRoute(box(0, 100), box(40, 100));
    expect(route.shape).toBe("detour");
    expect(route.d).toContain(`V${100 + NODE_HEIGHT / 2 + ROW_HEIGHT * 0.46 - 7}`);
  });
});

describe("끝점", () => {
  it("노드 경계에 딱 붙지 않는다 — 직선", () => {
    // 시작은 선행 오른쪽 +2(102), 끝은 후행 왼쪽 -2(198)
    expect(edgeRoute(box(0, 0), box(200, 0)).d).toBe("M102,23 H198");
  });

  it("노드 경계에 딱 붙지 않는다 — 곡선", () => {
    const route = edgeRoute(box(0, 0), box(160, ROW_HEIGHT));
    expect(route.d.startsWith("M102,23 ")).toBe(true);
    expect(route.d.endsWith("158,79")).toBe(true);
  });
});

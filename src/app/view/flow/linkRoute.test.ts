import { describe, expect, it } from "vitest";
import { ARROW_LENGTH, edgeRoute, linkRoute, orthoPath } from "./edgePath";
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

/** 경로의 첫 점과 마지막 직선(마지막 Q 의 끝 → 끝점). */
function ends(d: string) {
  const start = /^M([-\d.]+),([-\d.]+)/.exec(d)!;
  const end = /L([-\d.]+),([-\d.]+)$/.exec(d)!;
  const lastQ = [...d.matchAll(/Q[-\d.]+,[-\d.]+ ([-\d.]+),([-\d.]+)/g)].pop()!;
  return {
    start: [Number(start[1]), Number(start[2])],
    end: [Number(end[1]), Number(end[2])],
    finalRun: Math.abs(Number(end[1]) - Number(lastQ[1])),
    finalDir: Math.sign(Number(end[1]) - Number(lastQ[1])),
  };
}

describe("유형별 연결선 — 붙는 끝이 곧 유형이다 (이슈 #4)", () => {
  const a = box(100, 0); // 100~200
  const b = box(150, ROW_HEIGHT, 120); // 150~270, 한 줄 아래 — SS 로 겹쳐 진행

  it("FS 는 예전 그대로", () => {
    expect(linkRoute(a, b, "FS")).toEqual(edgeRoute(a, b));
  });

  it("SS — 선행의 왼쪽 끝에서 나와 후행의 왼쪽 끝으로, 오른쪽을 향해 들어간다", () => {
    const r = linkRoute(a, b, "SS");
    expect(r.shape).toBe("start-start");
    const e = ends(r.d);
    expect(e.start).toEqual([a.x - 2, a.y + a.h / 2]);
    expect(e.end).toEqual([b.x - 2, b.y + b.h / 2]);
    expect(e.finalDir).toBe(1);
    expect(e.finalRun).toBeGreaterThan(ARROW_LENGTH);
  });

  it("FF — 선행의 오른쪽 끝에서 나와 후행의 오른쪽 끝으로, 왼쪽을 향해 들어간다", () => {
    const r = linkRoute(a, b, "FF");
    expect(r.shape).toBe("finish-finish");
    const e = ends(r.d);
    expect(e.start).toEqual([a.x + a.w + 2, a.y + a.h / 2]);
    expect(e.end).toEqual([b.x + b.w + 2, b.y + b.h / 2]);
    expect(e.finalDir).toBe(-1);
    expect(e.finalRun).toBeGreaterThan(ARROW_LENGTH);
  });

  it("SF — 선행의 왼쪽에서 후행의 오른쪽으로", () => {
    const e = ends(linkRoute(a, b, "SF").d);
    expect(e.start[0]).toBe(a.x - 2);
    expect(e.end[0]).toBe(b.x + b.w + 2);
  });

  it("같은 줄이면 노드를 가로지르지 않고 아래 틈으로 돈다", () => {
    const left = box(0, 0, 60);
    const right = box(200, 0, 60);
    for (const t of ["SS", "FF"] as const) {
      const ys = [...linkRoute(left, right, t).d.matchAll(/[LQM ]([-\d.]+),([-\d.]+)/g)].map((m) => Number(m[2]));
      expect(Math.max(...ys)).toBeGreaterThan(NODE_HEIGHT);
      expect(Math.max(...ys)).toBeLessThan(ROW_HEIGHT);
    }
  });
});

describe("orthoPath", () => {
  it("한 줄 위의 점과 겹친 점은 모서리가 아니다", () => {
    expect(orthoPath([[0, 0], [10, 0], [10, 0], [20, 0]])).toBe("M0,0 L20,0");
  });

  it("모서리만 둥글게", () => {
    expect(orthoPath([[0, 0], [20, 0], [20, 20]], 6)).toBe("M0,0 L14,0 Q20,0 20,6 L20,20");
  });
});
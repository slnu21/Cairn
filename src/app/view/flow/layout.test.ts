import { describe, expect, it } from "vitest";
import type { Activity, Phase } from "../../core/doc";
import { EQUIPMENT_INTRO_DOC } from "../../core/fixtures/equipmentIntro";
import { schedule, type ActivitySchedule } from "../../core/schedule";
import {
  BAND_PADDING,
  layoutFlow,
  LABEL_GAP,
  LABEL_INSET,
  MIN_NODE_WIDTH,
  NODE_HEIGHT,
  OUTSIDE_LABEL_MAX,
  handleCenter,
  occupiedEnd,
  placeLabel,
  ROW_HEIGHT,
} from "./layout";
import { createScale } from "./scale";

const phase = (id: string, order: number): Phase => ({ id, name: id, order, color: "#2B5FA8" });

const act = (id: string, phaseId = "P"): Activity => ({
  id,
  phaseId,
  name: id,
  kind: "task",
  adoption: "adopted",
  status: "todo",
  duration: 1,
  basis: "workdays",
});

const sched = (es: string, ef: string): ActivitySchedule => ({
  es,
  ef,
  ls: es,
  lf: ef,
  totalFloat: 0,
  critical: true,
  started: false,
  finished: false,
});

const scale = createScale("2026-07-01", "2026-12-31", 10);

describe("트랙 배치", () => {
  it("시간이 겹치지 않으면 같은 트랙에 나란히 놓는다", () => {
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [act("A"), act("B")],
      // A: 7/1~7/20 (200px), B: 7/25~8/10 — 넉넉히 떨어져 있다
      scheduleById: { A: sched("2026-07-01", "2026-07-20"), B: sched("2026-07-25", "2026-08-10") },
      scale,
      topOffset: 0,
    });
    expect(layout.nodes.A.track).toBe(0);
    expect(layout.nodes.B.track).toBe(0);
    expect(layout.nodes.A.y).toBe(layout.nodes.B.y);
    expect(layout.bands[0].tracks).toBe(1);
  });

  it("겹치면 트랙을 나눈다", () => {
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [act("A"), act("B")],
      scheduleById: { A: sched("2026-07-01", "2026-07-20"), B: sched("2026-07-10", "2026-07-30") },
      scale,
      topOffset: 0,
    });
    expect(layout.nodes.A.track).toBe(0);
    expect(layout.nodes.B.track).toBe(1);
    expect(layout.nodes.B.y - layout.nodes.A.y).toBe(ROW_HEIGHT);
  });

  it("최소 너비를 적용한다 — 이름을 몇 글자는 읽어야 한다", () => {
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [act("A")],
      scheduleById: { A: sched("2026-07-01", "2026-07-01") }, // 하루 = 10px
      scale,
      topOffset: 0,
    });
    expect(layout.nodes.A.w).toBe(MIN_NODE_WIDTH);
    expect(layout.nodes.A.h).toBe(NODE_HEIGHT);
  });

  it("겹침은 그려지는 폭으로 판정한다 — 최소 너비가 만든 겹침도 트랙을 나눈다", () => {
    // 실제로는 안 겹치지만(7/1~7/2, 7/4~7/5) 최소 너비 78px 때문에 그림에서는 겹친다
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [act("A"), act("B")],
      scheduleById: { A: sched("2026-07-01", "2026-07-02"), B: sched("2026-07-04", "2026-07-05") },
      scale,
      topOffset: 0,
    });
    expect(layout.nodes.B.track).toBe(1);
  });

  it("일정이 없는 활동(해당없음)은 배치하지 않는다", () => {
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [act("A"), act("없음")],
      scheduleById: { A: sched("2026-07-01", "2026-07-05") },
      scale,
      topOffset: 0,
    });
    expect(layout.nodes["없음"]).toBeUndefined();
    expect(Object.keys(layout.nodes)).toEqual(["A"]);
  });
});

describe("단계 띠", () => {
  it("order 순으로 위에서 아래로 쌓는다", () => {
    const layout = layoutFlow({
      phases: [phase("P2", 2), phase("P1", 1)],
      activities: [act("A", "P1"), act("B", "P2")],
      scheduleById: { A: sched("2026-07-01", "2026-07-05"), B: sched("2026-07-01", "2026-07-05") },
      scale,
      topOffset: 90,
    });
    expect(layout.bands.map((b) => b.phaseId)).toEqual(["P1", "P2"]);
    expect(layout.bands[0].y).toBe(90);
    expect(layout.bands[1].y).toBe(90 + ROW_HEIGHT + BAND_PADDING * 2);
    expect(layout.height).toBe(90 + 2 * (ROW_HEIGHT + BAND_PADDING * 2));
  });

  it("활동이 없는 단계도 한 줄만큼 자리를 차지한다", () => {
    const layout = layoutFlow({
      phases: [phase("P", 1)],
      activities: [],
      scheduleById: {},
      scale,
      topOffset: 0,
    });
    expect(layout.bands[0].tracks).toBe(1);
    expect(layout.height).toBe(ROW_HEIGHT + BAND_PADDING * 2);
  });
});

describe("설비 도입 픽스처", () => {
  const result = schedule(EQUIPMENT_INTRO_DOC);
  const layout = layoutFlow({
    phases: EQUIPMENT_INTRO_DOC.phases,
    activities: EQUIPMENT_INTRO_DOC.activities,
    scheduleById: result.byId,
    scale: createScale("2026-06-29", "2027-01-29", 8),
    topOffset: 94,
  });

  it("일정이 잡힌 활동을 모두 배치한다", () => {
    expect(Object.keys(layout.nodes).length).toBe(result.order.length);
  });

  it("해당없음 4건은 빠진다", () => {
    for (const id of ["N1", "N2", "N3", "N4"]) expect(layout.nodes[id]).toBeUndefined();
  });

  it("단계 5개가 모두 자리를 갖는다", () => {
    expect(layout.bands).toHaveLength(5);
    expect(layout.height).toBeGreaterThan(94);
  });

  it("노드는 자기 단계의 띠 안에 들어간다", () => {
    for (const band of layout.bands) {
      for (const node of Object.values(layout.nodes)) {
        if (node.phaseId !== band.phaseId) continue;
        expect(node.y).toBeGreaterThanOrEqual(band.y);
        expect(node.y + node.h).toBeLessThanOrEqual(band.y + band.h);
      }
    }
  });
});

describe("이름표 자리", () => {
  it("들어가면 안쪽 — 쓸 수 있는 폭은 노드 폭에서 여백을 뺀 것", () => {
    expect(placeLabel(200, { width: 100, reserve: 0 })).toEqual({ outside: false, width: 200 - LABEL_INSET });
  });

  it("달력일 표지처럼 비워 둘 폭이 있으면 그만큼 덜 쓴다", () => {
    expect(placeLabel(200, { width: 100, reserve: 26 })).toEqual({ outside: false, width: 200 - LABEL_INSET - 26 });
    expect(placeLabel(130, { width: 100, reserve: 26 }).outside).toBe(true);
  });

  it("안 들어가면 바깥 — 이름 폭만큼, 너무 길면 최대 폭에서 자른다", () => {
    expect(placeLabel(MIN_NODE_WIDTH, { width: 90, reserve: 0 })).toEqual({ outside: true, width: 90 });
    expect(placeLabel(MIN_NODE_WIDTH, { width: 400, reserve: 0 })).toEqual({ outside: true, width: OUTSIDE_LABEL_MAX });
  });

  it("재는 함수가 없으면 늘 안쪽(예전 동작)", () => {
    expect(placeLabel(MIN_NODE_WIDTH, undefined)).toEqual({ outside: false, width: MIN_NODE_WIDTH - LABEL_INSET });
  });

  it("⊕ 손잡이는 바깥 이름표 뒤에 온다 — 이름을 가리지 않는다", () => {
    const box = { x: 10, y: 0, w: 78, h: 46 };
    expect(handleCenter({ ...box, label: { outside: false, width: 58 } })).toEqual({ x: 100, y: 23 });
    expect(handleCenter({ ...box, label: { outside: true, width: 90 } })).toEqual({ x: 100 + LABEL_GAP + 90, y: 23 });
  });

  it("바깥 이름표는 트랙에서 자리를 차지한다", () => {
    expect(occupiedEnd(10, 78, { outside: false, width: 58 })).toBe(88);
    expect(occupiedEnd(10, 78, { outside: true, width: 90 })).toBe(88 + LABEL_GAP + 90);
  });

  it("바깥 이름표 위에 같은 줄의 다음 노드가 오지 않는다 — 다음 줄로 내린다", () => {
    // A: 7/1 하루(최소 너비 78px, x 0~78), B: 7/10 시작(x 90). 이름표가 없으면 같은 줄에 들어간다
    const input = {
      phases: [phase("P", 1)],
      activities: [act("A"), act("B")],
      scheduleById: { A: sched("2026-07-01", "2026-07-01"), B: sched("2026-07-10", "2026-07-20") },
      scale,
      topOffset: 0,
    };
    expect(layoutFlow(input).nodes.B.track).toBe(0);
    const long = layoutFlow({ ...input, measureLabel: (a: Activity) => ({ width: a.id === "A" ? 120 : 10, reserve: 0 }) });
    expect(long.nodes.A.label.outside).toBe(true);
    expect(long.nodes.B.track).toBe(1);
  });
});

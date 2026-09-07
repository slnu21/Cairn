/**
 * 흐름 지도의 배치. x 는 시간이 정하므로 정할 것은 y 뿐이다 —
 * 그래서 범용 그래프 레이아웃(dagre/elk) 같은 의존성이 필요 없다.
 *
 * 순수 함수만 둔다.
 */

import type { Activity, Phase } from "../../core/doc";
import type { ActivitySchedule } from "../../core/schedule";
import type { TimeScale } from "./scale";

export const NODE_HEIGHT = 46;
export const ROW_HEIGHT = 56;
export const BAND_PADDING = 12;
/** 이름을 몇 글자라도 읽으려면 이만큼은 있어야 한다. 짧은 활동이 겹쳐 보이는 원인이기도 하다. */
export const MIN_NODE_WIDTH = 78;
/** 같은 트랙에서 옆 노드와 두는 최소 간격. */
export const TRACK_GAP = 10;

export interface NodeBox {
  id: string;
  phaseId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  track: number;
}

export interface BandBox {
  phaseId: string;
  y: number;
  h: number;
  tracks: number;
}

export interface FlowLayout {
  nodes: Record<string, NodeBox>;
  bands: BandBox[];
  height: number;
}

export interface LayoutInput {
  phases: readonly Phase[];
  activities: readonly Activity[];
  scheduleById: Readonly<Record<string, ActivitySchedule>>;
  scale: TimeScale;
  /** 머리글(월 눈금·게이트 레인)이 차지하는 높이. */
  topOffset: number;
}

/**
 * 단계마다 트랙을 쌓는다. 앞에서부터 들어갈 자리를 찾는 그리디 배치 —
 * 노드가 수백 개인 화면에서 이보다 정교할 이유가 없다.
 *
 * 주의: 겹침 판정은 **그려지는 폭**으로 한다. 최소 너비 때문에 5일짜리 두 개가
 * 실제로는 안 겹치는데 그림에서는 겹칠 수 있고, 그러면 눈에 보이는 대로 트랙을 나눠야 한다.
 * 순서가 헷갈릴 수 있지만 연결선이 순서를 말해 준다.
 */
export function layoutFlow(input: LayoutInput): FlowLayout {
  const { phases, activities, scheduleById, scale, topOffset } = input;
  const nodes: Record<string, NodeBox> = {};
  const bands: BandBox[] = [];
  let y = topOffset;

  const ordered = [...phases].sort((a, b) => a.order - b.order);

  for (const phase of ordered) {
    const inPhase = activities
      .filter((a) => a.phaseId === phase.id && scheduleById[a.id])
      .map((a) => {
        const s = scheduleById[a.id];
        const x = scale.x(s.es);
        return { activity: a, x, w: Math.max(scale.span(s.es, s.ef), MIN_NODE_WIDTH) };
      })
      .sort((a, b) => a.x - b.x || a.activity.id.localeCompare(b.activity.id));

    const trackEnds: number[] = [];
    const bandTop = y + BAND_PADDING;

    for (const item of inPhase) {
      let track = trackEnds.findIndex((end) => end + TRACK_GAP <= item.x);
      if (track < 0) {
        track = trackEnds.length;
        trackEnds.push(0);
      }
      trackEnds[track] = item.x + item.w;
      nodes[item.activity.id] = {
        id: item.activity.id,
        phaseId: phase.id,
        x: item.x,
        y: bandTop + track * ROW_HEIGHT,
        w: item.w,
        h: NODE_HEIGHT,
        track,
      };
    }

    const tracks = Math.max(1, trackEnds.length);
    const height = tracks * ROW_HEIGHT + BAND_PADDING * 2;
    bands.push({ phaseId: phase.id, y, h: height, tracks });
    y += height;
  }

  return { nodes, bands, height: y };
}

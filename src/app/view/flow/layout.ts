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
/**
 * 마일스톤 노드의 폭. 기간이 없으니 날짜와 견줄 끝도 없다 — 마름모가 들어갈 만큼만.
 *
 * 작업 노드에는 최소 폭이 **없다**(2026-11-30, 이슈 #2). 예전엔 78px 를 깔아 이름을 안에 쓰게 했는데,
 * 그러면 짧은 활동이 실제보다 길게 그려져 같은 날 끝나는 두 노드의 끝이 어긋나고 배율을 줄여도
 * 줄지 않았다. 이름은 이제 바깥에 쓸 수 있으므로(`placeLabel`) 폭은 날짜만 말한다.
 */
export const MILESTONE_WIDTH = 14;
/** 같은 트랙에서 옆 노드와 두는 최소 간격. */
export const TRACK_GAP = 10;
/** 노드 안 글자의 좌우 여백 합(왼쪽 단계 띠 + 오른쪽 숨). */
export const LABEL_INSET = 20;
/** 바깥 이름표와 노드 사이. */
export const LABEL_GAP = 6;
/** 바깥 이름표의 최대 폭 — 이보다 긴 이름은 바깥에서도 자른다(전체는 마우스를 올리면 보인다). */
export const OUTSIDE_LABEL_MAX = 150;

/**
 * 이름표 자리. 노드에 안 들어가는 이름은 **노드 오른쪽 바깥**에 쓴다(2026-11-28 — 짧은 활동은 78px 안에서
 * 한글 다섯 글자쯤에 잘려 무엇인지 알 수 없었다). 바깥 이름표의 폭은 트랙 배치에 포함한다 — 같은 줄의 다음
 * 노드가 그 위에 오지 않게.
 */
export interface NodeLabel {
  outside: boolean;
  /** 글자가 쓸 수 있는 폭. 안쪽이면 노드 폭에서 여백을 뺀 것, 바깥이면 이름 폭(최대 `OUTSIDE_LABEL_MAX`). */
  width: number;
}

/** 이름이 차지하는 폭과, 노드 안에 쓸 때 더 비워 둘 폭(달력일 표지 등). */
export interface LabelMeasure {
  width: number;
  reserve: number;
}

export interface NodeBox {
  id: string;
  phaseId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  track: number;
  label: NodeLabel;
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
  /** 이름표 폭 재기. 없으면 늘 안쪽(예전 동작). */
  measureLabel?: (activity: Activity) => LabelMeasure;
}

/**
 * 노드의 그려지는 폭. 작업은 **착수일 0시부터 종료일 끝까지** 정확히 — 같은 날 끝나면 같은 x 에서 끝난다.
 * 끄는 중 미리보기도 이 함수를 쓴다(갈리면 놓는 순간 노드가 튄다).
 */
export function nodeWidth(kind: Activity["kind"], s: Pick<ActivitySchedule, "es" | "ef">, scale: TimeScale): number {
  return kind === "milestone" ? MILESTONE_WIDTH : scale.span(s.es, s.ef);
}

/**
 * 기간 손잡이(오른쪽 끝) 자리. 노드가 좁으면 손잡이가 몸통을 다 덮어 옮기기를 잡을 수 없으므로
 * 안쪽은 폭의 절반까지만 먹고, 나머지는 끝 바깥으로 `outside` 만큼 내민다.
 */
export function resizeHandle(x: number, w: number, size: number, outside = 3): { x: number; width: number } {
  const inner = Math.min(size, w / 2);
  return { x: x + w - inner, width: inner + outside };
}

/** 이름표를 안에 둘지 바깥에 둘지. 순수 — 테스트가 붙는다. */
export function placeLabel(nodeWidth: number, measure: LabelMeasure | undefined): NodeLabel {
  const inside = Math.max(0, nodeWidth - LABEL_INSET);
  if (!measure || measure.width <= inside - measure.reserve) return { outside: false, width: Math.max(0, inside - (measure?.reserve ?? 0)) };
  return { outside: true, width: Math.min(measure.width, OUTSIDE_LABEL_MAX) };
}

/** ⊕ 손잡이 중심 — 노드 오른쪽, 바깥 이름표가 있으면 그 뒤(이름을 가리지 않게). */
export function handleCenter(node: Pick<NodeBox, "x" | "y" | "w" | "h" | "label">): { x: number; y: number } {
  return { x: occupiedEnd(node.x, node.w, node.label) + 12, y: node.y + node.h / 2 };
}

/** 노드가 트랙에서 차지하는 오른쪽 끝 — 바깥 이름표까지. */
export function occupiedEnd(x: number, w: number, label: NodeLabel): number {
  return x + w + (label.outside ? LABEL_GAP + label.width : 0);
}

/**
 * 단계마다 트랙을 쌓는다. 앞에서부터 들어갈 자리를 찾는 그리디 배치 —
 * 노드가 수백 개인 화면에서 이보다 정교할 이유가 없다.
 *
 * 주의: 겹침 판정은 **그려지는 폭**으로 한다 — 바깥 이름표까지. 날짜로는 안 겹쳐도
 * 이름표가 다음 노드에 걸리면 눈에 보이는 대로 트랙을 나눠야 한다.
 * 순서가 헷갈릴 수 있지만 연결선이 순서를 말해 준다.
 */
export function layoutFlow(input: LayoutInput): FlowLayout {
  const { phases, activities, scheduleById, scale, topOffset, measureLabel } = input;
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
        const w = nodeWidth(a.kind, s, scale);
        return { activity: a, x, w, label: placeLabel(w, measureLabel?.(a)) };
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
      trackEnds[track] = occupiedEnd(item.x, item.w, item.label);
      nodes[item.activity.id] = {
        id: item.activity.id,
        phaseId: phase.id,
        x: item.x,
        y: bandTop + track * ROW_HEIGHT,
        w: item.w,
        h: NODE_HEIGHT,
        track,
        label: item.label,
      };
    }

    const tracks = Math.max(1, trackEnds.length);
    const height = tracks * ROW_HEIGHT + BAND_PADDING * 2;
    bands.push({ phaseId: phase.id, y, h: height, tracks });
    y += height;
  }

  return { nodes, bands, height: y };
}

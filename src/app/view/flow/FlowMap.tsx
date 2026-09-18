/**
 * 시간축 관계 지도. 이 앱의 메인 화면이다.
 *
 * 가로축은 시간, 노드는 활동, 선은 선·후행. 연속성과 관계성을 한 화면에 담는 유일한 형태라
 * 이 배치를 골랐다(`docs/design/proposal.md`).
 *
 * 계산은 하지 않는다 — `schedule()` 결과를 읽어 그리기만 한다. 막대를 끌 때의 파급도
 * `core/preview.previewMove` 가 계산하고, 여기서는 좌표 변환과 그리기만 한다.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { formatShort, type PlainDate } from "../../core/date";
import { allGateStatuses } from "../../core/decisions";
import type { CairnDoc } from "../../core/doc";
import { ADOPTION_LABEL, BASIS_LABEL, TERM } from "../../core/labels";
import { describeDrag, previewDrag, type DragPreview } from "../../core/preview";
import type { ActivitySchedule, ScheduleResult } from "../../core/schedule";
import { FONT, GUTTER_WIDTH, HEADER_HEIGHT, T } from "../theme";
import { ARROW_LENGTH, edgeRoute } from "./edgePath";
import { layoutFlow, MIN_NODE_WIDTH, NODE_HEIGHT, ROW_HEIGHT, type NodeBox } from "./layout";
import { createScale, monthTicks, padDomain, weekTicks } from "./scale";
import { clipText } from "./text";

export interface FlowMapProps {
  doc: CairnDoc;
  result: ScheduleResult;
  pxPerDay: number;
  today: PlainDate;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  showUndecided: boolean;
  criticalOnly: boolean;
  /** 주지 않으면 읽기 전용이다 — 노드를 끌 수 없다. */
  onChange?: (next: CairnDoc, mergeKey?: string) => void;
}

/** 이만큼 움직이기 전에는 끌기가 아니라 클릭으로 본다. */
const DRAG_THRESHOLD_PX = 3;

interface DragState {
  id: string;
  pointerId: number;
  /** `move` 는 노드 몸통, `resize` 는 오른쪽 끝 손잡이. */
  mode: "move" | "resize";
  originClientX: number;
  /** `move` 면 원래 착수일, `resize` 면 원래 종료일. */
  anchor: PlainDate;
  dayDelta: number;
  moved: boolean;
}

/** 기간 손잡이 폭. */
const RESIZE_HANDLE = 8;

const NAME_SIZE = 12.2;
const META_SIZE = 10.6;
/** 게이트 레인 높이. 월 눈금 아래, 단계 띠 위. */
const GATE_LANE = 46;

/** 내보내기가 이 SVG 를 찾는 이름. 두 곳에 손으로 적으면 언젠가 갈라진다. */
export const FLOW_MAP_LABEL = `프로젝트 ${TERM.flowMap}`;

export function FlowMap(props: FlowMapProps) {
  const { doc, result, pxPerDay, today, selectedId, onSelect, showUndecided, criticalOnly, onChange } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  const [drag, setDrag] = useState<DragState | null>(null);

  const view = useMemo(() => {
    const domain = padDomain(result.projectStart, result.projectFinish);
    const scale = createScale(domain.start, domain.end, pxPerDay);
    const critical = new Set(result.criticalPath);

    const activities = doc.activities.filter((a) => {
      if (!result.byId[a.id]) return false;
      if (!showUndecided && a.adoption === "undecided") return false;
      if (criticalOnly && !critical.has(a.id) && a.adoption !== "undecided") return false;
      return true;
    });

    const layout = layoutFlow({
      phases: doc.phases,
      activities,
      scheduleById: result.byId,
      scale,
      topOffset: HEADER_HEIGHT + GATE_LANE,
    });

    const edges = doc.links.filter((l) => layout.nodes[l.from] && layout.nodes[l.to]);
    const gates = allGateStatuses(doc).filter((g) => result.byId[g.activityId]);
    return { scale, layout, edges, critical, gates };
  }, [doc, result, pxPerDay, showUndecided, criticalOnly]);

  const { scale, layout, edges, critical, gates } = view;

  // 후보 문서에 일정을 다시 돌린 결과. 끌린 날이 바뀔 때만 계산한다.
  const preview: DragPreview | null = useMemo(() => {
    if (!drag || !drag.moved) return null;
    try {
      return previewDrag(
        doc,
        result,
        { activityId: drag.id, mode: drag.mode, anchor: drag.anchor, dayDelta: drag.dayDelta },
        { today },
      );
    } catch {
      return null;
    }
  }, [drag, doc, result, today]);

  /**
   * 미리보기 중의 배치. **트랙(y)은 지금 것을 그대로 두고 x·폭만 후보 일정으로 바꾼다.**
   * 배치를 통째로 다시 계산하면 노드가 줄을 갈아타며 튀어서, 무엇이 밀렸는지 보이지 않는다.
   */
  const shown = useMemo(() => {
    if (!preview) return layout.nodes;
    const next: Record<string, NodeBox> = {};
    for (const [id, node] of Object.entries(layout.nodes)) {
      const after = preview.nextResult.byId[id];
      if (!after) {
        next[id] = node;
        continue;
      }
      next[id] = {
        ...node,
        x: scale.x(after.es),
        w: Math.max(scale.span(after.es, after.ef), MIN_NODE_WIDTH),
      };
    }
    return next;
  }, [preview, layout.nodes, scale]);

  useEffect(() => {
    if (!drag) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrag(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [drag]);

  const commitDrag = () => {
    if (preview?.changed) onChange?.(preview.next);
    setDrag(null);
  };

  const dragHandlers = (id: string, mode: "move" | "resize", anchor: PlainDate) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (!onChange || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      } catch {
        /* 캡처는 편의지 필수가 아니다 — 던지면 화면이 백지가 된다 */
      }
      setDrag({ id, pointerId: e.pointerId, mode, originClientX: e.clientX, anchor, dayDelta: 0, moved: false });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag || drag.id !== id || drag.mode !== mode || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.originClientX;
      if (!drag.moved && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      const dayDelta = Math.round(dx / pxPerDay);
      if (drag.moved && dayDelta === drag.dayDelta) return;
      setDrag({ ...drag, dayDelta, moved: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!drag || drag.id !== id) return;
      e.stopPropagation();
      commitDrag();
    },
    onPointerCancel: () => setDrag(null),
  });

  // 처음 한 번만 오늘 근처로 스크롤한다. 확대를 바꿀 때마다 튀면 성가시다.
  useEffect(() => {
    if (scrolled.current || !scrollRef.current) return;
    scrollRef.current.scrollLeft = Math.max(0, scale.x(today) - 360);
    scrolled.current = true;
  }, [scale, today]);

  const related = useMemo(() => {
    if (!selectedId) return null;
    const set = new Set([selectedId]);
    for (const l of edges) {
      if (l.from === selectedId) set.add(l.to);
      if (l.to === selectedId) set.add(l.from);
    }
    return set;
  }, [selectedId, edges]);

  const phaseColor = new Map(doc.phases.map((p) => [p.id, p.color]));
  const activityById = new Map(doc.activities.map((a) => [a.id, a]));
  const svgWidth = scale.width + 40;
  const svgHeight = layout.height + 16;
  const todayX = scale.x(today);

  const nodeOpacity = (id: string) => (related && !related.has(id) ? 0.62 : 1);

  return (
    <div
      ref={scrollRef}
      style={{ overflow: "auto", background: T.surface, position: "relative", height: "100%" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelect(null);
      }}
    >
      {preview && (
        <div
          style={{
            position: "sticky",
            top: 6,
            left: 6,
            zIndex: 8,
            width: "fit-content",
            maxWidth: "calc(100% - 12px)",
            margin: "6px 0 -34px 6px",
            padding: "6px 11px",
            borderRadius: 6,
            fontSize: 12,
            lineHeight: 1.5,
            background: preview.newlyOverdue.length > 0 ? "#FCF3F1" : T.surfaceAlt,
            border: `1px solid ${preview.newlyOverdue.length > 0 ? "#E8C9C4" : T.rule}`,
            color: preview.newlyOverdue.length > 0 ? T.critical : T.ink2,
            boxShadow: "0 2px 6px rgba(17,26,35,0.10)",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {preview.mode === "move" ? (
            <>
              <b style={{ color: T.ink }}>{preview.effective}</b> 로 옮기면 — {describeDrag(preview)}
            </>
          ) : (
            <>{describeDrag(preview)}</>
          )}
          <span style={{ color: T.ink3 }}> · 놓으면 확정, Esc 취소</span>
        </div>
      )}

      <div style={{ display: "flex", minWidth: "min-content" }}>
        {/* 단계 거터 — 가로로 스크롤해도 남아 있어야 한다 */}
        <div
          style={{
            position: "sticky",
            left: 0,
            zIndex: 3,
            flex: `0 0 ${GUTTER_WIDTH}px`,
            width: GUTTER_WIDTH,
            background: T.surface,
            borderRight: `1px solid ${T.rule}`,
          }}
        >
          <div
            style={{
              height: HEADER_HEIGHT + GATE_LANE,
              borderBottom: `1px solid ${T.ruleSoft}`,
              padding: "0 12px",
              display: "flex",
              alignItems: "flex-end",
              paddingBottom: 8,
              fontSize: 11,
              color: T.ink3,
            }}
          >
            게이트
          </div>
          {layout.bands.map((band) => {
            const phase = doc.phases.find((p) => p.id === band.phaseId)!;
            const inPhase = doc.activities.filter(
              (a) => a.phaseId === phase.id && a.adoption === "adopted",
            );
            const done = inPhase.filter((a) => a.status === "done").length;
            return (
              <div
                key={band.phaseId}
                style={{
                  height: band.h,
                  padding: "12px 12px 0",
                  position: "relative",
                  borderBottom: `1px solid ${T.ruleFaint}`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 3,
                    background: phase.color,
                  }}
                />
                <div style={{ fontWeight: 600, fontSize: 12.5, letterSpacing: "-0.01em" }}>
                  {phase.name}
                </div>
                <div style={{ marginTop: 6, height: 3, background: T.ruleSoft, borderRadius: 2 }}>
                  <div
                    style={{
                      height: "100%",
                      width: `${inPhase.length ? (done / inPhase.length) * 100 : 0}%`,
                      background: phase.color,
                      borderRadius: 2,
                    }}
                  />
                </div>
                <div style={{ marginTop: 4, fontSize: 11, color: T.ink3 }}>
                  {done} / {inPhase.length} 완료
                </div>
              </div>
            );
          })}
        </div>

        <svg
          width={svgWidth}
          height={svgHeight}
          role="img"
          aria-label={FLOW_MAP_LABEL}
          style={{ display: "block", font: FONT }}
        >
          <defs>
            {/* 화살촉은 선 두께와 무관하게 크기가 일정해야 하고(userSpaceOnUse),
                viewBox 크기를 marker 크기와 맞춰 배율을 1로 둔다 — docs/pitfalls.md */}
            {[
              ["arrow", T.edge],
              ["arrowCritical", T.critical],
            ].map(([id, fill]) => (
              <marker
                key={id}
                id={id}
                viewBox={`0 0 ${ARROW_LENGTH} 7`}
                refX={ARROW_LENGTH}
                refY={3.5}
                markerWidth={ARROW_LENGTH}
                markerHeight={7}
                markerUnits="userSpaceOnUse"
                orient="auto"
              >
                <path d={`M0.5,0.4 L${ARROW_LENGTH},3.5 L0.5,6.6 L2.9,3.5 Z`} fill={fill} />
              </marker>
            ))}
            <pattern id="floatGhost" width="6" height="6" patternUnits="userSpaceOnUse">
              <rect width="3" height="6" fill={T.ghost} />
            </pattern>
          </defs>

          {/* 월 눈금 */}
          {monthTicks(scale).map((tick, i) => (
            <g key={tick.date}>
              {i % 2 === 0 && (
                <rect x={tick.x} y={HEADER_HEIGHT} width={scale.pxPerDay * 31} height={layout.height} fill="#FBFCFD" />
              )}
              <line x1={tick.x} y1={HEADER_HEIGHT - 12} x2={tick.x} y2={layout.height} stroke="#E0E6EB" />
              <text x={tick.x + 8} y={24} fontSize={12} fontWeight={600} fill={T.ink2}>
                {tick.label}
              </text>
            </g>
          ))}
          {weekTicks(scale).map((x) => (
            <line key={x} x1={x} y1={HEADER_HEIGHT + GATE_LANE} x2={x} y2={layout.height} stroke="#F1F4F7" />
          ))}

          {/* 게이트 레인 — 다이아몬드에서 아래로 안내선이 내려가 어느 활동을 가로지르는지 보인다 */}
          {gates.map((gate) => {
            const s = preview?.nextResult.byId[gate.activityId] ?? result.byId[gate.activityId];
            const x = scale.x(s.ef);
            const color = gate.passable ? T.ok : T.critical;
            const name = activityById.get(gate.activityId)?.name ?? gate.activityId;
            return (
              <g key={gate.activityId} style={{ cursor: "pointer" }} onClick={() => onSelect(gate.activityId)}>
                <title>
                  {name} 게이트 · {gate.passable ? "조건 충족" : `조건 ${gate.met}/${gate.total}`}
                </title>
                <line
                  x1={x}
                  y1={HEADER_HEIGHT + 30}
                  x2={x}
                  y2={layout.height}
                  stroke={color}
                  strokeWidth={1}
                  strokeDasharray="2 5"
                  opacity={0.45}
                />
                <rect
                  x={x - 6}
                  y={HEADER_HEIGHT + 6}
                  width={12}
                  height={12}
                  transform={`rotate(45 ${x} ${HEADER_HEIGHT + 12})`}
                  fill={gate.passable ? color : T.surface}
                  stroke={color}
                  strokeWidth={1.6}
                />
                <text x={x + 11} y={HEADER_HEIGHT + 11} fontSize={11.5} fontWeight={600} fill={T.ink}>
                  {clipText(name, 160, 11.5)}
                </text>
                <text x={x + 11} y={HEADER_HEIGHT + 24} fontSize={10.5} fill={color}>
                  {formatShort(s.ef)} · {gate.passable ? "조건 충족" : `조건 ${gate.met}/${gate.total}`}
                </text>
              </g>
            );
          })}

          {/* 단계 띠 */}
          {layout.bands.map((band) => (
            <g key={band.phaseId}>
              <rect
                x={0}
                y={band.y}
                width={scale.width}
                height={band.h}
                fill={phaseColor.get(band.phaseId)}
                opacity={0.038}
              />
              <line
                x1={0}
                y1={band.y + band.h}
                x2={scale.width}
                y2={band.y + band.h}
                stroke={T.ruleSoft}
              />
            </g>
          ))}
          <line
            x1={0}
            y1={HEADER_HEIGHT + GATE_LANE}
            x2={scale.width}
            y2={HEADER_HEIGHT + GATE_LANE}
            stroke={T.rule}
          />

          {/* 연결선 */}
          {edges.map((link) => {
            const from = shown[link.from];
            const to = shown[link.to];
            const route = edgeRoute(from, to, ROW_HEIGHT);
            const isCritical = critical.has(link.from) && critical.has(link.to);
            const touched = selectedId === link.from || selectedId === link.to;
            const dim = selectedId != null && !touched;
            return (
              <path
                key={link.id}
                d={route.d}
                fill="none"
                stroke={isCritical ? T.critical : T.edge}
                strokeWidth={touched ? 2.2 : isCritical ? 1.8 : 1.1}
                opacity={dim ? 0.3 : isCritical ? 0.85 : 0.55}
                markerEnd={`url(#${isCritical ? "arrowCritical" : "arrow"})`}
              />
            );
          })}

          {/* 노드 */}
          {Object.values(shown).map((node) => {
            const base = layout.nodes[node.id];
            const after = preview?.nextResult.byId[node.id];
            const moved = preview?.shifted.find((m) => m.activityId === node.id);
            return (
              <ActivityNode
                key={node.id}
                node={node}
                origin={preview && (moved || node.id === preview.activityId) ? base : null}
                doc={doc}
                s={after ?? result.byId[node.id]}
                color={phaseColor.get(node.phaseId) ?? T.ink3}
                selected={node.id === selectedId}
                opacity={nodeOpacity(node.id)}
                critical={critical.has(node.id)}
                dragging={drag?.moved === true && drag.id === node.id}
                movedDays={moved?.days}
                overdue={preview?.newlyOverdue.includes(node.id) ?? false}
                draggable={Boolean(onChange)}
                handlers={dragHandlers(node.id, "move", result.byId[node.id].es)}
                resizeHandlers={dragHandlers(node.id, "resize", (after ?? result.byId[node.id]).ef)}
                resizing={drag?.moved === true && drag.id === node.id && drag.mode === "resize"}
                onSelect={(id) => { if (!drag?.moved) onSelect(id); }}
                name={activityById.get(node.id)?.name ?? node.id}
              />
            );
          })}

          {/* 오늘 */}
          <line
            x1={todayX}
            y1={HEADER_HEIGHT - 18}
            x2={todayX}
            y2={layout.height}
            stroke={T.critical}
            strokeWidth={1.4}
            strokeDasharray="5 4"
          />
          <rect x={todayX - 32} y={HEADER_HEIGHT - 34} width={64} height={16} rx={8} fill={T.critical} />
          <text x={todayX} y={HEADER_HEIGHT - 22} fontSize={10.5} textAnchor="middle" fill="#fff" fontWeight={600}>
            오늘 {formatShort(today)}
          </text>
        </svg>
      </div>
    </div>
  );
}

interface NodeProps {
  node: NodeBox;
  /** 미리보기 중 원래 자리. 어디서 얼마나 왔는지 점선으로 남긴다. */
  origin: NodeBox | null;
  doc: CairnDoc;
  /** 그릴 일정. 미리보기 중이면 후보 일정이다. */
  s: ActivitySchedule;
  color: string;
  name: string;
  selected: boolean;
  opacity: number;
  critical: boolean;
  dragging: boolean;
  movedDays?: number;
  overdue: boolean;
  draggable: boolean;
  handlers: PointerHandlers;
  resizeHandlers: PointerHandlers;
  resizing: boolean;
  onSelect: (id: string) => void;
}

interface PointerHandlers {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
}

function ActivityNode({
  node,
  origin,
  doc,
  s,
  color,
  name,
  selected,
  opacity,
  critical,
  dragging,
  movedDays,
  overdue,
  draggable,
  handlers,
  resizeHandlers,
  resizing,
  onSelect,
}: NodeProps) {
  const activity = doc.activities.find((a) => a.id === node.id)!;
  const undecided = activity.adoption === "undecided";
  const span = activity.kind === "milestone" ? formatShort(s.es) : `${formatShort(s.es)}–${formatShort(s.ef)}`;
  const meta = undecided
    ? ADOPTION_LABEL.undecided
    : movedDays !== undefined
      ? `${span} · +${movedDays}일 밀림`
      : `${span}${activity.party ? ` · ${activity.party}` : activity.owner ? ` · ${activity.owner}` : ""}`;

  return (
    <g
      tabIndex={0}
      role="button"
      aria-label={`${name} ${undecided ? ADOPTION_LABEL.undecided : `${s.es}부터 ${s.ef}까지`}`}
      style={{ cursor: draggable ? (dragging ? "grabbing" : "grab") : "pointer", opacity, touchAction: "none" }}
      {...handlers}
      onClick={() => onSelect(node.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(node.id);
        }
      }}
    >
      <title>
        {name} · {undecided ? ADOPTION_LABEL.undecided : `${s.es} – ${s.ef}`}
      </title>

      {/* 원래 자리 — 어디서 얼마나 왔는지 보여야 "얼마나 밀리나"를 눈으로 읽는다 */}
      {origin && (
        <rect
          x={origin.x}
          y={origin.y}
          width={origin.w}
          height={origin.h}
          rx={5}
          fill="none"
          stroke={T.ghost}
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      )}

      {/* 총여유 — 그만큼 늦어도 목표일이 유지되는 폭 */}
      {!undecided && s.totalFloat > 0 && (
        <rect
          x={node.x + node.w + 2}
          y={node.y + NODE_HEIGHT / 2 - 4}
          width={s.totalFloat * 8 * 1.4}
          height={8}
          rx={2}
          fill="url(#floatGhost)"
          opacity={0.5}
        />
      )}

      <rect
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx={5}
        fill={T.surface}
        stroke={overdue ? T.critical : undecided ? T.critical : dragging ? T.ink : selected ? "#2B5FA8" : T.rule}
        strokeWidth={selected || dragging || overdue ? 2 : 1}
        strokeDasharray={undecided ? "4 3" : undefined}
      />
      {activity.status === "done" && (
        <rect x={node.x} y={node.y} width={node.w} height={node.h} rx={5} fill={color} opacity={0.07} />
      )}
      {/* 마일스톤은 기간이 없다 — 왼쪽 띠 대신 마름모로 표시해 막대와 구별한다. */}
      {activity.kind === "milestone" ? (
        <rect
          x={node.x + 1}
          y={node.y + node.h / 2 - 4.5}
          width={9}
          height={9}
          transform={`rotate(45 ${node.x + 5.5} ${node.y + node.h / 2})`}
          fill={undecided ? T.critical : color}
        />
      ) : (
        <rect x={node.x} y={node.y} width={4} height={node.h} rx={2} fill={undecided ? T.critical : color} />
      )}
      {activity.status === "doing" && (
        <rect x={node.x + 1} y={node.y + node.h - 4} width={(node.w - 2) * 0.45} height={3} fill={color} />
      )}

      <text
        x={node.x + 11}
        y={node.y + 19}
        fontSize={NAME_SIZE}
        fontWeight={critical ? 600 : 500}
        fill={T.ink}
      >
        {clipText(name, node.w - 20 - (activity.basis === "calendardays" ? 26 : 0), NAME_SIZE)}
      </text>
      <text
        x={node.x + 11}
        y={node.y + 34}
        fontSize={META_SIZE}
        fill={overdue ? T.critical : movedDays !== undefined ? T.warn : undecided ? T.critical : T.ink3}
      >
        {clipText(meta, node.w - 20, META_SIZE)}
      </text>

      {activity.basis === "calendardays" && (
        <text
          x={node.x + node.w - 9}
          y={node.y + 19}
          fontSize={10.5}
          textAnchor="end"
          fill={T.warn}
          fontWeight={600}
        >
          {BASIS_LABEL.calendardays.slice(0, 2)}
        </text>
      )}
      {/* 실적이 있는 노드 — 왼쪽 띠를 두 겹으로. 날짜가 계획이 아니라 사실이라는 표시 */}
      {(s.started || s.finished) && activity.kind !== "milestone" && (
        <rect x={node.x + 5} y={node.y + 3} width={2} height={node.h - 6} rx={1} fill={s.finished ? T.ok : T.ink2} opacity={0.9}>
          <title>{s.finished ? "종료 실적으로 계산" : "착수 실적으로 계산"}</title>
        </rect>
      )}
      {activity.status === "done" && (
        <path
          d={`M${node.x + node.w - 17},${node.y + 13} l3.4,3.6 l6.6,-7`}
          stroke={T.ok}
          strokeWidth={1.9}
          fill="none"
          strokeLinecap="round"
        />
      )}

      {/* 기간 손잡이 — 노드 오른쪽 끝. 마일스톤은 폭이 없어 붙이지 않는다. */}
      {draggable && activity.kind !== "milestone" && (
        <rect
          {...resizeHandlers}
          x={node.x + node.w - RESIZE_HANDLE}
          y={node.y}
          width={RESIZE_HANDLE}
          height={node.h}
          rx={3}
          fill={resizing ? T.ink : "transparent"}
          opacity={resizing ? 0.25 : 1}
          style={{ cursor: "ew-resize", touchAction: "none" }}
        >
          <title>끌어서 기간 바꾸기 (Esc 취소)</title>
        </rect>
      )}
    </g>
  );
}

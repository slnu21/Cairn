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
import type { Activity, CairnDoc } from "../../core/doc";
import { addLink } from "../../core/edit";
import { ADOPTION_LABEL, BASIS_LABEL, TERM } from "../../core/labels";
import { describeDrag, previewDrag, type DragPreview } from "../../core/preview";
import type { ActivitySchedule, ScheduleResult } from "../../core/schedule";
import { FONT, GUTTER_WIDTH, HEADER_HEIGHT, T } from "../theme";
import { ARROW_LENGTH, linkRoute } from "./edgePath";
import { handleCenter, LABEL_GAP, LABEL_INSET, layoutFlow, NODE_HEIGHT, nodeWidth, occupiedEnd, resizeHandle, ROW_HEIGHT, type NodeBox } from "./layout";
import { createScale, monthTicks, padDomain, weekTicks } from "./scale";
import { usePan, useWheelZoom } from "./viewport";
import { clipText, textWidth } from "./text";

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
  /** Ctrl+휠 확대·축소. 주지 않으면 휠은 그냥 스크롤이다. */
  onZoom?: (pxPerDay: number) => void;
  /** 선택한 활동의 ⊕ 를 눌렀다 — 그 뒤에 이어 넣기. */
  onStartChain?: (id: string) => void;
  /** 잇기 모드(C). 켜져 있으면 노드를 차례로 눌러 잇는다 — 끌기는 멈춘다. */
  connectMode?: boolean;
  /** 잇기에 실패했을 때(순환·이미 이어짐) 이유를 알린다. */
  onError?: (message: string) => void;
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
/** 노드 안 오른쪽 위 "달력" 표지가 차지하는 폭. */
const CALENDAR_BADGE = 26;
/** 게이트 레인 높이. 월 눈금 아래, 단계 띠 위. */
const GATE_LANE = 46;

/** 내보내기가 이 SVG 를 찾는 이름. 두 곳에 손으로 적으면 언젠가 갈라진다. */
export const FLOW_MAP_LABEL = `프로젝트 ${TERM.flowMap}`;

export function FlowMap(props: FlowMapProps) {
  const { doc, result, pxPerDay, today, selectedId, onSelect, showUndecided, criticalOnly, onChange, onZoom, onStartChain, connectMode = false, onError } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  /** ⊕ 를 끌고 있는 동안 선 끝(그림 좌표). */
  const [wire, setWire] = useState<{ from: string; x: number; y: number; target: string | null } | null>(null);
  /** 잇기 모드에서 다음 연결이 출발할 활동. */
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  /** 스크롤 상자의 보이는 크기 — 축소해도 띠가 빈 곳 없이 끝까지 가게 그림을 그만큼 늘린다. */
  const [viewSize, setViewSize] = useState({ w: 0, h: 0 });
  /** 배경 끌기(손으로 밀기) — `viewport.usePan`, 일정표와 같다. */
  const pan = usePan(scrollRef);
  const panning = pan.panning;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setViewSize((v) => (v.w === el.clientWidth && v.h === el.clientHeight ? v : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Ctrl+휠 확대·축소, 단추로 바꾸면 가운데 고정 — `viewport.useWheelZoom`, 일정표와 같다
  useWheelZoom(scrollRef, pxPerDay, onZoom, GUTTER_WIDTH);

  useEffect(() => {
    if (!connectMode) setConnectFrom(null);
    else setConnectFrom((f) => f ?? selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectMode]);

  /** 잇는다 — 규칙(순환·중복)은 `core/edit.addLink`. 실패하면 이유를 알린다. */
  const link = (from: string, to: string): boolean => {
    if (!onChange || from === to) return false;
    try {
      onChange(addLink(doc, { from, to }));
      return true;
    } catch (e) {
      onError?.((e as Error).message);
      return false;
    }
  };

  /** 잇기 모드에서 노드를 눌렀다. 보통 클릭은 이어 가고, Shift+클릭은 출발점을 그대로 두고 갈라진다. */
  const connectClick = (id: string, shift: boolean) => {
    if (!connectFrom) {
      setConnectFrom(id);
      onSelect(id);
      return;
    }
    if (connectFrom === id) return;
    const ok = link(connectFrom, id);
    if (ok && !shift) setConnectFrom(id);
    onSelect(shift ? connectFrom : id);
  };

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
      // 노드에 안 들어가는 이름은 바깥에 쓴다 — 달력일 표지(오른쪽 위 "달력")만큼은 안에서 비워 둔다
      measureLabel: (a) => ({ width: textWidth(a.name, NAME_SIZE), reserve: a.basis === "calendardays" ? CALENDAR_BADGE : 0 }),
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
    const kindOf = new Map(doc.activities.map((a) => [a.id, a.kind]));
    for (const [id, node] of Object.entries(layout.nodes)) {
      const after = preview.nextResult.byId[id];
      if (!after) {
        next[id] = node;
        continue;
      }
      next[id] = {
        ...node,
        x: scale.x(after.es),
        w: nodeWidth(kindOf.get(id) ?? "task", after, scale),
      };
    }
    return next;
  }, [preview, layout.nodes, scale, doc.activities]);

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
      if (!onChange || e.button !== 0 || connectMode) return;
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

  // 고른 활동이 화면 밖이면 보이는 곳으로 — 이어 넣은 활동은 대개 오른쪽 끝에 생긴다
  useEffect(() => {
    const el = scrollRef.current;
    const node = selectedId ? layout.nodes[selectedId] : undefined;
    if (!el || !node) return;
    // 조금이라도 보이면 그대로 둔다 — 눌러서 고른 활동이 스크롤로 튀면 성가시다
    const left = node.x + GUTTER_WIDTH;
    const right = left + node.w;
    if (right < el.scrollLeft + GUTTER_WIDTH || left > el.scrollLeft + el.clientWidth - 40) {
      el.scrollTo({ left: Math.max(0, left - GUTTER_WIDTH - 120), behavior: "smooth" });
    }
    const top = node.y;
    if (top + node.h < el.scrollTop || top > el.scrollTop + el.clientHeight - 20) {
      el.scrollTo({ top: Math.max(0, top - 120), behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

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
  const activityById = useMemo(() => new Map(doc.activities.map((a) => [a.id, a])), [doc.activities]);
  // 그림은 적어도 보이는 칸만큼 — 남는 가로는 띠를 늘리고, 남는 세로는 마지막 단계 띠가 채운다
  const svgWidth = Math.max(scale.width + 40, viewSize.w - GUTTER_WIDTH);
  const svgHeight = Math.max(layout.height + 16, viewSize.h);
  const bottom = svgHeight;
  const bands = layout.bands.map((b, i) =>
    i === layout.bands.length - 1 ? { ...b, h: b.h + Math.max(0, svgHeight - (b.y + b.h)) } : b,
  );
  const todayX = scale.x(today);

  const nodeOpacity = (id: string) => (related && !related.has(id) ? 0.62 : 1);

  /** ⊕ 끌기 — 놓은 자리의 노드에 잇는다. 노드는 `data-activity-id` 로 찾는다. */
  const svgPoint = (e: React.PointerEvent) => {
    const box = (e.currentTarget as Element).closest("svg")!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const targetAt = (e: React.PointerEvent): string | null => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-activity-id]");
    return hit?.getAttribute("data-activity-id") ?? null;
  };
  const selectedNode = selectedId ? shown[selectedId] : undefined;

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
            background: preview.newlyOverdue.length > 0 ? T.criticalBg : T.surfaceAlt,
            border: `1px solid ${preview.newlyOverdue.length > 0 ? T.criticalLine : T.rule}`,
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

      {connectMode && (
        <div
          aria-live="polite"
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
            background: T.act,
            color: T.onStrong,
            boxShadow: "0 2px 6px rgba(17,26,35,0.15)",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          <b>잇기 모드</b> —{" "}
          {connectFrom ? (
            <>
              <b>{activityById.get(connectFrom)?.name}</b> 다음에 올 활동을 누르세요 · Shift+클릭 나란히
            </>
          ) : (
            "첫 활동을 누르세요"
          )}{" "}
          · Esc 끝
        </div>
      )}

      <div style={{ display: "flex", minWidth: "min-content" }}>
        {/* 단계 거터 — 가로로 스크롤해도 남아 있어야 한다 */}
        <div
          style={{
            position: "sticky",
            left: 0,
            zIndex: 3,
            userSelect: "none",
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
          {bands.map((band) => {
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
                  background: `color-mix(in srgb, ${phase.color} 6%, ${T.surface})`,
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 4,
                    background: phase.color,
                  }}
                />
                <div style={{ display: "inline-block", fontWeight: 700, fontSize: 11.5, letterSpacing: "-0.01em", color: "#fff", background: phase.color, borderRadius: 999, padding: "1px 9px", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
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
          style={{ display: "block", font: FONT, cursor: panning ? "grabbing" : connectMode ? "crosshair" : "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none" }}
          onPointerDown={(e) => {
            // 배경을 잡으면 화면을 민다(왼쪽·가운데 단추). 활동·⊕·게이트 위에서는 각자의 일을 한다
            if (wire) return;
            if ((e.target as Element).closest('[role="button"], [data-gate]')) return;
            pan.start(e);
          }}
          onPointerMove={(e) => {
            if (pan.move(e)) return;
            if (!wire) return;
            const p = svgPoint(e);
            setWire({ ...wire, ...p, target: targetAt(e) });
          }}
          onPointerUp={(e) => {
            const panned = pan.end(e);
            if (panned) {
              // 끌지 않고 배경만 눌렀으면 선택을 푼다 — 예전 빈 곳 클릭과 같다
              if (!panned.moved && !connectMode) onSelect(null);
              return;
            }
            if (!wire) return;
            const target = targetAt(e);
            if (target && target !== wire.from) link(wire.from, target);
            setWire(null);
          }}
          onPointerCancel={() => pan.cancel()}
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

          {/* 그림으로 내보낼 때만 쓰는 단계 이름 칸(화면에서는 숨김). 화면의 거터는 SVG 밖 HTML 이라 그림에
              빠졌다 — `view/export/flowImage` 가 이 그룹을 꺼내 그림 왼쪽에 붙인다. 좌표는 거터 기준(0~GUTTER_WIDTH). */}
          <g data-export-gutter="" display="none">
            <rect x={0} y={0} width={GUTTER_WIDTH} height={svgHeight} fill={T.surface} />
            <text x={12} y={HEADER_HEIGHT + GATE_LANE - 9} fontSize={11} fill={T.ink3}>
              게이트
            </text>
            {bands.map((band) => {
              const phase = doc.phases.find((p) => p.id === band.phaseId)!;
              const inPhase = doc.activities.filter((a) => a.phaseId === phase.id && a.adoption === "adopted");
              const done = inPhase.filter((a) => a.status === "done").length;
              return (
                <g key={band.phaseId}>
                  <rect x={0} y={band.y} width={GUTTER_WIDTH} height={band.h} fill={phase.color} opacity={0.06} />
                  <rect x={0} y={band.y} width={4} height={band.h} fill={phase.color} />
                  <text x={12} y={band.y + 26} fontSize={12.5} fontWeight={700} fill={phase.color}>
                    {clipText(phase.name, GUTTER_WIDTH - 20, 12.5)}
                  </text>
                  <text x={12} y={band.y + 44} fontSize={11} fill={T.ink3}>
                    {done} / {inPhase.length} 완료
                  </text>
                  <line x1={0} y1={band.y + band.h} x2={GUTTER_WIDTH} y2={band.y + band.h} stroke={T.ruleFaint} />
                </g>
              );
            })}
            <line x1={GUTTER_WIDTH - 0.5} y1={0} x2={GUTTER_WIDTH - 0.5} y2={svgHeight} stroke={T.rule} />
          </g>

          {/* 월 눈금 */}
          {monthTicks(scale).map((tick, i) => (
            <g key={tick.date}>
              {i % 2 === 0 && (
                <rect x={tick.x} y={HEADER_HEIGHT} width={scale.pxPerDay * 31} height={bottom} fill="#FBFCFD" />
              )}
              <line x1={tick.x} y1={HEADER_HEIGHT - 12} x2={tick.x} y2={bottom} stroke="#E0E6EB" />
              <text x={tick.x + 8} y={24} fontSize={12} fontWeight={600} fill={T.ink2}>
                {tick.label}
              </text>
            </g>
          ))}
          {weekTicks(scale).map((x) => (
            <line key={x} x1={x} y1={HEADER_HEIGHT + GATE_LANE} x2={x} y2={bottom} stroke="#F1F4F7" />
          ))}

          {/* 게이트 레인 — 다이아몬드에서 아래로 안내선이 내려가 어느 활동을 가로지르는지 보인다 */}
          {gates.map((gate) => {
            const s = preview?.nextResult.byId[gate.activityId] ?? result.byId[gate.activityId];
            const x = scale.x(s.ef);
            const color = gate.passable ? T.ok : T.critical;
            const name = activityById.get(gate.activityId)?.name ?? gate.activityId;
            return (
              <g key={gate.activityId} data-gate style={{ cursor: "pointer" }} onClick={() => onSelect(gate.activityId)}>
                <title>
                  {name} 게이트 · {gate.passable ? "조건 충족" : `조건 ${gate.met}/${gate.total}`}
                </title>
                <line
                  x1={x}
                  y1={HEADER_HEIGHT + 30}
                  x2={x}
                  y2={bottom}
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

          {/* 단계 띠 — 그림 끝까지 */}
          {bands.map((band) => (
            <g key={band.phaseId}>
              <rect
                x={0}
                y={band.y}
                width={svgWidth}
                height={band.h}
                fill={phaseColor.get(band.phaseId)}
                opacity={0.06}
              />
              <line
                x1={0}
                y1={band.y + band.h}
                x2={svgWidth}
                y2={band.y + band.h}
                stroke={T.ruleSoft}
              />
            </g>
          ))}
          <line
            x1={0}
            y1={HEADER_HEIGHT + GATE_LANE}
            x2={svgWidth}
            y2={HEADER_HEIGHT + GATE_LANE}
            stroke={T.rule}
          />

          {/* 연결선 */}
          {edges.map((link) => {
            const from = shown[link.from];
            const to = shown[link.to];
            // 선이 붙는 끝이 곧 유형이다 — 시작은 왼쪽, 종료는 오른쪽(이슈 #4)
            const route = linkRoute(from, to, link.type, ROW_HEIGHT);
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
                activity={activityById.get(node.id)!}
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
                onSelect={(id, shift) => {
                  if (connectMode) connectClick(id, shift);
                  else if (!drag?.moved) onSelect(id);
                }}
                name={activityById.get(node.id)?.name ?? node.id}
                connectSource={connectMode && connectFrom === node.id}
                wireTarget={wire?.target === node.id && wire.from !== node.id}
              />
            );
          })}

          {/* ⊕ — 누르면 뒤에 이어 넣기, 끌어서 다른 활동에 놓으면 연결 */}
          {selectedNode && onChange && !connectMode && !drag?.moved && (
            <g
              role="button"
              aria-label="뒤에 이어 넣기 (끌면 연결)"
              style={{ cursor: "pointer", touchAction: "none" }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                try {
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                } catch {
                  /* 캡처는 편의 */
                }
                const p = svgPoint(e);
                setWire({ from: selectedNode.id, x: p.x, y: p.y, target: null });
              }}
              onPointerMove={(e) => {
                if (!wire) return;
                const p = svgPoint(e);
                setWire({ ...wire, ...p, target: targetAt(e) });
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                if (!wire) return;
                const p = svgPoint(e);
                const h = handleCenter(selectedNode);
                const moved = Math.hypot(p.x - h.x, p.y - h.y) > 8;
                const target = targetAt(e);
                setWire(null);
                if (!moved) onStartChain?.(selectedNode.id);
                else if (target && target !== selectedNode.id) link(selectedNode.id, target);
              }}
            >
              <title>누르면 뒤에 이어 넣기 · 끌어서 다른 활동에 놓으면 연결</title>
              <circle cx={handleCenter(selectedNode).x} cy={handleCenter(selectedNode).y} r={10} fill={T.act} stroke={T.surface} strokeWidth={2} />
              <path
                d={`M${handleCenter(selectedNode).x - 5},${handleCenter(selectedNode).y} h10 M${handleCenter(selectedNode).x},${handleCenter(selectedNode).y - 5} v10`}
                stroke={T.onStrong}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </g>
          )}
          {wire && shown[wire.from] && (
            <line
              x1={shown[wire.from].x + shown[wire.from].w + 12}
              y1={shown[wire.from].y + shown[wire.from].h / 2}
              x2={wire.x}
              y2={wire.y}
              stroke={T.act}
              strokeWidth={1.8}
              strokeDasharray="5 4"
              pointerEvents="none"
            />
          )}

          {/* 오늘 */}
          <line
            x1={todayX}
            y1={HEADER_HEIGHT - 18}
            x2={todayX}
            y2={bottom}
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
  activity: Activity;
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
  onSelect: (id: string, shift: boolean) => void;
  /** 잇기 모드에서 다음 연결이 출발할 활동. */
  connectSource?: boolean;
  /** ⊕ 를 끌어 이 노드 위에 있다. */
  wireTarget?: boolean;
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
  activity,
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
  connectSource = false,
  wireTarget = false,
}: NodeProps) {
  const undecided = activity.adoption === "undecided";
  const span = activity.kind === "milestone" ? formatShort(s.es) : `${formatShort(s.es)}–${formatShort(s.ef)}`;
  // 노드 폭은 날짜 그대로라 짧은 활동은 좁다(이슈 #2). 안쪽 장식은 들어갈 때만 그리고,
  // "달력" 표지가 안 들어가면 메타 줄 끝에 붙인다 — 달력일이라는 사실은 사라지면 안 된다.
  const badgeInside = activity.basis === "calendardays" && node.w >= LABEL_INSET + CALENDAR_BADGE;
  const badgeInMeta = activity.basis === "calendardays" && !badgeInside;
  const handle = resizeHandle(node.x, node.w, RESIZE_HANDLE);
  const metaBase = undecided
    ? ADOPTION_LABEL.undecided
    : movedDays !== undefined
      ? `${span} · +${movedDays}일 밀림`
      : `${span}${activity.party ? ` · ${activity.party}` : activity.owner ? ` · ${activity.owner}` : ""}`;
  const meta = badgeInMeta ? `${metaBase} · ${BASIS_LABEL.calendardays.slice(0, 2)}` : metaBase;
  // 이름표 — 안에 안 들어가면 오른쪽 바깥(`layout.placeLabel`). 끄는 동안 폭이 바뀌어도 안쪽 폭은 그 자리에서 다시 잰다
  const outside = node.label.outside;
  const labelX = outside ? node.x + node.w + LABEL_GAP : node.x + 11;
  const nameWidth = outside ? node.label.width : node.w - LABEL_INSET - (badgeInside ? CALENDAR_BADGE : 0);

  return (
    <g
      tabIndex={0}
      role="button"
      data-activity-id={node.id}
      aria-label={`${name} ${undecided ? ADOPTION_LABEL.undecided : `${s.es}부터 ${s.ef}까지`}`}
      style={{ cursor: draggable ? (dragging ? "grabbing" : "grab") : "pointer", opacity, touchAction: "none" }}
      {...handlers}
      onClick={(e) => onSelect(node.id, e.shiftKey)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(node.id, e.shiftKey);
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
          x={occupiedEnd(node.x, node.w, node.label) + 2}
          y={node.y + NODE_HEIGHT / 2 - 4}
          width={s.totalFloat * 8 * 1.4}
          height={8}
          rx={2}
          fill="url(#floatGhost)"
          opacity={0.5}
        />
      )}

      {/* 잡는 자리 — 노드부터 바깥 이름표 끝까지. 노드 폭이 날짜 그대로라 짧은 활동은 몇 px 뿐이고,
          이름표 글자 사이 틈은 클릭이 배경으로 샌다(이슈 #2) */}
      {outside && (
        <rect x={node.x} y={node.y} width={occupiedEnd(node.x, node.w, node.label) - node.x} height={node.h} fill="transparent" />
      )}
      {(selected || connectSource || wireTarget) && (
        <rect x={node.x - 4} y={node.y - 4} width={occupiedEnd(node.x, node.w, node.label) - node.x + 8} height={node.h + 8} rx={8} fill={T.actBg} stroke={T.act} strokeOpacity={0.4} />
      )}
      <rect
        x={node.x}
        y={node.y}
        width={node.w}
        height={node.h}
        rx={5}
        fill={undecided ? T.criticalBg : T.surface}
        stroke={overdue ? T.critical : selected || connectSource || wireTarget ? T.act : undecided ? T.critical : dragging ? T.ink : T.rule}
        strokeWidth={selected || dragging || overdue || connectSource || wireTarget ? 2 : undecided ? 1.3 : 1}
        strokeDasharray={undecided && !selected ? "4 3" : undefined}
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
        <rect x={node.x} y={node.y} width={Math.min(4, node.w)} height={node.h} rx={2} fill={undecided ? T.critical : color} />
      )}
      {activity.status === "doing" && (
        <rect x={node.x + 1} y={node.y + node.h - 4} width={(node.w - 2) * 0.45} height={3} fill={color} />
      )}

      <text
        x={labelX}
        y={node.y + 19}
        fontSize={NAME_SIZE}
        fontWeight={critical ? 600 : 500}
        fill={T.ink}
        // 바깥 이름표는 연결선 위에 놓일 수 있다 — 바탕색 테로 글자를 띄운다
        {...(outside ? { stroke: T.surface, strokeWidth: 3, paintOrder: "stroke", strokeLinejoin: "round" } : {})}
      >
        {clipText(name, nameWidth, NAME_SIZE)}
      </text>
      <text
        x={labelX}
        y={node.y + 34}
        fontSize={META_SIZE}
        fill={overdue ? T.critical : movedDays !== undefined ? T.warn : undecided ? T.critical : T.ink3}
        {...(outside ? { stroke: T.surface, strokeWidth: 3, paintOrder: "stroke", strokeLinejoin: "round" } : {})}
      >
        {clipText(meta, outside ? node.label.width : node.w - LABEL_INSET, META_SIZE)}
      </text>

      {badgeInside && (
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
      {(s.started || s.finished) && activity.kind !== "milestone" && node.w >= 10 && (
        <rect x={node.x + 5} y={node.y + 3} width={2} height={node.h - 6} rx={1} fill={s.finished ? T.ok : T.ink2} opacity={0.9}>
          <title>{s.finished ? "종료 실적으로 계산" : "착수 실적으로 계산"}</title>
        </rect>
      )}
      {activity.status === "done" && node.w >= 24 && (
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
          x={handle.x}
          y={node.y}
          width={handle.width}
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

/**
 * 타임라인 — 날짜를 읽는 화면.
 *
 * 흐름 지도가 "무엇과 이어지나"를 답한다면 여기는 "언제인가"를 답한다.
 * 관계는 그리지 않는다 — 그건 흐름 지도의 일이고, 여기서 또 그리면 둘 다 지저분해진다.
 *
 * 막대를 끌면 **놓기 전에 무엇이 밀리는지 먼저 보여준다.** 계산은 전부
 * `core/preview.previewMove` 에 있고 여기서는 좌표 → 날짜 변환과 그리기만 한다.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { PlainDate } from "../../core/date";
import type { CairnDoc } from "../../core/doc";
import { ADOPTION_LABEL } from "../../core/labels";
import { planGroups } from "../../core/planOrder";
import { describeDrag, previewDrag, type DragPreview } from "../../core/preview";
import type { ScheduleResult } from "../../core/schedule";
import { resizeHandle } from "../flow/layout";
import { createScale, monthTicks, padDomain } from "../flow/scale";
import { usePan, useWheelZoom } from "../flow/viewport";
import { T } from "../theme";

export interface TimelineProps {
  doc: CairnDoc;
  result: ScheduleResult;
  pxPerDay: number;
  today: PlainDate;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** 주지 않으면 읽기 전용이다 — 막대를 끌 수 없다. */
  onChange?: (next: CairnDoc, mergeKey?: string) => void;
  /** Ctrl+휠로 바꾼 배율. 주지 않으면 휠 확대가 없다. */
  onZoom?: (pxPerDay: number) => void;
}

const NAME_WIDTH = 232;
const ROW = 30;
const HEADER = 28;
/** 이만큼 움직이기 전에는 끌기가 아니라 클릭으로 본다. */
const DRAG_THRESHOLD_PX = 3;

interface DragState {
  id: string;
  pointerId: number;
  /** `move` 는 막대 몸통, `resize` 는 오른쪽 끝 손잡이. */
  mode: "move" | "resize";
  originClientX: number;
  /** `move` 면 원래 착수일, `resize` 면 원래 종료일. */
  anchor: PlainDate;
  dayDelta: number;
  moved: boolean;
}

/** 기간 손잡이 폭. 이보다 좁으면 잡기 어렵고, 넓으면 짧은 막대가 통째로 손잡이가 된다. */
const RESIZE_HANDLE = 7;

export function Timeline({ doc, result, pxPerDay, today, selectedId, onSelect, onChange, onZoom }: TimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // 흐름도와 같은 이동 — Ctrl+휠 확대·축소(단추로 바꾸면 가운데 고정), 배경 끌어 밀기
  useWheelZoom(scrollRef, pxPerDay, onZoom, NAME_WIDTH);
  const pan = usePan(scrollRef);
  /** 끌어 민 뒤의 click 은 줄 고르기로 세지 않는다. */
  const swallowClick = useRef(false);
  const scrolled = useRef(false);
  const [drag, setDrag] = useState<DragState | null>(null);

  // 후보 문서에 `schedule()` 을 돌린 결과. 끌린 날이 바뀔 때만 다시 계산한다.
  // `today` 를 App 과 똑같이 넘긴다 — 옵션이 갈리면 "밀렸다"가 화면과 어긋난다.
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
      // 끌던 중에 문서가 바뀌어 활동이 사라지는 경우. 미리보기만 접는다.
      return null;
    }
  }, [drag, doc, result, today]);

  // 끌던 중 Esc 로 취소. 놓기 전이면 문서는 손대지 않았으므로 상태만 버리면 된다.
  useEffect(() => {
    if (!drag) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrag(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drag]);

  const commitDrag = () => {
    if (preview?.changed) onChange?.(preview.next);
    setDrag(null);
  };

  /** 몸통(옮기기)과 오른쪽 손잡이(기간)가 같은 핸들러를 mode 만 바꿔 쓴다. */
  const handlers = (id: string, mode: "move" | "resize", anchor: PlainDate) => ({
    // 막대 위에서는 화면을 밀지 않는다 — 막대를 끈다
    "data-tl-bar": true,
    onPointerDown: (e: React.PointerEvent) => {
      if (!onChange || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      // 포인터가 이미 사라졌으면 던진다. 이벤트 핸들러에서 던지면 React 가
      // 트리를 통째로 버려 화면이 백지가 된다 — 캡처는 편의지 필수가 아니다.
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* 캡처 없이도 같은 요소 위에서는 끌린다 */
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

  const domain = padDomain(result.projectStart, result.projectFinish);
  const scale = createScale(domain.start, domain.end, pxPerDay);
  const fieldWidth = scale.width + 120; // 오른쪽 라벨이 잘리지 않게
  const critical = new Set(result.criticalPath);

  useEffect(() => {
    if (scrolled.current || !scrollRef.current) return;
    scrollRef.current.scrollLeft = Math.max(0, scale.x(today) - 320);
    scrolled.current = true;
  }, [scale, today]);

  // 줄마다 find 로 찾으면 활동 수의 제곱이다 — 끄는 동안 날이 바뀔 때마다 다시 그린다(이슈 #6)
  const activityById = useMemo(() => new Map(doc.activities.map((a) => [a.id, a])), [doc.activities]);
  const phaseById = useMemo(() => new Map(doc.phases.map((p) => [p.id, p])), [doc.phases]);
  const rows: Array<{ kind: "phase"; id: string; name: string; color: string } | { kind: "activity"; id: string }> = [];
  // 단계 → 시작일 순(`core/planOrder`) — 표·CSV·엑셀과 같은 순서
  for (const { phase, ids } of planGroups(doc, result)) {
    rows.push({ kind: "phase", id: phase.id, name: phase.name, color: phase.color });
    for (const id of ids) rows.push({ kind: "activity", id });
  }

  const todayX = scale.x(today);

  return (
    <div
      ref={scrollRef}
      role="region"
      aria-label="일정표"
      style={{ overflow: "auto", height: "100%", background: T.surface, cursor: pan.panning ? "grabbing" : undefined }}
      onPointerDown={(e) => {
        if ((e.target as Element).closest("[data-tl-bar], button, input, a")) return;
        pan.start(e);
      }}
      onPointerMove={(e) => void pan.move(e)}
      onPointerUp={(e) => {
        if (pan.end(e)?.moved) swallowClick.current = true;
      }}
      onPointerCancel={() => pan.cancel()}
      onClickCapture={(e) => {
        if (!swallowClick.current) return;
        swallowClick.current = false;
        e.stopPropagation();
      }}
    >
      <div style={{ display: "flex", minWidth: "min-content", position: "sticky", top: 0, zIndex: 4, background: T.surfaceAlt, borderBottom: `1px solid ${T.rule}` }}>
        <div
          style={{
            position: "sticky",
            left: 0,
            zIndex: 5,
            flex: `0 0 ${NAME_WIDTH}px`,
            width: NAME_WIDTH,
            padding: "0 12px",
            height: HEADER,
            lineHeight: `${HEADER}px`,
            fontSize: 11.5,
            fontWeight: 600,
            color: T.ink2,
            background: T.surfaceAlt,
            borderRight: `1px solid ${T.rule}`,
          }}
        >
          단계 · 활동
        </div>
        <div style={{ position: "relative", width: fieldWidth, height: HEADER }}>
          {monthTicks(scale).map((tick) => (
            <span key={tick.date}>
              <span
                style={{ position: "absolute", left: tick.x, top: 0, bottom: 0, borderLeft: `1px solid ${T.ruleSoft}` }}
              />
              <span
                style={{ position: "absolute", left: tick.x + 6, top: 5, fontSize: 11.5, fontWeight: 600, color: T.ink2 }}
              >
                {tick.label}
              </span>
            </span>
          ))}
        </div>
      </div>

      {preview && (
        <div
          style={{
            position: "sticky",
            top: HEADER,
            left: 0,
            zIndex: 6,
            width: NAME_WIDTH + 420,
            margin: "6px 0 0 12px",
            padding: "6px 11px",
            borderRadius: 6,
            fontSize: 12,
            lineHeight: 1.5,
            background: preview.newlyOverdue.length > 0 ? T.criticalBg : T.surfaceAlt,
            border: `1px solid ${preview.newlyOverdue.length > 0 ? T.criticalLine : T.rule}`,
            color: preview.newlyOverdue.length > 0 ? T.critical : T.ink2,
            pointerEvents: "none",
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

      {rows.map((row) => {
        if (row.kind === "phase") {
          return (
            <div key={`p-${row.id}`} style={{ display: "flex", minWidth: "min-content", height: ROW, background: T.surfaceAlt, borderBottom: `1px solid ${T.ruleSoft}` }}>
              <div
                style={{
                  position: "sticky",
                  left: 0,
                  zIndex: 2,
                  flex: `0 0 ${NAME_WIDTH}px`,
                  width: NAME_WIDTH,
                  padding: "0 12px",
                  lineHeight: `${ROW}px`,
                  fontSize: 12.5,
                  fontWeight: 600,
                  background: T.surfaceAlt,
                  borderRight: `1px solid ${T.rule}`,
                }}
              >
                <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: row.color, marginRight: 8 }} />
                {row.name}
              </div>
              <div style={{ position: "relative", width: fieldWidth }} />
            </div>
          );
        }

        const activity = activityById.get(row.id)!;
        const s = result.byId[row.id];
        const phase = phaseById.get(activity.phaseId)!;
        const undecided = activity.adoption === "undecided";

        // 끌리는 중이면 **요청한 자리가 아니라 실제로 앉는 자리**를 그린다.
        // 요청한 자리에 그리면 놓는 순간 막대가 튀어서 어디로 갔는지 알 수 없다.
        const dragging = drag?.moved === true && drag.id === row.id;
        const resizing = dragging && drag?.mode === "resize";
        const after = preview?.nextResult.byId[row.id];
        const moved = preview?.shifted.find((m) => m.activityId === row.id);
        // 미리보기가 떠 있는 동안에는 **모든 줄이 후보 일정으로** 그려진다.
        // 끌린 막대만 움직이면 "이게 밀리면 다 밀린다"가 보이지 않는다.
        const shown = after ?? s;
        const x = scale.x(shown.es);
        // 폭은 날짜 그대로 — 최소 폭을 깔면 같은 날 끝나는 막대의 끝이 어긋난다(이슈 #2)
        const w = scale.span(shown.es, shown.ef);
        const handle = resizeHandle(x, w, RESIZE_HANDLE);
        // 미결정은 선·후행이 없어 총여유가 프로젝트 끝까지로 잡힌다. 그 폭을 그리면
        // 화면이 빗금으로 덮이고, 라벨까지 그만큼 밀려 화면 밖으로 나간다.
        const ghost = !undecided && shown.totalFloat > 0 ? shown.totalFloat * pxPerDay * 1.4 : 0;
        const selected = row.id === selectedId;
        const overdue = preview?.newlyOverdue.includes(row.id) ?? false;
        const tightened = preview?.newlyCritical.includes(row.id) ?? false;

        return (
          <div
            key={row.id}
            // 끌고 난 뒤의 mouseup 까지 클릭으로 세면 놓을 때마다 선택이 튄다.
            onClick={() => { if (!drag?.moved) onSelect(row.id); }}
            style={{
              display: "flex",
              minWidth: "min-content",
              height: ROW,
              borderBottom: `1px solid ${T.ruleFaint}`,
              cursor: "pointer",
              background: dragging ? T.actBg : moved ? "#FBF7F1" : selected ? T.actBg : undefined,
            }}
          >
            <div
              style={{
                position: "sticky",
                left: 0,
                zIndex: 2,
                flex: `0 0 ${NAME_WIDTH}px`,
                width: NAME_WIDTH,
                padding: "0 12px",
                lineHeight: `${ROW}px`,
                fontSize: 12.5,
                fontWeight: critical.has(row.id) ? 600 : 400,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                background: selected ? T.actBg : T.surface,
                borderRight: `1px solid ${T.rule}`,
              }}
              title={activity.name}
            >
              {activity.name}
            </div>

            <div style={{ position: "relative", width: fieldWidth }}>
              <span style={{ position: "absolute", left: todayX, top: 0, bottom: 0, borderLeft: `1.4px dashed ${T.critical}` }} />
              {ghost > 0 && (
                <span
                  style={{
                    position: "absolute",
                    left: x + w + 2,
                    top: 11,
                    width: ghost,
                    height: 8,
                    borderRadius: 2,
                    background: `repeating-linear-gradient(90deg, ${T.ghost} 0 3px, transparent 3px 6px)`,
                  }}
                />
              )}
              {/* 원래 자리 — 끌린 막대와 따라 밀리는 막대 뒤에 흔적으로 남긴다.
                  어디서 얼마나 왔는지가 보여야 "얼마나 밀리나"를 눈으로 읽을 수 있다. */}
              {(dragging || moved) && (
                <span
                  style={{
                    position: "absolute",
                    left: scale.x(s.es),
                    top: 7,
                    width: scale.span(s.es, s.ef),
                    height: 16,
                    borderRadius: 3,
                    border: `1px dashed ${T.ghost}`,
                    background: "transparent",
                  }}
                />
              )}
              {/* 마일스톤은 폭이 없다. 6px 막대로 그리면 짧은 활동과 구별이 안 되므로 마름모로. */}
              <span
                {...handlers(row.id, "move", s.es)}
                title={onChange ? "끌어서 착수일 옮기기 (Esc 취소)" : undefined}
                style={
                  activity.kind === "milestone"
                    ? {
                        position: "absolute",
                        left: x - 6,
                        top: 8,
                        width: 13,
                        height: 13,
                        transform: "rotate(45deg)",
                        background: undecided ? "transparent" : phase.color,
                        border: `1.4px ${undecided ? "dashed" : "solid"} ${undecided ? T.critical : phase.color}`,
                        cursor: onChange ? (dragging ? "grabbing" : "grab") : undefined,
                        touchAction: "none",
                      }
                    : {
                        position: "absolute",
                        left: x,
                        top: 7,
                        width: w,
                        height: 16,
                        borderRadius: 3,
                        background: undecided ? "transparent" : phase.color,
                        border: undecided
                          ? `1.4px dashed ${T.critical}`
                          : dragging
                            ? `1.4px solid ${T.ink}`
                            : undefined,
                        opacity: activity.status === "todo" && !undecided ? 0.55 : 1,
                        cursor: onChange ? (dragging ? "grabbing" : "grab") : undefined,
                        touchAction: "none",
                      }
                }
              />
              {/* 기간 손잡이 — 막대 오른쪽 끝. 마일스톤은 폭이 없어 붙이지 않는다. */}
              {onChange && activity.kind !== "milestone" && (
                <span
                  {...handlers(row.id, "resize", shown.ef)}
                  title="끌어서 기간 바꾸기 (Esc 취소)"
                  style={{
                    position: "absolute",
                    left: handle.x,
                    top: 7,
                    width: handle.width,
                    height: 16,
                    cursor: "ew-resize",
                    touchAction: "none",
                    borderRight: resizing ? `2px solid ${T.ink}` : undefined,
                    borderTopRightRadius: 3,
                    borderBottomRightRadius: 3,
                  }}
                />
              )}
              <span
                style={{
                  position: "absolute",
                  left: x + w + ghost + 8,
                  top: 6,
                  fontSize: 11,
                  color: overdue ? T.critical : tightened ? T.warn : T.ink2,
                  fontWeight: overdue || tightened ? 600 : 400,
                  whiteSpace: "nowrap",
                }}
              >
                {activity.kind === "milestone"
                  ? shown.es.slice(5).replace("-", "/")
                  : `${shown.es.slice(5).replace("-", "/")}–${shown.ef.slice(5).replace("-", "/")}`}
                {resizing && preview?.mode === "resize" && ` · 기간 ${preview.to}일`}
                {moved && ` · ${moved.days > 0 ? "+" : ""}${moved.days}일 ${moved.days > 0 ? "밀림" : "당김"}`}
                {!undecided && shown.totalFloat > 0 && ` · 여유 ${shown.totalFloat}일`}
                {shown.totalFloat < 0 && ` · ${-shown.totalFloat}일 초과`}
                {undecided && ` · ${ADOPTION_LABEL.undecided} (${ADOPTION_LABEL.adopted} 전이라 일정은 임시)`}
                {activity.basis === "calendardays" && " · 달력"}
                {shown.finished ? " · 실적" : shown.started ? " · 착수 실적" : ""}
                {overdue && " · 완료 기한 초과"}
                {tightened && !overdue && " · 여유 소진"}
              </span>
            </div>
          </div>
        );
      })}
      <div style={{ height: 40 }} />
    </div>
  );
}

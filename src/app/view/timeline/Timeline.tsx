/**
 * 타임라인 — 날짜를 읽는 화면.
 *
 * 흐름 지도가 "무엇과 이어지나"를 답한다면 여기는 "언제인가"를 답한다.
 * 관계는 그리지 않는다 — 그건 흐름 지도의 일이고, 여기서 또 그리면 둘 다 지저분해진다.
 *
 * 막대를 끌어 옮기는 편집은 v0.7 이후다. 지금은 읽기 전용.
 */

import { useEffect, useRef } from "react";
import type { PlainDate } from "../../core/date";
import type { CairnDoc } from "../../core/doc";
import type { ScheduleResult } from "../../core/schedule";
import { createScale, monthTicks, padDomain } from "../flow/scale";
import { T } from "../theme";

export interface TimelineProps {
  doc: CairnDoc;
  result: ScheduleResult;
  pxPerDay: number;
  today: PlainDate;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const NAME_WIDTH = 232;
const ROW = 30;
const HEADER = 28;

export function Timeline({ doc, result, pxPerDay, today, selectedId, onSelect }: TimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);

  const domain = padDomain(result.projectStart, result.projectFinish);
  const scale = createScale(domain.start, domain.end, pxPerDay);
  const fieldWidth = scale.width + 120; // 오른쪽 라벨이 잘리지 않게
  const critical = new Set(result.criticalPath);

  useEffect(() => {
    if (scrolled.current || !scrollRef.current) return;
    scrollRef.current.scrollLeft = Math.max(0, scale.x(today) - 320);
    scrolled.current = true;
  }, [scale, today]);

  const rows: Array<{ kind: "phase"; id: string; name: string; color: string } | { kind: "activity"; id: string }> = [];
  for (const phase of [...doc.phases].sort((a, b) => a.order - b.order)) {
    const inPhase = result.order.filter(
      (id) => doc.activities.find((a) => a.id === id)?.phaseId === phase.id,
    );
    if (inPhase.length === 0) continue;
    rows.push({ kind: "phase", id: phase.id, name: phase.name, color: phase.color });
    for (const id of inPhase) rows.push({ kind: "activity", id });
  }

  const todayX = scale.x(today);

  return (
    <div ref={scrollRef} style={{ overflow: "auto", height: "100%", background: T.surface }}>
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

        const activity = doc.activities.find((a) => a.id === row.id)!;
        const s = result.byId[row.id];
        const phase = doc.phases.find((p) => p.id === activity.phaseId)!;
        const x = scale.x(s.es);
        const w = Math.max(6, scale.span(s.es, s.ef));
        const undecided = activity.adoption === "undecided";
        // 미결정은 선·후행이 없어 총여유가 프로젝트 끝까지로 잡힌다. 그 폭을 그리면
        // 화면이 빗금으로 덮이고, 라벨까지 그만큼 밀려 화면 밖으로 나간다.
        const ghost = !undecided && s.totalFloat > 0 ? s.totalFloat * pxPerDay * 1.4 : 0;
        const selected = row.id === selectedId;

        return (
          <div
            key={row.id}
            onClick={() => onSelect(row.id)}
            style={{
              display: "flex",
              minWidth: "min-content",
              height: ROW,
              borderBottom: `1px solid ${T.ruleFaint}`,
              cursor: "pointer",
              background: selected ? "#F4F8FD" : undefined,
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
                background: selected ? "#F4F8FD" : T.surface,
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
              {/* 마일스톤은 폭이 없다. 6px 막대로 그리면 짧은 활동과 구별이 안 되므로 마름모로. */}
              <span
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
                      }
                    : {
                        position: "absolute",
                        left: x,
                        top: 7,
                        width: w,
                        height: 16,
                        borderRadius: 3,
                        background: undecided ? "transparent" : phase.color,
                        border: undecided ? `1.4px dashed ${T.critical}` : undefined,
                        opacity: activity.status === "todo" && !undecided ? 0.55 : 1,
                      }
                }
              />
              <span
                style={{
                  position: "absolute",
                  left: x + w + ghost + 8,
                  top: 6,
                  fontSize: 11,
                  color: T.ink2,
                  whiteSpace: "nowrap",
                }}
              >
                {activity.kind === "milestone"
                  ? s.es.slice(5).replace("-", "/")
                  : `${s.es.slice(5).replace("-", "/")}–${s.ef.slice(5).replace("-", "/")}`}
                {!undecided && s.totalFloat > 0 && ` · 여유 ${s.totalFloat}일`}
                {s.totalFloat < 0 && ` · ${-s.totalFloat}일 초과`}
                {undecided && " · 미결정 (채택 전이라 일정은 임시)"}
                {activity.basis === "calendardays" && " · 달력"}
              </span>
            </div>
          </div>
        );
      })}
      <div style={{ height: 40 }} />
    </div>
  );
}

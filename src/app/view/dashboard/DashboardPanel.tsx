/**
 * 현황판 — 여러 프로젝트 파일을 한 표에. **읽기 전용이다.**
 *
 * 숫자는 전부 `core/dashboard` 가 파일마다 `schedule/coverage/attention` 을 돌려 뽑은 것이고,
 * 여기서는 그리고 정렬만 한다. 행을 누르면 그 파일을 연다 — 고치는 것은 열어서 한다. 편집 손잡이가
 * 하나도 없는 것이 이 화면의 요지다(1 파일 = 1 프로젝트).
 */

import { useMemo, useState } from "react";
import {
  DEFAULT_DIRECTION,
  dashboardTotals,
  sortDashboard,
  type DashboardEntry,
  type DashboardRow,
  type DashboardSortKey,
  type SortDirection,
} from "../../core/dashboard";
import type { PlainDate } from "../../core/date";
import { ADOPTION_LABEL, TERM } from "../../core/labels";
import type { DashboardSources } from "../../io";
import { T } from "../theme";

export interface DashboardPanelProps {
  /** `null` 이면 아직 아무것도 읽지 않았다. 빈 배열은 읽었는데 파일이 없는 것 — 다른 말을 해야 한다. */
  entries: DashboardEntry[] | null;
  sources: DashboardSources | null;
  today: PlainDate;
  loading: boolean;
  canPickFolder: boolean;
  /** 지금 앱에 열려 있는 파일. 표에서 그 줄을 표시한다. */
  currentPath: string | null;
  onPickFolder: () => void;
  onPickFiles: () => void;
  onReload: () => void;
  onOpen: (row: DashboardRow) => void;
}

interface Column {
  key: DashboardSortKey;
  label: string;
  hint?: string;
  align: "left" | "right";
  /** 내용만큼만 차지하는 열. 안 그러면 숫자 열 여섯이 표 폭을 똑같이 나눠 가져 이름 열이 좁아진다. */
  tight?: boolean;
}

const COLUMNS: Column[] = [
  { key: "name", label: "프로젝트", align: "left" },
  { key: "finish", label: TERM.finish, hint: "실적이 있으면 실적을 반영한 값", align: "left", tight: true },
  { key: "baselineShift", label: TERM.vsBaseline, hint: `${TERM.baseline} 대비 종료일 밀림 (근무일). 기준 계획을 잡지 않은 프로젝트는 비어 있다`, align: "right", tight: true },
  { key: "undecided", label: ADOPTION_LABEL.undecided, hint: `${ADOPTION_LABEL.adopted}인지 ${ADOPTION_LABEL.na}인지 정하지 않은 ${TERM.templateItem}`, align: "right", tight: true },
  { key: "late", label: "지연", hint: `${TERM.latestStart}을 넘긴 활동. 끝났거나 시작한 활동은 세지 않는다`, align: "right", tight: true },
  { key: "gatesUnmet", label: "게이트 미충족", hint: "필수 조건이 남은 게이트 — 오늘 화면과 같은 기준(종료 예정이 가까운 것만)", align: "right", tight: true },
  { key: "nextStart", label: `다음 ${TERM.latestStart}`, hint: "아직 시작하지 않은 활동 중 가장 이른 착수 기한", align: "left" },
];

const button: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "5px 11px",
  fontSize: 12.5,
  color: T.ink2,
  cursor: "pointer",
};

const cell: React.CSSProperties = {
  padding: "8px 12px",
  borderBottom: `1px solid ${T.ruleFaint}`,
  whiteSpace: "nowrap",
  verticalAlign: "top",
};

const head: React.CSSProperties = {
  ...cell,
  padding: 0,
  color: T.ink2,
  fontSize: 11.5,
  fontWeight: 600,
  borderBottom: `1px solid ${T.rule}`,
  background: T.surfaceAlt,
  position: "sticky",
  top: 0,
  zIndex: 1,
};

/** 0 은 눈이 갈 이유가 없다 — 색도 굵기도 주지 않는다. */
function count(n: number, tone: string = T.critical): React.ReactNode {
  return n > 0 ? <b style={{ color: tone }}>{n}</b> : <span style={{ color: T.ink3 }}>0</span>;
}

function shiftLabel(days: number): string {
  return days > 0 ? `+${days}` : String(days);
}

function describeSources(sources: DashboardSources | null): string {
  if (!sources) return "";
  return sources.kind === "folder" ? sources.path : `파일 ${sources.paths.length}개`;
}

export function DashboardPanel(props: DashboardPanelProps) {
  const { entries, sources, today, loading, canPickFolder, currentPath } = props;
  const [sortKey, setSortKey] = useState<DashboardSortKey>("urgency");
  const [direction, setDirection] = useState<SortDirection>(DEFAULT_DIRECTION.urgency);

  const sorted = useMemo(() => (entries ? sortDashboard(entries, sortKey, direction) : []), [entries, sortKey, direction]);
  const totals = useMemo(() => dashboardTotals(entries ?? []), [entries]);

  /** 같은 열을 다시 누르면 방향이 뒤집힌다. 다른 열이면 그 열의 자연스러운 방향으로. */
  const sortBy = (key: DashboardSortKey) => {
    if (key === sortKey) setDirection((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setDirection(DEFAULT_DIRECTION[key]);
    }
  };

  return (
    <div style={{ overflow: "auto", height: "100%", padding: "16px 24px 40px", background: T.paper }}>
      <div
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 12,
          padding: "9px 14px",
          background: T.surface,
          border: `1px solid ${T.rule}`,
          borderRadius: 7,
          fontSize: 12.5,
          color: T.ink2,
        }}
      >
        {canPickFolder && (
          <button style={button} onClick={props.onPickFolder} disabled={loading} title="폴더 안의 프로젝트 파일을 전부 읽습니다 (하위 폴더 제외)">
            폴더 지정
          </button>
        )}
        <button style={button} onClick={props.onPickFiles} disabled={loading} title="프로젝트 파일을 여러 개 고릅니다">
          파일 여러 개 고르기
        </button>
        {sources && (
          <button style={button} onClick={props.onReload} disabled={loading} title="같은 곳을 다시 읽습니다">
            {loading ? "읽는 중…" : "다시 읽기"}
          </button>
        )}
        {sources && (
          <span style={{ color: T.ink3, fontSize: 11.5, overflow: "hidden", textOverflow: "ellipsis", maxWidth: 480 }} title={describeSources(sources)}>
            {describeSources(sources)}
          </span>
        )}
        <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }} title={TERM.boardHint}>
          {entries ? (
            <>
              프로젝트 <b style={{ color: T.ink }}>{totals.projects}</b>
              {totals.errors > 0 && <> · 못 읽음 <b style={{ color: T.critical }}>{totals.errors}</b></>}
              {" · "}지금 볼 것 {count(totals.urgent)} · {ADOPTION_LABEL.undecided} {count(totals.undecided)} · 지연 {count(totals.late)} · 게이트{" "}
              {count(totals.gatesUnmet, T.warn)} · 오늘 {today}
            </>
          ) : (
            <>읽기만 합니다 — 고치려면 행을 눌러 그 파일을 여세요</>
          )}
        </span>
      </div>

      {entries === null ? (
        <p style={{ margin: 0, padding: "28px 16px", color: T.ink3, fontSize: 12.5, textAlign: "center" }}>
          {canPickFolder ? "폴더를 지정하거나 " : ""}프로젝트 파일을 여러 개 고르면 한 표에 놓입니다.
          <br />
          1 파일 = 1 프로젝트는 그대로입니다 — 여기서는 읽기만 하고, 고치는 것은 그 파일을 열어서 합니다.
        </p>
      ) : entries.length === 0 ? (
        <p style={{ margin: 0, padding: "28px 16px", color: T.ink3, fontSize: 12.5, textAlign: "center" }}>
          프로젝트 파일이 없습니다. {sources?.kind === "folder" ? "폴더 바로 아래의 .cairn 파일만 읽습니다 — 하위 폴더는 들어가지 않습니다." : ""}
        </p>
      ) : (
        <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, overflow: "auto" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }} aria-label={TERM.board}>
            <thead>
              <tr>
                {COLUMNS.map((c) => {
                  const active = c.key === sortKey;
                  return (
                    <th
                      key={c.key}
                      style={{ ...head, textAlign: c.align, width: c.tight ? "1%" : undefined }}
                      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
                    >
                      <button
                        onClick={() => sortBy(c.key)}
                        title={c.hint ? `${c.hint} — 눌러서 정렬` : "눌러서 정렬"}
                        style={{
                          border: "none",
                          background: "none",
                          font: "inherit",
                          color: active ? T.ink : T.ink2,
                          padding: "8px 12px",
                          width: "100%",
                          textAlign: c.align,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {c.label}
                        {active && <span style={{ marginLeft: 4, fontSize: 10 }}>{direction === "asc" ? "▲" : "▼"}</span>}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) => {
                if (e.kind === "error") {
                  return (
                    <tr key={`!${e.path}`} style={{ background: "#FCF3F1" }}>
                      <td style={{ ...cell, color: T.ink }}>
                        {e.fileName}
                        <div style={{ color: T.ink3, fontSize: 11, marginTop: 1, whiteSpace: "normal" }} title={e.path}>{e.path}</div>
                      </td>
                      <td style={{ ...cell, color: T.critical, whiteSpace: "normal" }} colSpan={COLUMNS.length - 1} role="alert">
                        못 읽음 — {e.message}
                      </td>
                    </tr>
                  );
                }
                const r = e.row;
                const isCurrent = currentPath !== null && r.path === currentPath;
                return (
                  <tr
                    key={r.path}
                    onClick={() => props.onOpen(r)}
                    style={{ cursor: "pointer", background: isCurrent ? "#F4F8FD" : undefined }}
                    title={`${r.path} — 눌러서 엽니다`}
                  >
                    <td style={{ ...cell, minWidth: 220 }}>
                      <span style={{ fontWeight: 600, color: T.ink }}>
                        {r.urgent && <span style={{ color: T.critical, marginRight: 6 }} title="지금 봐야 할 것이 있다">●</span>}
                        {r.name}
                      </span>
                      {isCurrent && <span style={{ marginLeft: 8, fontSize: 11, color: "#2B5FA8" }}>열려 있음</span>}
                      <div style={{ color: T.ink3, fontSize: 11, marginTop: 1 }}>
                        {[r.code, r.owner, `${r.done}/${r.total} 완료`, r.fileName].filter(Boolean).join(" · ")}
                      </div>
                    </td>
                    <td style={cell}>{r.finish}</td>
                    <td
                      style={{
                        ...cell,
                        textAlign: "right",
                        color: r.baselineShift === undefined ? T.ink3 : r.baselineShift > 0 ? T.critical : r.baselineShift < 0 ? T.ok : T.ink3,
                        fontWeight: (r.baselineShift ?? 0) !== 0 ? 600 : 400,
                      }}
                      title={r.baselineLabel ? `${TERM.baseline} ${r.baselineLabel} 대비` : `${TERM.baseline} 없음`}
                    >
                      {r.baselineShift === undefined ? "—" : `${shiftLabel(r.baselineShift)}일`}
                    </td>
                    <td style={{ ...cell, textAlign: "right" }}>{count(r.undecided)}</td>
                    <td style={{ ...cell, textAlign: "right" }}>{count(r.late)}</td>
                    <td style={{ ...cell, textAlign: "right" }}>{count(r.gatesUnmet, T.warn)}</td>
                    <td style={cell}>
                      {r.nextStart ? (
                        <>
                          <span style={{ color: r.nextStart.daysLeft < 0 ? T.critical : T.ink, fontWeight: r.nextStart.daysLeft <= 0 ? 600 : 400 }}>
                            {r.nextStart.date}
                          </span>
                          <span style={{ color: r.nextStart.daysLeft < 0 ? T.critical : T.ink3, fontSize: 11, marginLeft: 6 }}>
                            {r.nextStart.daysLeft < 0 ? `${-r.nextStart.daysLeft}일 지남` : r.nextStart.daysLeft === 0 ? "오늘" : `${r.nextStart.daysLeft}일 남음`}
                          </span>
                          <div style={{ color: T.ink3, fontSize: 11, marginTop: 1, maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis" }}>
                            {r.nextStart.activityName}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: T.ink3 }}>— 남은 착수 없음</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

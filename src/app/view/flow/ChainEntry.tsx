/**
 * 이어 넣기 — 문법 없이 Enter 만으로 순서대로 이어지는 활동을 쌓는다(2026-11-27 검토안 1번).
 *
 * - 이름 → Enter: 다음 줄(위 줄이 끝나면 시작)
 * - Shift+Enter: 나란히 시작하는 줄
 * - 빈 줄에서 ⌫: 줄 지우기 · Ctrl+Enter: 적용 · Esc: 닫기
 *
 * 줄 → 연결 규칙은 `core/edit.chainPredecessors`, 적용은 `core/edit.addChain` 한 번 — 되돌리기 한 번에 돌아간다.
 * 한글 조합 중의 Enter 는 무시한다(`isComposing`) — 안 그러면 마지막 글자가 잘린다.
 */

import { useEffect, useRef, useState } from "react";
import type { DurationBasis } from "../../core/calendar";
import type { CairnDoc } from "../../core/doc";
import { addChain, chainPredecessors, type ChainRow } from "../../core/edit";
import { FIELD, T } from "../theme";

export interface ChainEntryProps {
  doc: CairnDoc;
  /** 이어 붙일 활동. 없으면 `phaseId` 의 첫 활동으로 홀로 시작한다. */
  anchorId: string | null;
  phaseId: string;
  onApply: (next: CairnDoc, ids: string[]) => void;
  onClose: () => void;
}

interface Row {
  key: number;
  name: string;
  duration: number;
  calendar: boolean;
  parallel: boolean;
}

let seq = 0;
const blankRow = (parallel = false): Row => ({ key: ++seq, name: "", duration: 5, calendar: false, parallel });

export function ChainEntry({ doc, anchorId, phaseId, onApply, onClose }: ChainEntryProps) {
  const [rows, setRows] = useState<Row[]>(() => [blankRow()]);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ key: number; field: "name" | "duration" } | null>(null);
  const refs = useRef(new Map<string, HTMLInputElement>());
  const anchor = doc.activities.find((a) => a.id === anchorId);
  const phase = doc.phases.find((p) => p.id === phaseId);

  useEffect(() => {
    const key = focus ? `${focus.key}:${focus.field}` : `${rows[0].key}:name`;
    const el = refs.current.get(key);
    el?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const filled = rows.filter((r) => r.name.trim());
  const toChain = (list: Row[]): ChainRow[] =>
    list.map((r) => ({
      name: r.name,
      duration: r.duration,
      basis: (r.calendar ? "calendardays" : "workdays") as DurationBasis,
      parallel: r.parallel,
    }));
  const preds = chainPredecessors(filled, Boolean(anchor));
  const linkCount = preds.reduce((n, p) => n + p.length, 0);

  const apply = () => {
    try {
      const { doc: next, ids } = addChain(doc, { phaseId, after: anchor?.id, rows: toChain(rows) });
      onApply(next, ids);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>, row: Row, i: number, field: "name" | "duration") => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      apply();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const next = blankRow(e.shiftKey);
      setRows((rs) => [...rs.slice(0, i + 1), next, ...rs.slice(i + 1)]);
      setFocus({ key: next.key, field: "name" });
    } else if (e.key === "Backspace" && field === "name" && !row.name && rows.length > 1) {
      e.preventDefault();
      setRows((rs) => rs.filter((r) => r.key !== row.key));
      setFocus({ key: rows[Math.max(0, i - 1)].key, field: "name" });
    } else if (e.key === "ArrowUp" && field === "name" && i > 0) {
      e.preventDefault();
      setFocus({ key: rows[i - 1].key, field: "name" });
    } else if (e.key === "ArrowDown" && field === "name" && i < rows.length - 1) {
      e.preventDefault();
      setFocus({ key: rows[i + 1].key, field: "name" });
    } else if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <section aria-label="이어 넣기" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <b style={{ fontSize: 15 }}>이어 넣기</b>
        <span style={{ fontSize: 11.5, color: T.ink3, marginLeft: "auto" }}>문법 없음 · Enter 로 다음</span>
      </div>
      <div
        style={{
          fontSize: 12,
          color: T.ink2,
          background: T.surfaceAlt,
          border: `1px solid ${T.ruleSoft}`,
          borderRadius: 6,
          padding: "7px 9px",
          display: "flex",
          gap: 6,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <span style={{ ...phaseChip, background: `color-mix(in srgb, ${phase?.color ?? T.ink3} 15%, ${T.surface})` }}>
          <i style={{ width: 8, height: 8, borderRadius: 2, background: phase?.color ?? T.ink3 }} />
          {phase?.name}
        </span>
        {anchor ? (
          <span>
            <b style={{ color: T.ink }}>{anchor.name}</b> 뒤에 붙습니다
          </span>
        ) : (
          <span>앞 활동 없이 시작합니다</span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {rows.map((row, i) => {
          const parallel = row.parallel && i > 0;
          const first = i === 0;
          const last = i === rows.length - 1;
          return (
            <div key={row.key} style={{ display: "grid", gridTemplateColumns: "24px minmax(0, 1fr) 46px auto auto", gap: 5, alignItems: "center", padding: "3px 0" }}>
              {/* 세로선 = 순서, 원 = 이어서, 마름모 = 나란히 */}
              <span style={{ alignSelf: "stretch", position: "relative" }} title={parallel ? "위 줄과 나란히 시작" : "위 줄이 끝나면 시작"}>
                <i style={{ position: "absolute", left: 10, width: 2, top: first ? "50%" : -3, bottom: last ? "50%" : -3, background: T.actLine }} />
                <i
                  style={{
                    position: "absolute",
                    left: parallel ? 13 : 5,
                    top: "calc(50% - 6px)",
                    width: 12,
                    height: 12,
                    boxSizing: "border-box",
                    border: `2px solid ${T.act}`,
                    background: parallel ? T.actBg : T.surface,
                    borderRadius: parallel ? 2 : "50%",
                    transform: parallel ? "rotate(45deg)" : undefined,
                  }}
                />
              </span>
              <input
                ref={(el) => {
                  if (el) refs.current.set(`${row.key}:name`, el);
                }}
                value={row.name}
                aria-label={`활동 이름 ${i + 1}`}
                placeholder={last ? "활동 이름 → Enter" : "활동 이름"}
                onChange={(e) => {
                  setError(null);
                  patch(row.key, { name: e.target.value });
                }}
                onKeyDown={(e) => onKey(e, row, i, "name")}
                style={{ ...FIELD, marginLeft: parallel ? 10 : 0, width: parallel ? "calc(100% - 10px)" : "100%" }}
              />
              <input
                ref={(el) => {
                  if (el) refs.current.set(`${row.key}:duration`, el);
                }}
                value={row.duration}
                inputMode="numeric"
                aria-label={`기간(일) ${i + 1}`}
                title="기간(일)"
                onChange={(e) => patch(row.key, { duration: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                onKeyDown={(e) => onKey(e, row, i, "duration")}
                style={{ ...FIELD, textAlign: "right", padding: "4px 6px" }}
              />
              <button
                aria-pressed={row.calendar}
                onClick={() => patch(row.key, { calendar: !row.calendar })}
                title="달력일 — 주말에도 흐르는 외부 리드타임(제작·배송)"
                style={toggle(row.calendar)}
              >
                달력
              </button>
              <button
                aria-label={`${i + 1}번째 줄 지우기`}
                title="줄 지우기"
                onClick={() => {
                  if (rows.length > 1) setRows((rs) => rs.filter((r) => r.key !== row.key));
                  else patch(row.key, { name: "" });
                }}
                style={{ border: 0, background: "none", color: T.ink3, cursor: "pointer", padding: "2px 4px", font: "inherit" }}
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", fontSize: 11.5, color: T.ink2 }}>
        <span><kbd style={kbd}>Enter</kbd> 다음(이어서)</span>
        <span><kbd style={kbd}>Shift+Enter</kbd> 나란히</span>
        <span><kbd style={kbd}>Tab</kbd> 기간</span>
        <span><kbd style={kbd}>⌫</kbd> 빈 줄 지우기</span>
        <span><kbd style={kbd}>Esc</kbd> 닫기</span>
      </div>

      {error && (
        <div role="alert" style={{ fontSize: 12, color: T.critical, background: T.criticalBg, border: `1px solid ${T.criticalLine}`, borderRadius: 6, padding: "6px 9px" }}>
          {error}
        </div>
      )}

      <div style={{ display: "flex", gap: 6, alignItems: "center", borderTop: `1px solid ${T.ruleSoft}`, paddingTop: 10 }}>
        <span style={{ fontSize: 11.5, color: T.calc, background: T.calcBg, border: `1px solid ${T.calcLine}`, borderRadius: 999, padding: "1px 8px" }}>
          활동 {filled.length} · 연결 {linkCount}
        </span>
        <button onClick={onClose} style={{ ...btn, marginLeft: "auto" }}>
          닫기
        </button>
        <button onClick={apply} disabled={filled.length === 0} style={{ ...btn, ...(filled.length ? primary : { opacity: 0.45, cursor: "default" }) }} title="Ctrl+Enter">
          {filled.length}개 넣기
        </button>
      </div>
      <p style={{ margin: 0, fontSize: 11, color: T.ink3 }}>한 번의 편집이라 Ctrl+Z 한 번에 통째로 되돌아갑니다. 관계·간격은 넣은 뒤 연결에서 바꿉니다.</p>
    </section>
  );
}

const kbd: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderBottomWidth: 2,
  borderRadius: 4,
  padding: "0 4px",
  fontSize: 10.5,
  fontFamily: "Consolas, monospace",
  background: T.surface,
};

const btn: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 6,
  background: T.surface,
  padding: "4px 11px",
  font: "inherit",
  fontSize: 12.5,
  color: T.ink,
  cursor: "pointer",
};

const primary: React.CSSProperties = { background: T.act, borderColor: T.act, color: T.onStrong, fontWeight: 600 };

const phaseChip: React.CSSProperties = {
  display: "inline-flex",
  gap: 5,
  alignItems: "center",
  borderRadius: 999,
  padding: "1px 8px",
  fontSize: 11.5,
  color: T.ink,
};

export const toggle = (on: boolean): React.CSSProperties => ({
  font: "inherit",
  border: `1px solid ${on ? T.warnLine : T.rule}`,
  background: on ? T.warnBg : T.surface,
  color: on ? T.warn : T.ink2,
  fontWeight: on ? 600 : 400,
  borderRadius: 999,
  padding: "1px 8px",
  fontSize: 11.5,
  cursor: "pointer",
  whiteSpace: "nowrap",
});

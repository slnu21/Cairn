/**
 * 연결할 활동 고르기 — 글자(초성 포함)로 찾고 ↑↓ Enter 로 고른다.
 *
 * 예전에는 26줄짜리 기본 드롭다운이었다. 글자로 걸러지지 않아 눈으로 찾아야 했다(2026-11-27 검토안 3번).
 * 후보와 순서는 `core/search.linkCandidates` 가 정한다 — 여기서는 그리기만 한다.
 */

import { useMemo, useState } from "react";
import { formatShort } from "../../core/date";
import type { CairnDoc } from "../../core/doc";
import type { ScheduleResult } from "../../core/schedule";
import { linkCandidates } from "../../core/search";
import { FIELD, T } from "../theme";

export interface LinkPickerProps {
  doc: CairnDoc;
  result: ScheduleResult;
  activityId: string;
  /** 무엇을 고르는지 — 안내 문구와 aria 이름에 쓴다. */
  side: "pred" | "succ";
  onPick: (otherId: string) => void;
  onCancel: () => void;
}

export function LinkPicker({ doc, result, activityId, side, onPick, onCancel }: LinkPickerProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const list = useMemo(() => linkCandidates(doc, result, activityId, query), [doc, result, activityId, query]);
  const color = new Map(doc.phases.map((p) => [p.id, p.color]));
  const phaseName = new Map(doc.phases.map((p) => [p.id, p.name]));
  const at = Math.min(active, Math.max(0, list.length - 1));
  const label = side === "pred" ? "앞 활동 찾기" : "뒤 활동 찾기";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <input
        autoFocus
        value={query}
        role="combobox"
        aria-expanded
        aria-controls="cairn-link-options"
        aria-label={label}
        placeholder={`${side === "pred" ? "앞" : "뒤"} 활동 이름 또는 초성 (ㄱㅈ)`}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive(Math.min(at + 1, list.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive(Math.max(at - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (list[at]) onPick(list[at].id);
          } else if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
        style={{ ...FIELD, borderColor: T.act, boxShadow: `0 0 0 3px ${T.actBg}` }}
      />
      <div
        id="cairn-link-options"
        role="listbox"
        aria-label={label}
        style={{ border: `1px solid ${T.rule}`, borderRadius: 6, background: T.surface, maxHeight: 240, overflowY: "auto" }}
      >
        {list.length === 0 && (
          <div style={{ padding: "7px 10px", fontSize: 12, color: T.ink3 }}>이을 수 있는 활동이 없습니다</div>
        )}
        {list.map((c, i) => {
          const name = [...c.name];
          const { start, length } = c.match;
          return (
            <div
              key={c.id}
              role="option"
              aria-selected={i === at}
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(c.id);
              }}
              onMouseEnter={() => setActive(i)}
              style={{
                display: "grid",
                gridTemplateColumns: "8px minmax(0, 1fr) auto",
                gap: 8,
                alignItems: "center",
                padding: "5px 9px",
                fontSize: 12.5,
                cursor: "pointer",
                background: i === at ? T.actBg : "transparent",
                borderLeft: `3px solid ${i === at ? T.act : "transparent"}`,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: color.get(c.phaseId) ?? T.ink3 }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {name.slice(0, start).join("")}
                {length > 0 && <b style={{ color: T.act }}>{name.slice(start, start + length).join("")}</b>}
                {name.slice(start + length).join("")}
              </span>
              <span style={{ fontSize: 11, color: T.ink3, whiteSpace: "nowrap" }}>
                {phaseName.get(c.phaseId)} · {c.es ? formatShort(c.es) : "일정 없음"}
              </span>
            </div>
          );
        })}
      </div>
      <span style={{ fontSize: 11, color: T.ink3 }}>↑↓ 고르기 · Enter 잇기 · Esc 닫기 · 날짜가 가까운 활동이 위에 옵니다</span>
    </div>
  );
}

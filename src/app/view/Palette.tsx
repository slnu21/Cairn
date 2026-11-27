/**
 * Ctrl+K — 활동 찾아가기와 명령을 한 칸에서. 마우스로 버튼을 찾아다니지 않게(2026-11-27 검토안 10번).
 *
 * 찾는 규칙은 `core/search.matchName`(초성 포함) — 연결 고르기와 같다.
 */

import { useMemo, useState } from "react";
import type { CairnDoc } from "../core/doc";
import { matchName } from "../core/search";
import { T } from "./theme";

export interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  keys?: string;
  run: () => void;
}

export interface PaletteProps {
  doc: CairnDoc;
  commands: readonly PaletteCommand[];
  onGo: (activityId: string) => void;
  onClose: () => void;
}

type Entry = { kind: "command"; cmd: PaletteCommand; start: number; length: number } | { kind: "activity"; id: string; name: string; phaseId: string; start: number; length: number };

export function Palette({ doc, commands, onGo, onClose }: PaletteProps) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const color = new Map(doc.phases.map((p) => [p.id, p.color]));

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    for (const cmd of commands) {
      const m = matchName(cmd.label, query);
      if (m) out.push({ kind: "command", cmd, ...m });
    }
    if (query.trim()) {
      for (const a of doc.activities) {
        const m = matchName(a.name, query);
        if (m) out.push({ kind: "activity", id: a.id, name: a.name, phaseId: a.phaseId, ...m });
      }
    }
    // 이름 앞에서 맞은 것이 먼저 — 그다음은 명령, 활동 순서 그대로
    return out.sort((x, y) => (x.start === 0 ? 0 : 1) - (y.start === 0 ? 0 : 1)).slice(0, 12);
  }, [commands, doc.activities, query]);

  const at = Math.min(active, Math.max(0, entries.length - 1));
  const run = (e: Entry | undefined) => {
    if (!e) return;
    onClose();
    if (e.kind === "command") e.cmd.run();
    else onGo(e.id);
  };

  const label = (text: string, start: number, length: number) => {
    const chars = [...text];
    return (
      <>
        {chars.slice(0, start).join("")}
        {length > 0 && <b style={{ color: T.act }}>{chars.slice(start, start + length).join("")}</b>}
        {chars.slice(start + length).join("")}
      </>
    );
  };

  return (
    <div
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(17,26,35,0.28)", display: "flex", justifyContent: "center", alignItems: "flex-start", paddingTop: "12vh" }}
    >
      <div role="dialog" aria-label="찾기·명령" style={{ width: 520, maxWidth: "calc(100% - 32px)", background: T.surface, borderRadius: 10, boxShadow: "0 16px 48px rgba(17,26,35,0.28)", overflow: "hidden" }}>
        <input
          autoFocus
          value={query}
          placeholder="활동 이름·초성, 또는 명령 (예: 잇기, 저장, 일정표)"
          aria-label="찾기·명령"
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive(Math.min(at + 1, entries.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive(Math.max(at - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              run(entries[at]);
            } else if (e.key === "Escape") {
              e.stopPropagation();
              onClose();
            }
          }}
          style={{ width: "100%", border: 0, borderBottom: `1px solid ${T.rule}`, padding: "13px 16px", font: "inherit", fontSize: 15, outline: "none", background: T.surface, color: T.ink }}
        />
        <div role="listbox" style={{ maxHeight: 380, overflowY: "auto", padding: 6 }}>
          {entries.length === 0 && <div style={{ padding: "10px 12px", color: T.ink3, fontSize: 12.5 }}>맞는 것이 없습니다</div>}
          {entries.map((e, i) => (
            <div
              key={e.kind === "command" ? `c:${e.cmd.id}` : `a:${e.id}`}
              role="option"
              aria-selected={i === at}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(ev) => {
                ev.preventDefault();
                run(e);
              }}
              style={{ display: "flex", alignItems: "center", gap: 9, padding: "7px 10px", borderRadius: 6, cursor: "pointer", fontSize: 13, background: i === at ? T.actBg : "transparent" }}
            >
              {e.kind === "command" ? (
                <>
                  <span style={{ fontSize: 10.5, fontWeight: 700, color: T.act, border: `1px solid ${T.actLine}`, borderRadius: 3, padding: "0 4px" }}>명령</span>
                  <span>{label(e.cmd.label, e.start, e.length)}</span>
                  {e.cmd.hint && <span style={{ color: T.ink3, fontSize: 11.5 }}>{e.cmd.hint}</span>}
                  {e.cmd.keys && <kbd style={{ marginLeft: "auto", fontSize: 11, color: T.ink3, border: `1px solid ${T.rule}`, borderRadius: 4, padding: "0 5px" }}>{e.cmd.keys}</kbd>}
                </>
              ) : (
                <>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: color.get(e.phaseId) ?? T.ink3 }} />
                  <span>{label(e.name, e.start, e.length)}</span>
                  <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>흐름도에서 보기</span>
                </>
              )}
            </div>
          ))}
        </div>
        <div style={{ borderTop: `1px solid ${T.ruleSoft}`, padding: "6px 12px", fontSize: 11, color: T.ink3 }}>↑↓ 고르기 · Enter 실행 · Esc 닫기</div>
      </div>
    </div>
  );
}

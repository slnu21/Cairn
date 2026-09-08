/**
 * 체크리스트 편집기. **산출물과 게이트 조건이 같은 물건이라 한 컴포넌트로 쓴다** —
 * 문장 하나 · 완료 여부 · (게이트만) 필수 여부.
 *
 * 문서를 바꾸는 규칙은 전부 `core` 에 있다. 여기서는 부르기만 한다.
 *
 * **문장이 곧 식별자다.** 이름을 바꾸는 동안 매 글자마다 문서를 고치면 두 번째 글자에서
 * 원래 문장을 찾지 못한다. 그래서 편집 중에는 로컬 초안으로 들고 있다가 Enter/포커스
 * 이동에서 한 번만 반영한다.
 */

import { useState } from "react";
import { T } from "../theme";

export interface ChecklistRow {
  text: string;
  done: boolean;
  required?: boolean;
}

export interface ChecklistEditorProps {
  items: readonly ChecklistRow[];
  /** 새 줄 입력칸의 안내 문구. */
  placeholder: string;
  /** 게이트 조건에만 있는 필수/선택 토글. */
  onRequired?: (text: string, required: boolean) => void;
  onToggle: (text: string, done: boolean) => void;
  onRename: (text: string, next: string) => void;
  onRemove: (text: string) => void;
  onAdd: (text: string) => void;
}

const rowInput: React.CSSProperties = {
  border: "1px solid transparent",
  borderRadius: 4,
  padding: "2px 4px",
  font: "inherit",
  fontSize: 12.5,
  flex: 1,
  minWidth: 0,
  background: "transparent",
  color: T.ink,
};

const iconButton: React.CSSProperties = {
  border: "none",
  background: "none",
  padding: "0 4px",
  font: "inherit",
  fontSize: 11.5,
  color: T.ink3,
  cursor: "pointer",
  flex: "0 0 auto",
};

function Row({
  item,
  onRequired,
  onToggle,
  onRename,
  onRemove,
}: { item: ChecklistRow } & Omit<ChecklistEditorProps, "items" | "placeholder" | "onAdd">) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next && next !== item.text) onRename(item.text, next);
  };

  return (
    <li
      style={{
        display: "flex",
        gap: 6,
        alignItems: "center",
        padding: "3px 0",
        borderBottom: `1px solid ${T.ruleFaint}`,
      }}
    >
      <input
        type="checkbox"
        checked={item.done}
        onChange={(e) => onToggle(item.text, e.target.checked)}
        title="완료"
        style={{ flex: "0 0 auto" }}
      />
      <input
        value={draft ?? item.text}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(null);
        }}
        style={{ ...rowInput, color: item.done ? T.ink2 : T.ink }}
      />
      {onRequired && (
        <button
          onClick={() => onRequired(item.text, !item.required)}
          title={item.required ? "필수 — 눌러서 선택으로" : "선택 — 눌러서 필수로"}
          style={{
            ...iconButton,
            color: item.required ? T.critical : T.ink3,
            fontWeight: item.required ? 600 : 400,
          }}
        >
          {item.required ? "필수" : "선택"}
        </button>
      )}
      <button onClick={() => onRemove(item.text)} title="줄 삭제" style={iconButton}>
        ✕
      </button>
    </li>
  );
}

export function ChecklistEditor({ items, placeholder, onAdd, ...rowProps }: ChecklistEditorProps) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    onAdd(text);
  };

  return (
    <>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((item) => (
          <Row key={item.text} item={item} {...rowProps} />
        ))}
      </ul>
      <input
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") add();
          if (e.key === "Escape") setDraft("");
        }}
        onBlur={add}
        style={{
          border: `1px dashed ${T.rule}`,
          borderRadius: 5,
          padding: "4px 7px",
          font: "inherit",
          fontSize: 12.5,
          width: "100%",
          minWidth: 0,
          marginTop: 5,
          background: T.surface,
          color: T.ink,
        }}
      />
    </>
  );
}

/**
 * 초안-확정 입력칸. **글자마다가 아니라 Enter/포커스 이동에서 한 번만** 문서에 반영한다.
 *
 * 글자마다 `core` 로 보내면 두 가지가 깨진다 —
 * 1. `core` 는 빈 이름을 거절하므로 **칸을 비울 수 없다.** 전체 선택 후 Backspace 가 "이름은 비울 수
 *    없다"로 튕겨 나가 이름을 통째로 다시 쓸 수 없었다(2026-09-17 브라우저에서 확인).
 * 2. 숫자 칸은 `Number("") === 0` 이라 지우는 순간 기간 0 이 일정에 들어가 지도가 튄다.
 *
 * 편집 중에는 로컬 초안을 들고 있다가 확정한다. 빈 값은 확정하지 않고 원래대로 되돌린다
 * (`allowEmpty` 를 주면 비우는 것도 확정이다 — 담당자처럼 지워도 되는 칸).
 * Esc 는 초안을 버린다. `ChecklistEditor`·`FileLinks` 의 규칙과 같다.
 */

import { forwardRef, useRef, useState } from "react";

export interface DraftInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "onKeyDown"> {
  value: string;
  /** 확정된 값. 원래 값과 같으면 불리지 않는다. */
  onCommit: (next: string) => void;
  /** 빈 값도 확정으로 본다. 기본은 되돌리기. */
  allowEmpty?: boolean;
  /** 포커스가 오면 전체 선택 — 숫자 칸처럼 통째로 바꿔 쓰는 칸. */
  selectOnFocus?: boolean;
}

export const DraftInput = forwardRef<HTMLInputElement, DraftInputProps>(function DraftInput(
  { value, onCommit, allowEmpty = false, selectOnFocus = false, onFocus, onBlur, ...rest },
  ref,
) {
  const [draft, setDraftState] = useState<string | null>(null);
  // Esc 는 초안을 버리고 blur 하는데, blur 의 commit 이 상태를 읽으면 아직 옛 초안이다(상태 갱신은
  // 비동기). ref 로 같은 값을 동기로 들고 있어 "버린 초안을 확정"하는 일이 없게 한다.
  const draftRef = useRef<string | null>(null);
  const setDraft = (next: string | null) => {
    draftRef.current = next;
    setDraftState(next);
  };

  const commit = () => {
    const current = draftRef.current;
    if (current === null) return;
    const next = current.trim();
    setDraft(null);
    if (!next && !allowEmpty) return;
    if (next !== value) onCommit(next);
  };

  return (
    <input
      ref={ref}
      {...rest}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => {
        commit();
        onBlur?.(e);
      }}
      onFocus={(e) => {
        if (selectOnFocus) e.target.select();
        onFocus?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(null);
          e.currentTarget.blur();
        }
        // 초안이 있는 동안의 Ctrl+Z 는 초안을 버린다 — 문서 되돌리기(App)로 새어 나가면
        // 아직 확정도 안 한 글자 대신 이전 편집이 되돌아간다.
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && draftRef.current !== null) {
          e.preventDefault();
          e.stopPropagation();
          setDraft(null);
        }
      }}
    />
  );
});

/** 숫자 칸. 정수만 확정하고, 못 읽는 값은 되돌린다 — `Number("abc")` 가 NaN 으로 문서에 들어가지 않게. */
export interface DraftNumberProps extends Omit<DraftInputProps, "value" | "onCommit" | "type" | "allowEmpty"> {
  value: number;
  onCommit: (next: number) => void;
}

export function DraftNumber({ value, onCommit, ...rest }: DraftNumberProps) {
  return (
    <DraftInput
      type="number"
      selectOnFocus
      {...rest}
      value={String(value)}
      onCommit={(text) => {
        const n = Number(text);
        if (Number.isInteger(n)) onCommit(n);
      }}
    />
  );
}

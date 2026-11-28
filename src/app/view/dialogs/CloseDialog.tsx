/**
 * 닫기 전에 묻기 — 닫으면 잃는 것이 있을 때만 뜬다(`io/lifecycle.leaveRisk` 가 `ask`).
 *
 * 경로가 있는 문서는 묻지 않고 저장하고 닫는다. 여기까지 오는 것은 두 경우뿐이다.
 * - 한 번도 저장하지 않은 문서 — 닫으면 사라진다. "저장하고 닫기"가 저장 위치를 묻는다.
 * - 바깥 변경과 겹쳐 저장을 멈춘 문서 — 여기서 덮어쓰게 두면 띠로 물어본 의미가 없다. 돌아가서 정하게 한다.
 */

import { useEffect } from "react";
import { T } from "../theme";

export interface CloseDialogProps {
  open: boolean;
  /** 화면에 보이는 문서 이름. */
  name: string;
  reason: "unsaved" | "conflict";
  onSaveAndClose: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export function CloseDialog({ open, name, reason, onSaveAndClose, onDiscard, onCancel }: CloseDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onCancel]);

  if (!open) return null;
  const conflict = reason === "conflict";

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="닫기 전에"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      style={{ position: "fixed", inset: 0, background: "rgba(17, 26, 35, 0.35)", display: "grid", placeItems: "center", zIndex: 120, padding: 24 }}
    >
      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderTop: `3px solid ${T.critical}`, borderRadius: 10, width: "min(440px, 100%)", boxShadow: "0 12px 40px rgba(17,26,35,.22)", padding: "18px 20px 14px" }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 16, letterSpacing: "-0.015em" }}>
          {conflict ? "저장을 멈춘 채 닫으려 합니다" : "저장하지 않은 프로젝트입니다"}
        </h2>
        <p style={{ margin: "0 0 16px", fontSize: 12.5, color: T.ink2, lineHeight: 1.55 }}>
          {conflict ? (
            <>
              <b style={{ color: T.ink }}>{name}</b> 이(가) 바깥에서 바뀌어 자동 저장을 멈춘 상태입니다. 위의 띠에서 어느 쪽을 남길지
              정한 뒤 닫으세요. 그냥 닫으면 이 창에서 고친 내용은 사라지고 파일은 바깥에서 바뀐 그대로 남습니다.
            </>
          ) : (
            <>
              <b style={{ color: T.ink }}>{name}</b> 은(는) 아직 파일로 저장한 적이 없습니다. 지금 닫으면 만든 내용이 모두 사라집니다.
            </>
          )}
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button onClick={onDiscard} style={{ ...button, color: T.critical, borderColor: T.criticalLine, marginRight: "auto" }}>
            저장하지 않고 닫기
          </button>
          <button onClick={onCancel} style={button} autoFocus={conflict}>
            {conflict ? "돌아가서 정하기" : "취소"}
          </button>
          {!conflict && (
            <button
              onClick={onSaveAndClose}
              autoFocus
              style={{ ...button, background: T.act, borderColor: T.act, color: T.onStrong, fontWeight: 600 }}
            >
              저장하고 닫기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const button: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "6px 14px",
  font: "inherit",
  fontSize: 12.5,
  color: T.ink2,
  cursor: "pointer",
};

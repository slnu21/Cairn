/**
 * 템플릿으로 저장 — 이름·설명을 묻고 보관함에 넣는다.
 *
 * 전에는 프로젝트 이름으로 즉시 파일 저장 대화상자가 떴다. 프레임워크로 쓰려면 "설비 도입 표준 v3"
 * 처럼 **표준의 이름**을 붙여야 하고, 그 이름은 프로젝트 이름("A라인 검사기 도입")과 다르다.
 */

import { useEffect, useState } from "react";
import { TERM } from "../../core/labels";
import { T } from "../theme";

export interface SaveTemplateDialogProps {
  open: boolean;
  /** 기본값 — 이미 이 프로젝트가 나온 템플릿이 보관함에 있으면 그 이름·설명. */
  defaultName: string;
  defaultDescription: string;
  /** 저장될 판. 새 템플릿이면 1. */
  version: number;
  itemCount: number;
  /** 착수·종료 실적이 둘 다 있어 소요를 잴 수 있는 활동 수. 0 이면 실적 선택지를 보이지 않는다. */
  measuredCount: number;
  onCancel: () => void;
  onSave: (input: { name: string; description: string; exportFile: boolean; useActuals: boolean }) => void;
}

const input: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  padding: "5px 8px",
  font: "inherit",
  fontSize: 13,
  width: "100%",
  background: T.surface,
  color: T.ink,
};

export function SaveTemplateDialog({
  open,
  defaultName,
  defaultDescription,
  version,
  itemCount,
  measuredCount,
  onCancel,
  onSave,
}: SaveTemplateDialogProps) {
  const [name, setName] = useState(defaultName);
  const [description, setDescription] = useState(defaultDescription);
  const [exportFile, setExportFile] = useState(false);
  const [useActuals, setUseActuals] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(defaultName);
    setDescription(defaultDescription);
    setExportFile(false);
    setUseActuals(false);
  }, [open, defaultName, defaultDescription]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  const trimmed = name.trim();
  const save = () => {
    if (trimmed) onSave({ name: trimmed, description: description.trim(), exportFile, useActuals });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="템플릿으로 저장"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      style={{ position: "fixed", inset: 0, background: "rgba(17, 26, 35, 0.35)", display: "grid", placeItems: "center", zIndex: 100, padding: 24 }}
    >
      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 10, width: "min(460px, 100%)", boxShadow: "0 12px 40px rgba(17,26,35,.22)", padding: "18px 20px 14px" }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 16, letterSpacing: "-0.015em" }}>템플릿으로 저장</h2>
        <p style={{ margin: "0 0 14px", fontSize: 12.5, color: T.ink2, lineHeight: 1.5 }}>
          이 프로젝트의 {TERM.templateItem} <b style={{ color: T.ink }}>{itemCount}개</b>·단계·기본 소요·선후 관계·게이트 조건을
          템플릿 <b style={{ color: T.ink }}>v{version}</b>으로 보관합니다. 다음 프로젝트를 만들 때 "내 템플릿"에 보입니다.
          {TERM.templateItem}과 이어지지 않은 활동은 들어가지 않습니다.
        </p>

        <label style={{ fontSize: 12.5, display: "block", marginBottom: 10 }}>
          <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>템플릿 이름</span>
          <input
            autoFocus
            value={name}
            placeholder="예: 설비 도입 표준"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
            style={input}
          />
        </label>
        <label style={{ fontSize: 12.5, display: "block", marginBottom: 10 }}>
          <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>설명 <small>(선택)</small></span>
          <input
            value={description}
            placeholder="어떤 프로젝트에 쓰는 표준인지 한 줄"
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
            style={input}
          />
        </label>
        {measuredCount > 0 && (
          <label style={{ fontSize: 12.5, display: "flex", gap: 6, alignItems: "flex-start", cursor: "pointer", marginBottom: 8 }}>
            <input type="checkbox" checked={useActuals} onChange={(e) => setUseActuals(e.target.checked)} style={{ marginTop: 2 }} />
            <span>
              실적 소요를 기본 소요로 <small style={{ color: T.ink3 }}>— 실적이 있는 활동 {measuredCount}개는 실제 걸린 날수를 씁니다. 표준이 경험으로 좋아지는 길입니다</small>
            </span>
          </label>
        )}
        <label style={{ fontSize: 12.5, display: "flex", gap: 6, alignItems: "center", cursor: "pointer", marginBottom: 14 }}>
          <input type="checkbox" checked={exportFile} onChange={(e) => setExportFile(e.target.checked)} />
          파일(.cairnt)로도 내보내기 <small style={{ color: T.ink3 }}>— 다른 사람에게 건넬 때</small>
        </label>

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={ghost}>취소</button>
          <button
            onClick={save}
            disabled={!trimmed}
            style={{ ...ghost, background: trimmed ? "#2B5FA8" : T.ruleSoft, borderColor: trimmed ? "#2B5FA8" : T.rule, color: trimmed ? "#fff" : T.ink3, fontWeight: 600, cursor: trimmed ? "pointer" : "not-allowed" }}
          >
            보관함에 저장
          </button>
        </div>
      </div>
    </div>
  );
}

const ghost: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "6px 14px",
  font: "inherit",
  fontSize: 12.5,
  color: T.ink2,
  cursor: "pointer",
};

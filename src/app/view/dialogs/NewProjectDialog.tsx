/**
 * 새 프로젝트 — 템플릿을 고르는 자리.
 *
 * 이 앱에서 프로젝트는 템플릿의 인스턴스다. 그러니 시작은 "무엇을 만들까"가 아니라
 * "어떤 종류의 프로젝트인가"를 고르는 것이어야 한다.
 */

import { useEffect, useState } from "react";
import { todayLocal, type PlainDate } from "../../core/date";
import type { CairnDoc } from "../../core/doc";
import { KR_FIVE_DAY } from "../../core/calendar";
import { KR_HOLIDAY_YEARS, krHolidayDates } from "../../core/holidays/kr";
import { blankProject, instantiateProject, type ProjectTemplate } from "../../core/template";
import { ADOPTION_LABEL, TERM } from "../../core/labels";
import { BUILT_IN_TEMPLATES } from "../../core/templates";
import { T } from "../theme";

export interface NewProjectDialogProps {
  open: boolean;
  /** 사용자가 가져온 템플릿 파일이 있으면 함께 보여준다. */
  extraTemplates?: readonly ProjectTemplate[];
  onCancel: () => void;
  onCreate: (doc: CairnDoc) => void;
  onImportTemplate: () => void;
  /** 보관함의 템플릿을 뺀다. 내장 템플릿에는 없다. */
  onRemoveTemplate?: (id: string) => void;
  /** 열릴 때 골라 둘 템플릿 — 웹판 템플릿 페이지의 "이 템플릿으로 시작". 없거나 모르는 id 면 첫 템플릿. */
  initialTemplateId?: string;
}

const BLANK = "__blank__";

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

export function NewProjectDialog({
  open,
  extraTemplates = [],
  onCancel,
  onCreate,
  onImportTemplate,
  onRemoveTemplate,
  initialTemplateId,
}: NewProjectDialogProps) {
  // 보관함(내 템플릿)이 먼저다 — 프레임워크로 쓰는 사람이 늘 고르는 것은 자기 표준이다
  const templates = [...extraTemplates, ...BUILT_IN_TEMPLATES];
  const mine = new Set(extraTemplates.map((t) => t.id));
  const [templateId, setTemplateId] = useState<string>(templates[0]?.id ?? BLANK);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [owner, setOwner] = useState("");
  const [start, setStart] = useState<PlainDate>(todayLocal());
  /** 기본 켬 — 한국 프로젝트에서 공휴일 없는 캘린더는 틀린 캘린더다. 점검 탭에서 언제든 고친다. */
  const [withHolidays, setWithHolidays] = useState(true);

  useEffect(() => {
    if (!open) return;
    setName("");
    setCode("");
    setOwner("");
    setStart(todayLocal());
    setWithHolidays(true);
    setTemplateId(
      initialTemplateId && templates.some((t) => t.id === initialTemplateId) ? initialTemplateId : (templates[0]?.id ?? BLANK),
    );
    // templates 는 렌더마다 새 배열이라 의존성에 넣지 않는다 — 열릴 때 한 번이면 된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const selected = templates.find((t) => t.id === templateId);
  const trimmed = name.trim();

  const create = () => {
    if (!trimmed) return;
    const calendar = withHolidays
      ? { ...KR_FIVE_DAY, holidays: krHolidayDates(KR_HOLIDAY_YEARS, KR_FIVE_DAY.weekMask) }
      : KR_FIVE_DAY;
    const head = { name: trimmed, start, code: code.trim() || undefined, owner: owner.trim() || undefined, calendar };
    onCreate(selected ? instantiateProject(selected, head) : blankProject(head));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="새 프로젝트"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(17, 26, 35, 0.35)",
        display: "grid",
        placeItems: "center",
        zIndex: 100,
        padding: 24,
      }}
    >
      <div
        style={{
          background: T.paper,
          border: `1px solid ${T.rule}`,
          borderRadius: 10,
          width: "min(860px, 100%)",
          maxHeight: "min(680px, 90vh)",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 12px 40px rgba(17,26,35,.22)",
        }}
      >
        <header style={{ padding: "16px 20px 12px", borderBottom: `1px solid ${T.rule}`, background: T.surface, borderRadius: "10px 10px 0 0" }}>
          <h2 style={{ margin: "0 0 3px", fontSize: 16, letterSpacing: "-0.015em" }}>새 프로젝트</h2>
          <p style={{ margin: 0, fontSize: 12.5, color: T.ink2 }}>
            템플릿을 고르면 단계·활동·기본 소요·선후 관계·게이트 조건이 한 번에 깔립니다.
            <strong style={{ color: T.ink }}> 필수 항목은 {ADOPTION_LABEL.adopted}으로, 권장·조건부 항목은 {ADOPTION_LABEL.undecided}으로</strong> 시작합니다.
          </p>
        </header>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 0, flex: 1, minHeight: 0 }}>
          <div style={{ overflow: "auto", padding: 16, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(228px, 1fr))", gap: 10, alignContent: "start" }}>
            {extraTemplates.length > 0 && (
              <div style={{ gridColumn: "1 / -1", fontSize: 11.5, color: T.ink3, marginBottom: -4 }}>내 템플릿 — 보관함</div>
            )}
            {templates.map((t, i) => (
              <div key={t.id} style={{ display: "contents" }}>
                {i === extraTemplates.length && extraTemplates.length > 0 && (
                  <div style={{ gridColumn: "1 / -1", fontSize: 11.5, color: T.ink3, margin: "6px 0 -4px" }}>내장 템플릿</div>
                )}
                <button
                  onClick={() => setTemplateId(t.id)}
                  aria-label={`템플릿 ${t.name}`}
                  aria-pressed={templateId === t.id}
                  style={{ ...card(templateId === t.id), position: "relative" }}
                >
                  <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: "-0.01em" }}>
                    {t.name}
                    {mine.has(t.id) && <span style={{ color: T.ink3, fontWeight: 400, marginLeft: 6 }}>v{t.version}</span>}
                  </span>
                  <span style={{ color: T.ink2, fontSize: 12, marginTop: 4, minHeight: 46, display: "block" }}>
                    {t.description || <span style={{ color: T.ink3 }}>설명 없음</span>}
                  </span>
                  <span style={{ color: T.ink3, fontSize: 11, marginTop: 8, display: "block" }}>
                    {t.phases.length}단계 · {TERM.templateItem} {t.items.length} · 게이트{" "}
                    {t.items.filter((i) => i.gate?.length).length}
                  </span>
                  {mine.has(t.id) && onRemoveTemplate && (
                    <span
                      role="button"
                      aria-label={`템플릿 ${t.name} 보관함에서 빼기`}
                      title="보관함에서 뺍니다. 이미 만든 프로젝트는 그대로입니다"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTemplate(t.id);
                      }}
                      style={{ position: "absolute", top: 8, right: 8, color: T.ink3, fontSize: 12, padding: "0 4px", cursor: "pointer" }}
                    >
                      ✕
                    </span>
                  )}
                </button>
              </div>
            ))}
            <button onClick={() => setTemplateId(BLANK)} style={card(templateId === BLANK)}>
              <span style={{ fontWeight: 600, fontSize: 13 }}>빈 프로젝트</span>
              <span style={{ color: T.ink2, fontSize: 12, marginTop: 4, minHeight: 46, display: "block" }}>
                단계 하나만 두고 직접 채웁니다. 나중에 이 프로젝트를 템플릿으로 저장할 수 있습니다.
              </span>
              <span style={{ color: T.ink3, fontSize: 11, marginTop: 8, display: "block" }}>1단계 · {TERM.templateItem} 0</span>
            </button>
          </div>

          <div style={{ borderLeft: `1px solid ${T.rule}`, background: T.surface, padding: 16, display: "flex", flexDirection: "column", gap: 12, overflow: "auto" }}>
            <label style={{ fontSize: 12.5 }}>
              <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>프로젝트 이름</span>
              <input
                autoFocus
                value={name}
                placeholder="예: B라인 검사기 도입"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") create();
                }}
                style={input}
              />
            </label>

            <label style={{ fontSize: 12.5 }} title={TERM.startHint}>
              <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>{TERM.start}</span>
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} style={input} />
            </label>

            {/* 고를 것은 이름·시작일·템플릿 셋 — 나머지는 기본값으로 두고 접는다(2026-11-27 검토안 16번).
                접은 줄에 지금 값이 보여서 무엇이 들어가는지 모르고 만들 일은 없다. */}
            <details style={{ fontSize: 12.5, borderTop: `1px solid ${T.ruleFaint}`, paddingTop: 8 }}>
              <summary style={{ cursor: "pointer", color: T.ink2 }}>
                더 보기 <small style={{ color: T.ink3 }}>코드·담당자 {code || owner ? "입력됨" : "비움"} · 공휴일 {withHolidays ? "넣음" : "안 넣음"}</small>
              </summary>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <label style={{ fontSize: 12.5 }}>
                    <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>코드 <small>(선택)</small></span>
                    <input value={code} placeholder="예: EQ-2026-014" onChange={(e) => setCode(e.target.value)} style={input} />
                  </label>
                  <label style={{ fontSize: 12.5 }}>
                    <span style={{ display: "block", color: T.ink3, marginBottom: 4 }}>담당자(PM) <small>(선택)</small></span>
                    <input value={owner} placeholder="예: 김OO" onChange={(e) => setOwner(e.target.value)} style={input} />
                  </label>
                </div>
                <label style={{ fontSize: 12.5, display: "flex", gap: 6, alignItems: "center", cursor: "pointer" }}>
                  <input type="checkbox" checked={withHolidays} onChange={(e) => setWithHolidays(e.target.checked)} />
                  한국 공휴일 {KR_HOLIDAY_YEARS.join("·")} 넣기 <small style={{ color: T.ink3 }}>(주5일 · 점검 탭에서 고칩니다)</small>
                </label>
              </div>
            </details>

            {selected && (
              <div style={{ fontSize: 12, color: T.ink2, borderTop: `1px solid ${T.ruleFaint}`, paddingTop: 10 }}>
                <div style={{ fontWeight: 600, color: T.ink, marginBottom: 4 }}>{selected.name}</div>
                <ul style={{ margin: 0, paddingLeft: 16 }}>
                  {[...selected.phases]
                    .sort((a, b) => a.order - b.order)
                    .map((p) => (
                      <li key={p.id}>
                        {p.name}{" "}
                        <span style={{ color: T.ink3 }}>
                          {selected.items.filter((i) => i.phaseId === p.id).length}
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            )}

            <button onClick={onImportTemplate} style={{ ...ghost, marginTop: "auto" }}>
              템플릿 파일 가져오기
            </button>
          </div>
        </div>

        <footer style={{ padding: "12px 20px", borderTop: `1px solid ${T.rule}`, background: T.surface, borderRadius: "0 0 10px 10px", display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={ghost}>취소</button>
          <button
            onClick={create}
            disabled={!trimmed}
            style={{
              ...ghost,
              background: trimmed ? T.act : T.ruleSoft,
              borderColor: trimmed ? T.act : T.rule,
              color: trimmed ? "#fff" : T.ink3,
              fontWeight: 600,
              cursor: trimmed ? "pointer" : "not-allowed",
            }}
          >
            만들기
          </button>
        </footer>
      </div>
    </div>
  );
}

const card = (active: boolean): React.CSSProperties => ({
  textAlign: "left",
  border: `1px solid ${active ? T.act : T.rule}`,
  boxShadow: active ? `inset 0 0 0 1px ${T.act}` : "none",
  borderRadius: 7,
  background: T.surface,
  padding: "12px 14px",
  font: "inherit",
  color: T.ink,
  cursor: "pointer",
});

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

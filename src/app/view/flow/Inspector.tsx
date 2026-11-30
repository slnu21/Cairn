/**
 * 선택한 활동의 상세이자 **편집기**.
 *
 * 흐름 지도가 답하지 못하는 것 — 왜 이 날짜인가, 무엇이 걸려 있나 — 을 답하고,
 * 그 자리에서 고칠 수 있게 한다.
 *
 * 2026-11-27 검토안: 21칸을 한꺼번에 펼치던 것을 **영역**으로 나눴다. 위에서부터
 * 단계 색 머리 → (표준 항목 결정) → 회청 "자동 계산" → 흰 "내가 정하는 것"(기간·상태·담당자) → 연결 → 접힌 줄.
 * 접힌 줄은 값이 있으면 요약을 진하게 보인다 — 접기 때문에 놓치는 것이 생기면 안 된다.
 *
 * 문서를 바꾸는 규칙은 전부 `core/edit` · `core/decisions` 에 있다. 여기서는 부르기만 한다.
 */

import { useEffect, useRef, useState } from "react";
import {
  addGateCriterion,
  removeGateCriterion,
  setAdoption,
  setGateCriterion,
  updateGateCriterion,
} from "../../core/decisions";
import type { ActivityKind, Adoption, CairnDoc, LinkType } from "../../core/doc";
import {
  ADOPTION_LABEL,
  BASIS_HINT,
  describeLink,
  KIND_HINT,
  KIND_LABEL,
  LINK_TYPE_HINT,
  LINK_TYPE_LABEL,
  offeredLinkTypes,
  STATUS_LABEL,
  TERM,
} from "../../core/labels";
import {
  addDeliverable,
  addFileRef,
  addLink,
  promoteActivity,
  removeActivity,
  removeDeliverable,
  removeFileRef,
  removeLink,
  setActivityKind,
  updateActivity,
  updateDeliverable,
  updateFileRef,
  updateLink,
} from "../../core/edit";
import { formatShort, type PlainDate } from "../../core/date";
import type { ScheduleResult } from "../../core/schedule";
import { knownOwners, knownParties } from "../../core/suggest";
import { DraftInput, DraftNumber } from "../DraftInput";
import { FIELD, FIELD_EMPTY, T } from "../theme";
import { toggle } from "./ChainEntry";
import { ChecklistEditor } from "./ChecklistEditor";
import { FileLinks } from "./FileLinks";
import { LinkPicker } from "./LinkPicker";

export interface InspectorProps {
  doc: CairnDoc;
  result: ScheduleResult;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /**
   * `mergeKey` 를 주면 같은 칸을 이어 고치는 동안 되돌리기 한 걸음으로 합쳐진다.
   * 텍스트 칸처럼 글자마다 불리는 곳에만 준다.
   */
  onChange: (next: CairnDoc, mergeKey?: string) => void;
  /** 파일 접근은 전부 `io/FileAdapter` 를 지난다 — 화면은 콜백만 받는다. */
  canLinkFiles: boolean;
  onPickFilePath: () => Promise<string | null>;
  onOpenFilePath: (path: string) => Promise<void>;
  /**
   * 이름 칸에 포커스를 줄 활동. 방금 만든 활동은 이름부터 적게 한다 — `"새 활동"` 을 두 번 클릭해
   * 고르는 대신 바로 타이핑. 포커스를 주고 나면 `onNameFocused` 로 알린다.
   */
  focusNameFor?: string | null;
  onNameFocused?: () => void;
  /** "오늘" 버튼이 적을 날. App 이 하루에 한 번 정한 것을 그대로 받는다. */
  today: PlainDate;
  /** 이 활동 뒤에 여러 활동을 이어 넣는다(이어 넣기 패널). */
  onStartChain?: () => void;
  /** 키보드 `L` 로 연결 찾기를 연다 — App 이 숫자를 올리면 앞 활동 찾기가 열린다. */
  linkRequest?: number;
}

// 라벨은 전부 `core/labels` 에서 온다 — 여기서 사전을 또 들면 점검·표·내보내기와 갈라진다.
const KINDS: readonly ActivityKind[] = ["task", "milestone", "gate"];
const STATUSES = ["todo", "doing", "blocked", "done"] as const;
const ADOPTIONS: readonly Adoption[] = ["adopted", "na", "undecided"];

/** 상태마다 켜졌을 때의 색 — 진행은 조작(청록)이 아니라 계산 색, 보류는 주의, 완료는 초록. */
const STATUS_COLOR: Record<(typeof STATUSES)[number], string> = {
  todo: T.ink2,
  doing: T.calc,
  blocked: T.warn,
  done: T.ok,
};
const ADOPTION_COLOR: Record<Adoption, string> = { adopted: T.ok, na: T.warn, undecided: T.critical };

type Fold = "dates" | "party" | "actuals" | "deliverables" | "files" | "notes" | "kind";

const smallButton: React.CSSProperties = {
  font: "inherit",
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "2px 8px",
  fontSize: 11.5,
  color: T.ink2,
  cursor: "pointer",
};

const linkButton: React.CSSProperties = {
  font: "inherit",
  border: 0,
  background: "none",
  padding: "2px 0",
  fontSize: 12.5,
  fontWeight: 600,
  color: T.act,
  cursor: "pointer",
};

function pill(on: boolean, color: string): React.CSSProperties {
  return {
    font: "inherit",
    border: `1px solid ${on ? color : T.rule}`,
    background: on ? color : T.surface,
    color: on ? T.onStrong : T.ink2,
    fontWeight: on ? 600 : 400,
    borderRadius: 999,
    padding: "1px 10px",
    fontSize: 12,
    cursor: "pointer",
  };
}

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr)", gap: 8, alignItems: "center", fontSize: 12.5 }}>
      <label htmlFor={htmlFor} style={{ color: T.ink2, fontSize: 12 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

export function Inspector({
  doc,
  result,
  selectedId,
  onSelect,
  onChange,
  canLinkFiles,
  onPickFilePath,
  onOpenFilePath,
  focusNameFor = null,
  onNameFocused,
  today,
  onStartChain,
  linkRequest = 0,
}: InspectorProps) {
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<"pred" | "succ" | null>(null);
  const [editingLink, setEditingLink] = useState<string | null>(null);
  const [naFor, setNaFor] = useState<string | null>(null);
  /** 열기에 실패한 파일 경로. 오류를 누른 자리에서도 보여 주려고 따로 들고 있다. */
  const [missingFile, setMissingFile] = useState<string | null>(null);
  const [naReason, setNaReason] = useState("");
  /** 확인이 필요한 일. 네이티브 `confirm()` 은 스타일도 e2e 도 안 되므로 패널 안에서 묻는다. */
  const [confirming, setConfirming] = useState<{ kind: "delete" } | { kind: "kind"; next: ActivityKind } | null>(null);
  /** 펼친 접힌 줄. 활동을 옮겨도 그대로 둔다 — 실적을 적으러 다니는 동안 매번 다시 열지 않게. */
  const [open, setOpen] = useState<ReadonlySet<Fold>>(() => new Set());
  const nameRef = useRef<HTMLInputElement>(null);

  const activity = selectedId ? doc.activities.find((a) => a.id === selectedId) : undefined;
  const s = selectedId ? result.byId[selectedId] : undefined;

  // 방금 만든 활동이면 이름부터 적게 한다
  useEffect(() => {
    if (!focusNameFor || focusNameFor !== selectedId) return;
    nameRef.current?.focus();
    nameRef.current?.select();
    onNameFocused?.();
  }, [focusNameFor, selectedId, onNameFocused]);

  // 다른 활동으로 옮기면 묻던 것은 접는다 — 남의 활동에 "지웁니다"가 떠 있으면 안 된다
  useEffect(() => {
    setConfirming(null);
    setAdding(null);
    setEditingLink(null);
  }, [selectedId]);

  useEffect(() => {
    if (linkRequest > 0) setAdding("pred");
  }, [linkRequest]);

  const apply = (fn: () => CairnDoc, mergeKey?: string) => {
    try {
      onChange(fn(), mergeKey);
      setError(null);
      setAdding(null);
      setNaFor(null);
      setConfirming(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  /** 파일 접근은 실패가 흔하다(옮겼거나 지웠거나). 조용히 넘어가지 않고 배너에 띄운다. */
  const attempt = async (fn: () => Promise<void>) => {
    try {
      await fn();
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const toggleFold = (f: Fold, isOpen: boolean) =>
    setOpen((cur) => {
      if (cur.has(f) === isOpen) return cur;
      const next = new Set(cur);
      if (isOpen) next.add(f);
      else next.delete(f);
      return next;
    });

  if (!activity) {
    return (
      <aside style={shell}>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10, fontSize: 12.5, color: T.ink2 }}>
          <p style={{ margin: 0 }}>활동을 고르면 왜 그 날짜인지, 무엇이 걸려 있는지 보여 주고 여기서 고칠 수 있습니다.</p>
          <ul style={{ margin: 0, paddingLeft: 18, color: T.ink3, fontSize: 12, display: "flex", flexDirection: "column", gap: 3 }}>
            <li>활동 오른쪽의 <b style={{ color: T.act }}>⊕</b> — 뒤에 이어 넣기</li>
            <li><b style={{ color: T.act }}>⊕</b> 를 끌어 다른 활동에 놓기 — 연결</li>
            <li><b>C</b> 잇기 모드 — 차례로 눌러 순서대로 잇기</li>
            <li><b>Ctrl+휠</b> — 확대·축소</li>
            <li><b>Ctrl+K</b> — 활동 찾기·명령</li>
          </ul>
        </div>
      </aside>
    );
  }

  const phase = doc.phases.find((p) => p.id === activity.phaseId);
  const phaseColor = phase?.color ?? T.ink3;
  const color = new Map(doc.phases.map((p) => [p.id, p.color]));
  const predecessors = doc.links.filter((l) => l.to === activity.id);
  const successors = doc.links.filter((l) => l.from === activity.id);
  const gate = doc.gates.find((g) => g.activityId === activity.id);
  const undecided = activity.adoption === "undecided";
  const linked = Boolean(activity.templateItemId);
  const milestone = activity.kind === "milestone";
  const calendar = activity.basis === "calendardays";
  const owners = knownOwners(doc);
  const parties = knownParties(doc);
  const deliverables = activity.deliverables ?? [];
  const files = activity.files ?? [];

  const durationHint = milestone
    ? "마일스톤은 기간이 없습니다"
    : calendar
      ? `= ${activity.duration && activity.duration % 7 === 0 ? `${activity.duration / 7}주` : `${activity.duration}일`}, 주말 포함`
      : `근무일${activity.duration && activity.duration % 5 === 0 ? ` (${activity.duration / 5}주)` : ""}`;

  /** 기본 관계(끝나야 시작, 간격 0)가 아니면 칩으로 보인다. 기본이면 아무것도 붙이지 않는다. */
  const relLabel = (type: LinkType, lag: number) =>
    [type !== "FS" ? LINK_TYPE_LABEL[type] : "", lag ? `${lag > 0 ? "+" : ""}${lag}일` : ""].filter(Boolean).join(" ");

  const linkRows = (links: typeof predecessors, key: "from" | "to", dir: string) =>
    links.map((l) => {
      const other = doc.activities.find((a) => a.id === l[key]);
      if (!other) return null;
      const rel = relLabel(l.type, l.lag);
      const editing = editingLink === l.id;
      return (
        <div key={l.id} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <div style={{ display: "flex", gap: 6, alignItems: "center", background: T.surface, border: `1px solid ${editing ? T.actLine : T.ruleSoft}`, borderRadius: 6, padding: "3px 4px 3px 8px" }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: T.ink3, width: 14 }}>{dir}</span>
            <button
              onClick={() => onSelect(other.id)}
              title={`${other.name} 로 가기`}
              style={{ font: "inherit", flex: 1, minWidth: 0, display: "flex", gap: 7, alignItems: "center", border: 0, background: "none", padding: "2px 0", cursor: "pointer", fontSize: 12.5, color: T.ink, textAlign: "left" }}
            >
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: color.get(other.phaseId), flex: "0 0 7px" }} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{other.name}</span>
            </button>
            <button
              onClick={() => setEditingLink(editing ? null : l.id)}
              aria-expanded={editing}
              title="관계·간격 바꾸기"
              style={rel ? { ...toggle(true), padding: "0 7px" } : { ...smallButton, border: `1px dashed ${T.rule}`, color: T.ink3, padding: "0 6px", fontSize: 11 }}
            >
              {rel || "관계"}
            </button>
            <button onClick={() => apply(() => removeLink(doc, l.id))} style={{ ...smallButton, border: 0, padding: "2px 5px" }} title="연결 끊기" aria-label={`${other.name} 연결 끊기`}>
              ✕
            </button>
          </div>
          {editing && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 9px", background: T.surface, border: `1px solid ${T.actLine}`, borderRadius: 6, fontSize: 12 }}>
              {/* 이름만으로는 유형을 알기 어렵다 — 실제 활동 이름이 든 문장으로 먼저 말한다(이슈 #4) */}
              <span data-testid="link-sentence" style={{ color: T.ink, lineHeight: 1.5 }}>
                {describeLink(key === "from" ? other.name : activity.name, key === "from" ? activity.name : other.name, l.type, l.lag)}
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {offeredLinkTypes(l.type).map((t) => (
                  <button key={t} aria-pressed={l.type === t} title={LINK_TYPE_HINT[t]} onClick={() => apply(() => updateLink(doc, l.id, { type: t }))} style={pill(l.type === t, T.act)}>
                    {LINK_TYPE_LABEL[t]}
                  </button>
                ))}
              </span>
              <span style={{ color: T.ink3, fontSize: 11, lineHeight: 1.45 }}>{LINK_TYPE_HINT[l.type]}</span>
              <span style={{ display: "flex", gap: 6, alignItems: "center" }} title={TERM.lagHint}>
                {TERM.lag}
                <button style={smallButton} aria-label="간격 하루 줄이기" onClick={() => apply(() => updateLink(doc, l.id, { lag: l.lag - 1 }))}>−</button>
                <DraftNumber
                  value={l.lag}
                  onCommit={(lag) => apply(() => updateLink(doc, l.id, { lag }))}
                  style={{ ...FIELD, width: 52, padding: "2px 5px", textAlign: "right" }}
                  aria-label={`${TERM.lag} (근무일)`}
                />
                <button style={smallButton} aria-label="간격 하루 늘리기" onClick={() => apply(() => updateLink(doc, l.id, { lag: l.lag + 1 }))}>+</button>
                <span style={{ color: T.ink3, fontSize: 11 }}>근무일 · 음수는 겹침</span>
              </span>
            </div>
          )}
        </div>
      );
    });

  const actualSummary = activity.actualFinish
    ? `${formatShort(activity.actualStart ?? activity.actualFinish)}–${formatShort(activity.actualFinish)} 끝남`
    : activity.actualStart
      ? `${formatShort(activity.actualStart)} 착수`
      : "착수 전";
  const dateSummary = [
    activity.constraint ? `착수 가능 ${formatShort(activity.constraint.date)}` : "",
    activity.deadline ? `기한 ${formatShort(activity.deadline)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const fold = (id: Fold, title: string, summary: string, has: boolean, body: React.ReactNode) => (
    <details
      key={id}
      open={open.has(id)}
      onToggle={(e) => toggleFold(id, (e.currentTarget as HTMLDetailsElement).open)}
      style={{ borderBottom: `1px solid ${T.ruleSoft}` }}
    >
      <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 6, padding: "8px 2px", fontSize: 12.5, color: T.ink2, listStyle: "none" }}>
        <span aria-hidden style={{ color: T.ink3, width: 10, display: "inline-block", transform: open.has(id) ? "rotate(90deg)" : undefined }}>▸</span>
        {title}
        <span style={{ marginLeft: "auto", fontSize: 12, color: has ? T.ink : T.ink3, fontWeight: has ? 600 : 400, maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {summary}
        </span>
      </summary>
      <div style={{ padding: "2px 2px 12px", display: "flex", flexDirection: "column", gap: 7 }}>{body}</div>
    </details>
  );

  return (
    <aside style={shell}>
      {/* ── 머리: 단계 색 ── */}
      <div style={{ padding: "12px 14px", background: T.surface, borderTop: `4px solid ${phaseColor}`, borderBottom: `1px solid ${T.ruleSoft}`, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", fontSize: 11.5 }}>
          <span style={{ display: "inline-flex", gap: 5, alignItems: "center", borderRadius: 999, padding: "1px 8px", background: `color-mix(in srgb, ${phaseColor} 15%, ${T.surface})`, color: T.ink }}>
            <i style={{ width: 8, height: 8, borderRadius: 2, background: phaseColor }} />
            {phase?.name}
          </span>
          {linked ? (
            <span style={{ borderRadius: 999, padding: "1px 8px", border: `1px solid ${T.ruleSoft}`, color: T.ink2 }} title={activity.id}>
              {TERM.templateItem}
            </span>
          ) : (
            <>
              <span style={{ color: T.ink3 }}>프로젝트 고유 활동</span>
              <button
                onClick={() => apply(() => promoteActivity(doc, activity.id).doc)}
                title="다음 프로젝트에서도 챙겨야 할 일이면 표준 항목으로 올립니다 — 템플릿으로 저장할 때 들어갑니다"
                style={{ ...smallButton, marginLeft: "auto", fontSize: 11 }}
              >
                {TERM.templateItem}으로 올리기
              </button>
            </>
          )}
        </div>
        <DraftInput
          ref={nameRef}
          value={activity.name}
          aria-label="활동 이름"
          title="눌러서 이름 고치기"
          onCommit={(name) => apply(() => updateActivity(doc, activity.id, { name }))}
          style={{ ...FIELD, fontSize: 16, fontWeight: 700, padding: "3px 6px", letterSpacing: "-0.015em", border: `1px solid ${T.ruleSoft}` }}
        />
      </div>

      {/* 인스펙터는 세로로 길어서 아래쪽(파일·메모)에서 누른 오류가 위에 뜨면 화면 밖이다.
          실제로 파일이 옮겨졌을 때 "아무 반응 없다"로 보고됐다 — 패널에 붙여 둔다. */}
      {error && (
        <div
          role="alert"
          style={{ position: "sticky", top: 0, zIndex: 3, margin: "10px 14px 0", padding: "7px 10px", borderRadius: 6, fontSize: 12, background: T.criticalBg, border: `1px solid ${T.criticalLine}`, color: T.critical, boxShadow: "0 2px 6px rgba(17,26,35,0.08)" }}
        >
          {error}
        </div>
      )}

      {/* ── 표준 항목 결정 — 미정이면 무엇보다 먼저 ── */}
      {linked && (
        <div style={{ ...block, ...(undecided ? { background: T.criticalBg, borderColor: T.criticalLine } : {}) }}>
          <div style={blockHead(undecided ? T.critical : T.ink3)}>
            {TERM.templateItem} 결정{undecided && <span style={{ color: T.critical }}> — 결정 필요</span>}
          </div>
          <div role="group" aria-label={`${TERM.templateItem} 결정`} style={{ display: "flex", gap: 4 }}>
            {ADOPTIONS.map((value) => (
              <button
                key={value}
                aria-pressed={activity.adoption === value}
                onClick={() => {
                  if (value === "na") {
                    setNaFor(activity.id);
                    setNaReason(activity.naReason ?? "");
                  } else {
                    apply(() => setAdoption(doc, activity.id, value));
                  }
                }}
                style={{ ...pill(activity.adoption === value, ADOPTION_COLOR[value]), flex: 1, borderRadius: 6, padding: "3px 6px" }}
              >
                {ADOPTION_LABEL[value]}
              </button>
            ))}
          </div>
          {naFor === activity.id && (
            <div style={{ display: "flex", gap: 6, padding: 7, background: T.warnBg, borderRadius: 6 }}>
              <input
                autoFocus
                value={naReason}
                placeholder="왜 해당없음인가 (필수)"
                aria-label="해당없음 사유"
                onChange={(e) => setNaReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") apply(() => setAdoption(doc, activity.id, "na", naReason));
                  if (e.key === "Escape") setNaFor(null);
                }}
                style={{ ...FIELD, borderColor: T.warnLine }}
              />
              <button onClick={() => apply(() => setAdoption(doc, activity.id, "na", naReason))} style={smallButton}>
                확인
              </button>
            </div>
          )}
          {activity.adoption === "na" && activity.naReason && <p style={{ margin: 0, fontSize: 12, color: T.warn }}>해당없음: {activity.naReason}</p>}
          {(() => {
            // 표준이 들고 다니는 지식 — 조건·요령. 결정하는 자리에서 보여야 뜻이 있다
            const item = doc.template.find((t) => t.id === activity.templateItemId);
            if (!item?.condition && !item?.guidance) return null;
            return (
              <p style={{ margin: 0, fontSize: 11.5, color: T.ink3, lineHeight: 1.5 }}>
                {item.condition && <span>조건: {item.condition}</span>}
                {item.condition && item.guidance && <br />}
                {item.guidance && <span>요령: {item.guidance}</span>}
              </p>
            );
          })()}
        </div>
      )}

      {/* ── 자동 계산 ── */}
      {s && !undecided && activity.adoption !== "na" && (
        <dl style={calcBox}>
          <div style={{ gridColumn: "1 / 3", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <b style={{ fontSize: 11.5 }}>일정</b>
            <span style={{ fontSize: 10.5, fontWeight: 700, border: `1px solid ${T.calcLine}`, borderRadius: 3, padding: "0 4px" }}>자동 계산</span>
          </div>
          <div>
            <dt style={calcDt}>기간</dt>
            <dd style={calcDd}>
              {formatShort(s.es)} → {formatShort(s.ef)}
              {s.finished ? <span style={{ fontWeight: 400, color: T.calc }}> · 실적</span> : s.started ? <span style={{ fontWeight: 400, color: T.calc }}> · 착수 실적</span> : null}
            </dd>
          </div>
          <div title={TERM.floatHint}>
            <dt style={calcDt}>{TERM.float}</dt>
            <dd style={{ ...calcDd, color: s.totalFloat <= 0 ? T.critical : T.ink }}>
              {s.totalFloat < 0 ? `${-s.totalFloat}일 초과` : s.totalFloat === 0 ? `0일 · ${TERM.criticalPath}` : `${s.totalFloat}일`}
            </dd>
          </div>
          <div>
            <dt style={calcDt}>{TERM.latestStart}</dt>
            <dd style={calcDd}>{s.ls}</dd>
          </div>
        </dl>
      )}

      {/* ── 내가 정하는 것 ── */}
      <div style={block}>
        <div style={blockHead(T.act)}>내가 정하는 것</div>
        <Row label="기간" htmlFor="insp-duration">
          <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <DraftNumber
              id="insp-duration"
              min={0}
              value={activity.duration}
              disabled={milestone}
              aria-label="기간"
              onCommit={(duration) => apply(() => updateActivity(doc, activity.id, { duration }))}
              style={{ ...FIELD, width: 58, textAlign: "right", ...(milestone ? { background: T.surfaceAlt, color: T.ink3 } : {}) }}
            />
            <span style={{ fontSize: 12, color: T.ink2 }}>일</span>
            <button
              aria-pressed={calendar}
              disabled={milestone}
              onClick={() => apply(() => updateActivity(doc, activity.id, { basis: calendar ? "workdays" : "calendardays" }))}
              title={`달력일 — ${BASIS_HINT.calendardays}`}
              style={toggle(calendar)}
            >
              달력
            </button>
            <span style={{ fontSize: 11, color: T.ink3 }}>{durationHint}</span>
          </span>
        </Row>
        <Row label="상태">
          <span role="group" aria-label="상태" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {STATUSES.map((st) => (
              <button
                key={st}
                aria-pressed={activity.status === st}
                onClick={() => apply(() => updateActivity(doc, activity.id, { status: st }))}
                style={pill(activity.status === st, STATUS_COLOR[st])}
              >
                {STATUS_LABEL[st]}
              </button>
            ))}
          </span>
        </Row>
        <Row label={TERM.owner} htmlFor="insp-owner">
          <input
            id="insp-owner"
            value={activity.owner ?? ""}
            placeholder="비어 있음 — 예: 생산기술 김OO"
            list="cairn-owners"
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { owner: e.target.value }), `owner:${activity.id}`)}
            style={{ ...FIELD, ...(activity.owner?.trim() ? {} : FIELD_EMPTY) }}
          />
        </Row>
        {/* 같은 템플릿으로 여러 프로젝트를 돌리면 같은 이름을 매번 다시 적는다 — 문서에 있는 값을 후보로 */}
        <datalist id="cairn-owners">
          {owners.map((o) => <option key={o} value={o} />)}
        </datalist>
        <datalist id="cairn-parties">
          {parties.map((p) => <option key={p} value={p} />)}
        </datalist>
      </div>

      {/* ── 연결 ── */}
      <div style={{ ...block, background: T.surfaceAlt, borderStyle: "dashed" }}>
        <div style={blockHead(T.ink3)}>
          연결 <span style={{ fontWeight: 400, color: T.ink3 }}>앞 {predecessors.length} · 뒤 {successors.length}</span>
        </div>
        {linkRows(predecessors, "from", "앞")}
        {linkRows(successors, "to", "뒤")}
        {adding ? (
          <LinkPicker
            doc={doc}
            result={result}
            activityId={activity.id}
            side={adding}
            onCancel={() => setAdding(null)}
            onPick={(other) => apply(() => addLink(doc, adding === "pred" ? { from: other, to: activity.id } : { from: activity.id, to: other }))}
          />
        ) : (
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <button style={linkButton} onClick={() => setAdding("pred")}>+ 앞 활동</button>
            <button style={linkButton} onClick={() => setAdding("succ")}>+ 뒤 활동</button>
            {onStartChain && (
              <button style={linkButton} onClick={onStartChain} title="이 활동 뒤에 여러 활동을 Enter 로 이어 넣습니다 (Shift+N)">
                + 이어 넣기
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── 게이트 조건 — 게이트는 이것이 본론이라 접지 않는다 ── */}
      {gate && (
        <div style={block}>
          <div style={blockHead(gate.criteria.length === 0 ? T.critical : T.ink3)}>
            게이트 조건 ({gate.criteria.filter((c) => c.done).length}/{gate.criteria.length})
          </div>
          {gate.criteria.length === 0 && (
            <p style={{ margin: 0, fontSize: 11.5, color: T.critical }}>통과 조건이 없는 게이트입니다 — 무엇을 확인해야 통과인지 적어 두세요.</p>
          )}
          <ChecklistEditor
            items={gate.criteria}
            placeholder="통과 조건 추가 (Enter)"
            onToggle={(text, done) => apply(() => setGateCriterion(doc, activity.id, text, done))}
            onRename={(text, next) => apply(() => updateGateCriterion(doc, activity.id, text, { text: next }))}
            onRequired={(text, required) => apply(() => updateGateCriterion(doc, activity.id, text, { required }))}
            onRemove={(text) => apply(() => removeGateCriterion(doc, activity.id, text))}
            onAdd={(text) => apply(() => addGateCriterion(doc, activity.id, text))}
          />
        </div>
      )}

      {/* ── 접힌 줄 — 값이 있으면 요약이 진하다 ── */}
      <div style={{ margin: "10px 14px 0", borderTop: `1px solid ${T.rule}` }}>
        {fold(
          "dates",
          "날짜 제약",
          dateSummary || "없음",
          Boolean(dateSummary),
          <>
            <Row label={TERM.constraint} htmlFor="insp-constraint">
              <input
                id="insp-constraint"
                type="date"
                value={activity.constraint?.date ?? ""}
                onChange={(e) => apply(() => updateActivity(doc, activity.id, { constraint: e.target.value ? { type: "SNET", date: e.target.value } : null }))}
                style={FIELD}
                title={`${TERM.constraintHint} (SNET)`}
              />
            </Row>
            <Row label={TERM.deadline} htmlFor="insp-deadline">
              <input
                id="insp-deadline"
                type="date"
                value={activity.deadline ?? ""}
                onChange={(e) => apply(() => updateActivity(doc, activity.id, { deadline: e.target.value || undefined }))}
                style={FIELD}
                title={TERM.deadlineHint}
              />
            </Row>
          </>,
        )}
        {fold(
          "party",
          TERM.party,
          activity.party?.trim() || "없음",
          Boolean(activity.party?.trim()),
          <Row label={TERM.party} htmlFor="insp-party">
            <input
              id="insp-party"
              value={activity.party ?? ""}
              placeholder="외부 수행 업체"
              list="cairn-parties"
              onChange={(e) => apply(() => updateActivity(doc, activity.id, { party: e.target.value }), `party:${activity.id}`)}
              style={FIELD}
            />
          </Row>,
        )}
        {activity.adoption !== "na" &&
          fold(
            "actuals",
            "실적",
            actualSummary,
            Boolean(activity.actualStart || activity.actualFinish),
            <>
              {activity.actualStart && (
                <span style={{ fontSize: 11.5, color: T.calc }} title={TERM.actualsHint}>
                  {activity.actualFinish ? "끝남 — 계획 대신 이 날짜로 계산" : "진행 중 — 착수는 이 날짜로 계산"}
                </span>
              )}
              <Row label="착수" htmlFor="insp-actual-start">
                <span style={{ display: "flex", gap: 6 }}>
                  <input
                    id="insp-actual-start"
                    type="date"
                    value={activity.actualStart ?? ""}
                    aria-label={TERM.actualStart}
                    onChange={(e) => apply(() => updateActivity(doc, activity.id, { actualStart: e.target.value || null }))}
                    style={FIELD}
                  />
                  {!activity.actualStart && (
                    <button
                      onClick={() => apply(() => updateActivity(doc, activity.id, { actualStart: today }))}
                      style={{ ...smallButton, whiteSpace: "nowrap" }}
                      title={`오늘(${today}) 시작한 것으로 적습니다`}
                    >
                      오늘 착수
                    </button>
                  )}
                </span>
              </Row>
              {!milestone && (
                <Row label="종료" htmlFor="insp-actual-finish">
                  <span style={{ display: "flex", gap: 6 }}>
                    <input
                      id="insp-actual-finish"
                      type="date"
                      value={activity.actualFinish ?? ""}
                      aria-label={TERM.actualFinish}
                      disabled={!activity.actualStart}
                      min={activity.actualStart}
                      onChange={(e) => apply(() => updateActivity(doc, activity.id, { actualFinish: e.target.value || null }))}
                      style={{ ...FIELD, ...(activity.actualStart ? {} : { background: T.surfaceAlt, color: T.ink3 }) }}
                      title={activity.actualStart ? undefined : `${TERM.actualStart}부터 적으세요`}
                    />
                    {activity.actualStart && !activity.actualFinish && (
                      <button
                        onClick={() => apply(() => updateActivity(doc, activity.id, { actualFinish: today }))}
                        style={{ ...smallButton, whiteSpace: "nowrap" }}
                        title={`오늘(${today}) 끝난 것으로 적습니다 — 상태가 완료가 됩니다`}
                      >
                        오늘 완료
                      </button>
                    )}
                  </span>
                </Row>
              )}
              {activity.status === "done" && !activity.actualFinish && (
                <p style={{ margin: 0, fontSize: 11.5, color: T.warn }}>
                  완료인데 {TERM.actualFinish}이 없습니다 — 계획 날짜로 계산합니다. 언제 끝났는지 적으면 후행이 사실에서 출발합니다.
                </p>
              )}
            </>,
          )}
        {fold(
          "deliverables",
          "산출물",
          deliverables.length ? `${deliverables.filter((d) => d.done).length}/${deliverables.length}` : "없음",
          deliverables.length > 0,
          <ChecklistEditor
            // 산출물의 식별자는 `name`, 게이트 조건은 `text` 다. 편집기는 한 벌이라 여기서 맞춘다.
            items={deliverables.map((d) => ({ text: d.name, done: d.done }))}
            placeholder="산출물 추가 (Enter)"
            onToggle={(name, done) => apply(() => updateDeliverable(doc, activity.id, name, { done }))}
            onRename={(name, next) => apply(() => updateDeliverable(doc, activity.id, name, { name: next }))}
            onRemove={(name) => apply(() => removeDeliverable(doc, activity.id, name))}
            onAdd={(name) => apply(() => addDeliverable(doc, activity.id, name))}
          />,
        )}
        {fold(
          "files",
          "파일",
          files.length ? `${files.length}개` : "없음",
          files.length > 0,
          <FileLinks
            files={files}
            canLink={canLinkFiles}
            onPick={() =>
              void attempt(async () => {
                const path = await onPickFilePath();
                if (path) onChange(addFileRef(doc, activity.id, path));
              })
            }
            onOpen={(path) =>
              void attempt(async () => {
                try {
                  await onOpenFilePath(path);
                  setMissingFile(null);
                } catch (e) {
                  setMissingFile(path);
                  throw e;
                }
              })
            }
            missingPath={missingFile}
            onLabel={(path, label) => apply(() => updateFileRef(doc, activity.id, path, { label }))}
            onRemove={(path) => apply(() => removeFileRef(doc, activity.id, path))}
          />,
        )}
        {fold(
          "notes",
          "메모",
          activity.notes?.trim() ? activity.notes.trim().split("\n")[0] : "없음",
          Boolean(activity.notes?.trim()),
          <textarea
            value={activity.notes ?? ""}
            placeholder="확인할 것, 주의할 것"
            aria-label="메모"
            rows={3}
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { notes: e.target.value }), `notes:${activity.id}`)}
            style={{ ...FIELD, resize: "vertical", lineHeight: 1.5 }}
          />,
        )}
        {fold(
          "kind",
          "단계 · 종류 바꾸기",
          KIND_LABEL[activity.kind],
          activity.kind !== "task",
          <>
            <Row label="단계">
              <span role="group" aria-label="단계" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {[...doc.phases].sort((a, b) => a.order - b.order).map((p) => (
                  <button
                    key={p.id}
                    aria-pressed={activity.phaseId === p.id}
                    onClick={() => apply(() => updateActivity(doc, activity.id, { phaseId: p.id }))}
                    style={pill(activity.phaseId === p.id, T.ink)}
                  >
                    <i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 2, background: p.color, marginRight: 5 }} />
                    {p.name}
                  </button>
                ))}
              </span>
            </Row>
            <Row label="종류">
              <span role="group" aria-label="종류" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {KINDS.map((k) => (
                  <button
                    key={k}
                    aria-pressed={activity.kind === k}
                    title={KIND_HINT[k]}
                    onClick={() => {
                      if (k === activity.kind) return;
                      // 조건이 있는 게이트를 다른 종류로 바꾸면 조건이 사라진다 — 먼저 묻는다
                      if (activity.kind === "gate" && (gate?.criteria.length ?? 0) > 0) {
                        setConfirming({ kind: "kind", next: k });
                        return;
                      }
                      apply(() => setActivityKind(doc, activity.id, k));
                    }}
                    style={pill(activity.kind === k, T.ink)}
                  >
                    {k === "milestone" ? "◆ " : k === "gate" ? "◇ " : ""}
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </span>
            </Row>
            {confirming?.kind === "kind" && (
              <div style={confirmBox}>
                <span>
                  {KIND_LABEL[confirming.next]}으로 바꾸면 통과 조건 <b>{gate?.criteria.length ?? 0}건</b>이 함께 사라집니다.
                </span>
                <span style={{ display: "flex", gap: 4, marginTop: 5 }}>
                  <button onClick={() => apply(() => setActivityKind(doc, activity.id, confirming.next))} style={{ ...smallButton, color: T.critical }}>
                    바꿉니다
                  </button>
                  <button onClick={() => setConfirming(null)} style={smallButton}>그만둡니다</button>
                </span>
              </div>
            )}
          </>,
        )}
      </div>

      {/* 삭제는 맨 아래 — 이름 바로 밑에 두면 이름을 고치러 온 손이 스친다 */}
      <div style={{ margin: "14px 14px 0" }}>
        {confirming?.kind === "delete" ? (
          <div style={confirmBox}>
            <span>
              <b>‘{activity.name}’</b>을(를) 지웁니다. 연결 {predecessors.length + successors.length}건
              {gate ? ` · 통과 조건 ${gate.criteria.length}건` : ""}이 함께 사라집니다. 되돌리기(Ctrl+Z)는 됩니다.
            </span>
            <span style={{ display: "flex", gap: 4, marginTop: 5 }}>
              <button
                onClick={() =>
                  apply(() => {
                    const next = removeActivity(doc, activity.id);
                    onSelect(null);
                    return next;
                  })
                }
                style={{ ...smallButton, color: T.critical }}
              >
                지웁니다
              </button>
              <button onClick={() => setConfirming(null)} style={smallButton}>그만둡니다</button>
            </span>
          </div>
        ) : (
          <button onClick={() => setConfirming({ kind: "delete" })} style={{ ...linkButton, color: T.critical }}>
            활동 삭제
          </button>
        )}
      </div>
    </aside>
  );
}

const block: React.CSSProperties = {
  margin: "10px 14px 0",
  background: T.surface,
  border: `1px solid ${T.rule}`,
  borderRadius: 8,
  padding: "10px 11px",
  display: "flex",
  flexDirection: "column",
  gap: 9,
};

const blockHead = (bar: string): React.CSSProperties => ({
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 11.5,
  fontWeight: 700,
  color: T.ink2,
  borderLeft: `3px solid ${bar}`,
  paddingLeft: 6,
});

const calcBox: React.CSSProperties = {
  margin: "10px 14px 0",
  background: T.calcBg,
  border: `1px solid ${T.calcLine}`,
  borderRadius: 8,
  padding: "9px 11px",
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "6px 10px",
  color: T.calc,
};
const calcDt: React.CSSProperties = { fontSize: 11, color: T.calc };
const calcDd: React.CSSProperties = { margin: 0, fontWeight: 700, fontSize: 12.5, color: T.ink };

const confirmBox: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  margin: "4px 0 2px",
  padding: "7px 10px",
  borderRadius: 6,
  fontSize: 12,
  lineHeight: 1.5,
  background: T.criticalBg,
  border: `1px solid ${T.criticalLine}`,
  color: T.ink2,
};

const shell: React.CSSProperties = {
  background: T.surfaceAlt,
  borderLeft: `1px solid ${T.rule}`,
  overflow: "auto",
  paddingBottom: 40,
  height: "100%",
};

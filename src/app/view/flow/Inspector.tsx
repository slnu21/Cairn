/**
 * 선택한 활동의 상세이자 **편집기**.
 *
 * 흐름 지도가 답하지 못하는 것 — 왜 이 날짜인가, 무엇이 걸려 있나 — 을 답하고,
 * 그 자리에서 고칠 수 있게 한다.
 *
 * 문서를 바꾸는 규칙은 전부 `core/edit` · `core/decisions` 에 있다. 여기서는 부르기만 한다.
 */

import { useState } from "react";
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
  BASIS_LABEL,
  KIND_HINT,
  KIND_LABEL,
  LINK_TYPE_LABEL,
  STATUS_LABEL,
  TERM,
} from "../../core/labels";
import {
  addDeliverable,
  addFileRef,
  addLink,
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
import type { ScheduleResult } from "../../core/schedule";
import { T } from "../theme";
import { ChecklistEditor } from "./ChecklistEditor";
import { FileLinks } from "./FileLinks";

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
}

// 라벨은 전부 `core/labels` 에서 온다 — 여기서 사전을 또 들면 점검·표·내보내기와 갈라진다.
const KINDS: readonly ActivityKind[] = ["task", "milestone", "gate"];
const LINK_TYPES: readonly LinkType[] = ["FS", "SS", "FF", "SF"];
const STATUSES = ["todo", "doing", "blocked", "done"] as const;
const ADOPTIONS: readonly Adoption[] = ["adopted", "na", "undecided"];

const input: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  padding: "4px 7px",
  font: "inherit",
  fontSize: 12.5,
  width: "100%",
  minWidth: 0,
  background: T.surface,
  color: T.ink,
};

const heading: React.CSSProperties = {
  margin: "16px 0 7px",
  fontSize: 12,
  color: T.ink2,
  fontWeight: 600,
};

const smallButton: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  background: T.surface,
  padding: "2px 8px",
  font: "inherit",
  fontSize: 11.5,
  color: T.ink2,
  cursor: "pointer",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "grid", gridTemplateColumns: "72px 1fr", gap: 8, alignItems: "center", fontSize: 12.5 }}>
      <span style={{ color: T.ink3 }}>{label}</span>
      {children}
    </label>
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
}: InspectorProps) {
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<"pred" | "succ" | null>(null);
  const [naFor, setNaFor] = useState<string | null>(null);
  /** 열기에 실패한 파일 경로. 오류를 누른 자리에서도 보여 주려고 따로 들고 있다. */
  const [missingFile, setMissingFile] = useState<string | null>(null);
  const [naReason, setNaReason] = useState("");

  const activity = selectedId ? doc.activities.find((a) => a.id === selectedId) : undefined;
  const s = selectedId ? result.byId[selectedId] : undefined;

  const apply = (fn: () => CairnDoc, mergeKey?: string) => {
    try {
      onChange(fn(), mergeKey);
      setError(null);
      setAdding(null);
      setNaFor(null);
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

  if (!activity) {
    return (
      <aside style={shell}>
        <p style={{ color: T.ink3, fontSize: 12.5, margin: 0 }}>
          활동을 고르면 왜 그 날짜인지, 무엇이 걸려 있는지 보여주고 여기서 고칠 수 있습니다.
        </p>
      </aside>
    );
  }

  const color = new Map(doc.phases.map((p) => [p.id, p.color]));
  const predecessors = doc.links.filter((l) => l.to === activity.id);
  const successors = doc.links.filter((l) => l.from === activity.id);
  const gate = doc.gates.find((g) => g.activityId === activity.id);
  const undecided = activity.adoption === "undecided";
  const linked = Boolean(activity.templateItemId);
  const milestone = activity.kind === "milestone";

  const connectable = doc.activities.filter(
    (a) =>
      a.id !== activity.id &&
      !predecessors.some((l) => l.from === a.id) &&
      !successors.some((l) => l.to === a.id),
  );

  const chain = (links: typeof predecessors, key: "from" | "to") => (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {links.map((l) => {
        const other = doc.activities.find((a) => a.id === l[key]);
        if (!other) return null;
        // 두 줄이다 — 관계 유형에 코드만 두면 52px 에 들어가지만 뜻을 모른다. 라벨을 보이려면
        // 이름과 한 줄에 못 넣는다(패널 322px).
        return (
          <div key={l.id} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <button
                onClick={() => onSelect(other.id)}
                style={{ ...smallButton, flex: 1, textAlign: "left", display: "flex", gap: 7, alignItems: "center", fontSize: 12.5, padding: "5px 8px" }}
              >
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: color.get(other.phaseId), flex: "0 0 6px" }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{other.name}</span>
              </button>
              <button onClick={() => apply(() => removeLink(doc, l.id))} style={{ ...smallButton, padding: "2px 6px" }} title="연결 끊기">
                ✕
              </button>
            </div>
            <div style={{ display: "flex", gap: 4, alignItems: "center", paddingLeft: 2 }}>
              <select
                value={l.type}
                onChange={(e) => apply(() => updateLink(doc, l.id, { type: e.target.value as LinkType }))}
                style={{ ...input, flex: 1, padding: "2px 4px", fontSize: 11.5, color: T.ink2 }}
                title="관계 유형"
              >
                {LINK_TYPES.map((t) => (
                  <option key={t} value={t}>{t} · {LINK_TYPE_LABEL[t]}</option>
                ))}
              </select>
              <label style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 11.5, color: T.ink3 }} title={TERM.lagHint}>
                {TERM.lag}
                <input
                  type="number"
                  value={l.lag}
                  onChange={(e) => apply(() => updateLink(doc, l.id, { lag: Number(e.target.value) }), `lag:${l.id}`)}
                  style={{ ...input, width: 52, padding: "2px 4px", fontSize: 11.5 }}
                  aria-label={`${TERM.lag} (근무일)`}
                />
                일
              </label>
            </div>
          </div>
        );
      })}
    </div>
  );

  const addForm = (side: "pred" | "succ") => (
    <select
      autoFocus
      defaultValue=""
      onChange={(e) => {
        const other = e.target.value;
        if (!other) return;
        apply(() =>
          addLink(doc, side === "pred" ? { from: other, to: activity.id } : { from: activity.id, to: other }),
        );
      }}
      style={{ ...input, marginTop: 4 }}
    >
      <option value="">활동 고르기…</option>
      {connectable.map((a) => (
        <option key={a.id} value={a.id}>{a.name}</option>
      ))}
    </select>
  );

  return (
    <aside style={shell}>
      <input
        value={activity.name}
        onChange={(e) => apply(() => updateActivity(doc, activity.id, { name: e.target.value }), `name:${activity.id}`)}
        style={{ ...input, fontSize: 15, fontWeight: 600, padding: "5px 8px", marginBottom: 4, letterSpacing: "-0.015em" }}
      />
      <div style={{ fontSize: 11.5, color: T.ink3, marginBottom: 12, display: "flex", gap: 8 }}>
        <span>{activity.id}</span>
        {linked && <span>{TERM.templateItem}</span>}
        <button
          onClick={() => {
            if (confirm(`'${activity.name}' 을(를) 지웁니다. 걸려 있던 연결과 게이트도 함께 사라집니다.`)) {
              apply(() => {
                const next = removeActivity(doc, activity.id);
                onSelect(null);
                return next;
              });
            }
          }}
          style={{ ...smallButton, marginLeft: "auto", color: T.critical }}
        >
          활동 삭제
        </button>
      </div>

      {/* 인스펙터는 세로로 길어서 아래쪽(파일·메모)에서 누른 오류가 위에 뜨면 화면 밖이다.
          실제로 파일이 옮겨졌을 때 "아무 반응 없다"로 보고됐다 — 패널에 붙여 둔다. */}
      {error && (
        <div
          role="alert"
          style={{
            position: "sticky",
            top: -16,
            zIndex: 3,
            margin: "0 0 10px",
            padding: "7px 10px",
            borderRadius: 6,
            fontSize: 12,
            background: "#FCF3F1",
            border: "1px solid #E8C9C4",
            color: T.critical,
            boxShadow: "0 2px 6px rgba(17,26,35,0.08)",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        <Field label="단계">
          <select
            value={activity.phaseId}
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { phaseId: e.target.value }))}
            style={input}
          >
            {[...doc.phases].sort((a, b) => a.order - b.order).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>

        <Field label="종류">
          <select
            value={activity.kind}
            onChange={(e) => {
              const next = e.target.value as ActivityKind;
              if (activity.kind === "gate" && (gate?.criteria.length ?? 0) > 0) {
                if (!confirm(`통과 조건 ${gate!.criteria.length}건이 함께 사라집니다. 계속할까요?`)) return;
              }
              apply(() => setActivityKind(doc, activity.id, next));
            }}
            style={input}
            title={KIND_HINT[activity.kind]}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </select>
        </Field>

        <Field label="상태">
          <select
            value={activity.status}
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { status: e.target.value as typeof activity.status }))}
            style={input}
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>{STATUS_LABEL[st]}</option>
            ))}
          </select>
        </Field>

        <Field label="기간">
          <span style={{ display: "flex", gap: 6 }}>
            <input
              type="number"
              min={0}
              value={activity.duration}
              disabled={milestone}
              onChange={(e) => apply(() => updateActivity(doc, activity.id, { duration: Number(e.target.value) }), `duration:${activity.id}`)}
              style={{ ...input, width: 64, ...(milestone ? { background: T.surfaceAlt, color: T.ink3 } : {}) }}
              title={milestone ? "마일스톤은 기간이 0이다" : undefined}
            />
            <select
              value={activity.basis}
              disabled={milestone}
              onChange={(e) => apply(() => updateActivity(doc, activity.id, { basis: e.target.value as typeof activity.basis }))}
              style={{ ...input, ...(milestone ? { background: T.surfaceAlt, color: T.ink3 } : {}) }}
              title={`${BASIS_LABEL[activity.basis]} — ${BASIS_HINT[activity.basis]}`}
            >
              <option value="workdays">{BASIS_LABEL.workdays}</option>
              <option value="calendardays">{BASIS_LABEL.calendardays}</option>
            </select>
          </span>
        </Field>

        <Field label={TERM.constraint}>
          <input
            type="date"
            value={activity.constraint?.date ?? ""}
            onChange={(e) =>
              apply(() =>
                updateActivity(doc, activity.id, {
                  constraint: e.target.value ? { type: "SNET", date: e.target.value } : null,
                }),
              )
            }
            style={input}
            title={`${TERM.constraintHint} (SNET)`}
          />
        </Field>

        <Field label={TERM.owner}>
          <input
            value={activity.owner ?? ""}
            placeholder="예: 생산기술 김OO"
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { owner: e.target.value }), `owner:${activity.id}`)}
            style={input}
          />
        </Field>

        <Field label={TERM.party}>
          <input
            value={activity.party ?? ""}
            placeholder="외부 수행 업체"
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { party: e.target.value }), `party:${activity.id}`)}
            style={input}
          />
        </Field>

        <Field label={TERM.deadline}>
          <input
            type="date"
            value={activity.deadline ?? ""}
            onChange={(e) => apply(() => updateActivity(doc, activity.id, { deadline: e.target.value || undefined }))}
            style={input}
            title={TERM.deadlineHint}
          />
        </Field>
      </div>

      {linked && (
        <>
          <h4 style={heading}>{TERM.templateItem} 결정</h4>
          <div style={{ display: "flex", gap: 0 }}>
            {ADOPTIONS.map((value, i) => (
              <button
                key={value}
                onClick={() => {
                  if (value === "na") {
                    setNaFor(activity.id);
                    setNaReason(activity.naReason ?? "");
                  } else {
                    apply(() => setAdoption(doc, activity.id, value));
                  }
                }}
                style={{
                  border: `1px solid ${activity.adoption === value ? "#2B5FA8" : T.rule}`,
                  borderLeft: i === 0 ? `1px solid ${activity.adoption === value ? "#2B5FA8" : T.rule}` : "none",
                  borderRadius: i === 0 ? "5px 0 0 5px" : i === 2 ? "0 5px 5px 0" : 0,
                  background: activity.adoption === value ? "#2B5FA8" : T.surface,
                  color: activity.adoption === value ? "#fff" : T.ink2,
                  padding: "3px 10px",
                  font: "inherit",
                  fontSize: 11.5,
                  cursor: "pointer",
                  flex: 1,
                }}
              >
                {ADOPTION_LABEL[value]}
              </button>
            ))}
          </div>
          {naFor === activity.id && (
            <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
              <input
                autoFocus
                value={naReason}
                placeholder="왜 해당없음인가"
                onChange={(e) => setNaReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") apply(() => setAdoption(doc, activity.id, "na", naReason));
                  if (e.key === "Escape") setNaFor(null);
                }}
                style={input}
              />
              <button onClick={() => apply(() => setAdoption(doc, activity.id, "na", naReason))} style={smallButton}>
                확인
              </button>
            </div>
          )}
          {activity.adoption === "na" && activity.naReason && (
            <p style={{ margin: "6px 0 0", fontSize: 12, color: T.ink2 }}>{activity.naReason}</p>
          )}
        </>
      )}

      {s && !undecided && activity.adoption !== "na" && (
        <>
          <h4 style={heading}>계산된 일정</h4>
          <dl style={{ display: "grid", gridTemplateColumns: "72px 1fr", gap: "5px 8px", fontSize: 12.5, margin: 0 }}>
            <dt style={{ color: T.ink3 }}>기간</dt>
            <dd style={{ margin: 0 }}>{s.es} – {s.ef}</dd>
            <dt style={{ color: T.ink3 }} title={TERM.floatHint}>{TERM.float}</dt>
            <dd style={{ margin: 0, color: s.totalFloat <= 0 ? T.critical : T.ink, fontWeight: s.totalFloat <= 0 ? 600 : 400 }}>
              {s.totalFloat < 0
                ? `${-s.totalFloat}일 초과 — 이미 늦었다`
                : s.totalFloat === 0
                  ? `0일 · ${TERM.criticalPath}`
                  : `${s.totalFloat}일`}
            </dd>
            <dt style={{ color: T.ink3 }}>{TERM.latestStart}</dt>
            <dd style={{ margin: 0 }}>{s.ls}</dd>
          </dl>
        </>
      )}

      <h4 style={heading}>
        선행 ({predecessors.length})
        <button onClick={() => setAdding(adding === "pred" ? null : "pred")} style={{ ...smallButton, marginLeft: 8 }}>
          + 추가
        </button>
      </h4>
      {chain(predecessors, "from")}
      {adding === "pred" && addForm("pred")}

      <h4 style={heading}>
        후행 ({successors.length})
        <button onClick={() => setAdding(adding === "succ" ? null : "succ")} style={{ ...smallButton, marginLeft: 8 }}>
          + 추가
        </button>
      </h4>
      {chain(successors, "to")}
      {adding === "succ" && addForm("succ")}

      {gate && (
        <>
          <h4 style={heading}>
            게이트 조건 ({gate.criteria.filter((c) => c.done).length}/{gate.criteria.length})
          </h4>
          {gate.criteria.length === 0 && (
            <p style={{ margin: "0 0 5px", fontSize: 11.5, color: T.critical }}>
              통과 조건이 없는 게이트입니다 — 무엇을 확인해야 통과인지 적어 두세요.
            </p>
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
        </>
      )}

      <h4 style={heading}>
        산출물 ({(activity.deliverables ?? []).filter((d) => d.done).length}/
        {(activity.deliverables ?? []).length})
      </h4>
      <ChecklistEditor
        // 산출물의 식별자는 `name`, 게이트 조건은 `text` 다. 편집기는 한 벌이라 여기서 맞춘다.
        items={(activity.deliverables ?? []).map((d) => ({ text: d.name, done: d.done }))}
        placeholder="산출물 추가 (Enter)"
        onToggle={(name, done) => apply(() => updateDeliverable(doc, activity.id, name, { done }))}
        onRename={(name, next) => apply(() => updateDeliverable(doc, activity.id, name, { name: next }))}
        onRemove={(name) => apply(() => removeDeliverable(doc, activity.id, name))}
        onAdd={(name) => apply(() => addDeliverable(doc, activity.id, name))}
      />

      <h4 style={heading}>파일 ({(activity.files ?? []).length})</h4>
      <FileLinks
        files={activity.files ?? []}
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
      />

      <h4 style={heading}>메모</h4>
      <textarea
        value={activity.notes ?? ""}
        placeholder="확인할 것, 주의할 것"
        rows={3}
        onChange={(e) => apply(() => updateActivity(doc, activity.id, { notes: e.target.value }), `notes:${activity.id}`)}
        style={{ ...input, resize: "vertical", lineHeight: 1.5 }}
      />
    </aside>
  );
}

const shell: React.CSSProperties = {
  background: T.surface,
  borderLeft: `1px solid ${T.rule}`,
  overflow: "auto",
  padding: "16px 18px 40px",
  height: "100%",
};

/**
 * 점검 — 이 앱의 주장이 화면이 되는 자리.
 *
 * 템플릿 항목은 **채택**하거나 **해당없음(사유 필수)**으로 명시해야 하고, 둘 중 아무것도
 * 아니면 `미결정`으로 남는다. 여기서 처음으로 그 결정을 바꿀 수 있다.
 *
 * 문서를 바꾸는 규칙은 전부 `core/decisions` 와 `core/edit` 에 있다. 여기서는 부르기만 한다.
 *
 * **기준을 고치는 일은 결정하는 일과 다르다.** 템플릿 항목 자체를 더하고 지우는 손잡이는
 * `항목 편집` 을 눌러야 나온다 — 늘 열려 있으면 걸리는 항목을 해당없음으로 접는 대신
 * 지워 버리는 길이 더 쉬워지고, 그건 이 앱이 막으려던 바로 그 묵시적 누락이다.
 */

import { Fragment, useState } from "react";
import type { CoverageResult, TemplateItem } from "../../core/coverage";
import { allGateStatuses, instantiateTemplateItem, setAdoption, setGateCriterion } from "../../core/decisions";
import type { Adoption, CairnDoc, TemplateRequirement } from "../../core/doc";
import { ADOPTION_LABEL, DECISION_NEEDED, REQUIREMENT_LABEL, TERM } from "../../core/labels";
import {
  addPhase,
  addTemplateItem,
  movePhase,
  removePhase,
  removeTemplateItem,
  templateItemRemoval,
  updatePhase,
  updateTemplateItem,
} from "../../core/edit";
import { DraftInput } from "../DraftInput";
import type { ProjectTemplate } from "../../core/template";
import { CalendarCard } from "./CalendarCard";
import { TemplateSyncBanner } from "./TemplateSyncBanner";
import { T } from "../theme";

export interface CoveragePanelProps {
  doc: CairnDoc;
  template: readonly TemplateItem[];
  coverage: CoverageResult;
  /** `mergeKey` 를 주면 같은 칸을 이어 고치는 동안 되돌리기 한 걸음으로 합쳐진다. */
  onChange: (next: CairnDoc, mergeKey?: string) => void;
  onSelect: (activityId: string) => void;
  /** 표준 개정을 견줄 템플릿들(보관함 + 내장). 문서의 `templateRef.id` 로 찾는다. */
  templates?: readonly ProjectTemplate[];
}

const cell: React.CSSProperties = {
  padding: "8px 12px",
  borderBottom: `1px solid ${T.ruleFaint}`,
  verticalAlign: "top",
};

const headCell: React.CSSProperties = {
  ...cell,
  textAlign: "left",
  fontWeight: 600,
  color: T.ink2,
  fontSize: 11.5,
  borderBottom: `1px solid ${T.rule}`,
  background: T.surfaceAlt,
  position: "sticky",
  top: 0,
};

const pill = (state: Adoption): React.CSSProperties => ({
  display: "inline-block",
  padding: "1.5px 8px",
  borderRadius: 20,
  fontSize: 11,
  border: "1px solid",
  ...(state === "adopted"
    ? { color: T.ok, borderColor: T.okLine, background: T.okBg }
    : state === "na"
      ? { color: T.ink3, borderColor: T.rule, background: T.surfaceAlt }
      : { color: T.critical, borderColor: T.criticalLine, background: T.criticalBg, fontWeight: 600 }),
});

const REQUIREMENTS = Object.entries(REQUIREMENT_LABEL) as [TemplateRequirement, string][];

const itemName: React.CSSProperties = {
  border: "1px solid transparent",
  borderRadius: 5,
  padding: "2px 6px",
  font: "inherit",
  fontSize: 12.5,
  background: T.surfaceAlt,
  color: T.ink,
  width: "100%",
};

const phasePick: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 5,
  padding: "2px 4px",
  font: "inherit",
  fontSize: 11.5,
  background: T.surface,
  color: T.ink2,
  maxWidth: 112,
};

/** 결정 버튼 — 켜지면 그 결정의 역할 색(적용 초록 · 해당없음 호박 · 미정 빨강). */
const ADOPTION_COLOR: Record<Adoption, string> = { adopted: T.ok, na: T.warn, undecided: T.critical };
const decisionChoice = (value: Adoption, active: boolean): React.CSSProperties => ({
  font: "inherit",
  border: `1px solid ${active ? ADOPTION_COLOR[value] : T.rule}`,
  background: active ? ADOPTION_COLOR[value] : T.surface,
  color: active ? T.onStrong : T.ink2,
  padding: "2px 9px",
  fontSize: 11.5,
  fontWeight: active ? 600 : 400,
  cursor: "pointer",
});

const choice = (active: boolean): React.CSSProperties => ({
  font: "inherit",
  fontSize: 11.5,
  border: `1px solid ${active ? T.act : T.rule}`,
  background: active ? T.act : T.surface,
  color: active ? "#fff" : T.ink2,
  padding: "2px 8px",
  fontWeight: active ? 600 : 400,
  cursor: "pointer",
});

export function CoveragePanel({ doc, template, coverage, onChange, onSelect, templates = [] }: CoveragePanelProps) {
  const [asking, setAsking] = useState<{ templateItemId: string; reason: string; where: "card" | "table" } | null>(null);
  /** 단계별 펼침. 정하지 않았으면 미정이 있는 단계만 펼친다 — 결정된 24개가 결정할 3개를 묻지 않게. */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState<{ phaseId: string; name: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const templateById = new Map(template.map((t) => [t.id, t]));
  const gates = allGateStatuses(doc);

  const apply = (fn: () => CairnDoc, mergeKey?: string): boolean => {
    try {
      onChange(fn(), mergeKey);
      setError(null);
      setAsking(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };

  const addItem = (phaseId: string, name: string) => {
    if (!name.trim()) return;
    if (apply(() => addTemplateItem(doc, { phaseId, name }).doc)) setAdding(null);
  };

  const decide = (row: CoverageResult["rows"][number], adoption: Adoption, reason?: string) => {
    const item = templateById.get(row.templateItemId);
    if (!item) return;
    apply(() =>
      row.activityId
        ? setAdoption(doc, row.activityId, adoption, reason)
        : instantiateTemplateItem(doc, item, { adoption, naReason: reason }),
    );
  };

  // 단계 순서는 `order` 다. `movePhase` 가 배열이 아니라 `order` 를 맞바꾸므로
  // 배열 순서대로 그리면 흐름 지도·타임라인과 띠 순서가 어긋난다.
  const byPhase = [...doc.phases]
    .sort((a, b) => a.order - b.order)
    .map((phase) => ({ phase, rows: coverage.rows.filter((r) => r.phaseId === phase.id) }))
    // 편집 중에는 빈 단계도 보여야 한다 — 첫 항목을 놓을 자리가 없으면 넣을 수 없다
    .filter((g) => editing || g.rows.length > 0);

  const isOpen = (phaseId: string, rows: CoverageResult["rows"]) =>
    editing || (expanded[phaseId] ?? rows.some((r) => r.state === "undecided"));

  return (
    <div style={{ overflow: "auto", height: "100%", padding: 20, background: T.paper }}>
      {/* ── 결정할 것 먼저 (2026-11-27 검토안 9번) ── */}
      {(() => {
        const todo = coverage.rows.filter((r) => r.state === "undecided");
        const pct = (n: number) => `${coverage.total ? (n / coverage.total) * 100 : 0}%`;
        const clear = todo.length === 0;
        return (
          <section
            aria-label="결정할 것"
            style={{ marginBottom: 16, borderRadius: 8, overflow: "hidden", border: `1px solid ${clear ? T.okLine : T.criticalLine}`, background: T.surface }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 16px", background: clear ? T.okBg : T.criticalBg }}>
              <b style={{ fontSize: 19, color: clear ? T.ok : T.critical, letterSpacing: "-0.02em" }}>
                {clear ? "✓ 모두 결정됨" : `결정할 것 ${todo.length}`}
              </b>
              <span
                title={`${ADOPTION_LABEL.adopted} ${coverage.adopted} · ${ADOPTION_LABEL.na} ${coverage.na} · ${ADOPTION_LABEL.undecided} ${coverage.undecided}`}
                style={{ display: "flex", height: 8, width: 200, maxWidth: "100%", borderRadius: 999, overflow: "hidden", background: T.ruleSoft }}
              >
                <i style={{ width: pct(coverage.adopted), background: T.ok }} />
                <i style={{ width: pct(coverage.na), background: T.warn }} />
                <i style={{ width: pct(coverage.undecided), background: T.critical }} />
              </span>
              <span style={{ fontSize: 12, color: T.ink2 }}>
                {TERM.templateItem}은 {ADOPTION_LABEL.adopted} 또는 {ADOPTION_LABEL.na}(사유 필수)로 정합니다 — 정하지 않으면 {ADOPTION_LABEL.undecided}으로 남아 계속 보입니다.
              </span>
            </div>
            {todo.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px" }}>
                {todo.map((row) => {
                  const item = templateById.get(row.templateItemId);
                  const phase = doc.phases.find((p) => p.id === row.phaseId);
                  const asked = asking?.templateItemId === row.templateItemId && asking.where === "card";
                  return (
                    <div
                      key={row.templateItemId}
                      style={{ border: `1px solid ${T.criticalLine}`, borderLeft: `4px solid ${T.critical}`, borderRadius: 6, padding: "9px 12px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "4px 12px", alignItems: "center", background: T.surface }}
                    >
                      <span style={{ fontWeight: 700, display: "flex", gap: 7, alignItems: "center", flexWrap: "wrap" }}>
                        <span style={{ display: "inline-flex", gap: 5, alignItems: "center", fontWeight: 400, fontSize: 11.5, borderRadius: 999, padding: "1px 8px", background: `color-mix(in srgb, ${phase?.color ?? T.ink3} 15%, ${T.surface})` }}>
                          <i style={{ width: 8, height: 8, borderRadius: 2, background: phase?.color ?? T.ink3 }} />
                          {phase?.name}
                        </span>
                        {row.activityId ? (
                          <button onClick={() => onSelect(row.activityId!)} style={{ font: "inherit", fontWeight: 700, border: 0, background: "none", padding: 0, cursor: "pointer", color: T.ink }} title="흐름도에서 보기">
                            {row.name}
                          </button>
                        ) : (
                          row.name
                        )}
                        <span style={{ fontWeight: 400, fontSize: 11.5, color: T.ink3 }}>{REQUIREMENT_LABEL[row.requirement]}</span>
                      </span>
                      <span style={{ gridRow: "1 / 3", gridColumn: 2, display: "flex", gap: 6 }}>
                        <button
                          onClick={() => decide(row, "adopted")}
                          style={{ ...decisionChoice("adopted", true), borderRadius: 6, padding: "4px 12px" }}
                          aria-label={`${row.name} ${ADOPTION_LABEL.adopted}`}
                        >
                          {ADOPTION_LABEL.adopted}
                        </button>
                        <button
                          onClick={() => setAsking({ templateItemId: row.templateItemId, reason: row.naReason ?? "", where: "card" })}
                          style={{ ...decisionChoice("na", false), borderColor: T.warnLine, color: T.warn, background: T.warnBg, borderRadius: 6, padding: "4px 12px", fontWeight: 600 }}
                          aria-label={`${row.name} ${ADOPTION_LABEL.na}`}
                        >
                          {ADOPTION_LABEL.na}…
                        </button>
                      </span>
                      <span style={{ fontSize: 12, color: T.ink2 }}>
                        {[item?.condition ? `조건: ${item.condition}` : "", item?.guidance ?? ""].filter(Boolean).join(" · ") || (row.instantiated ? "" : "프로젝트에 없음 — 적용하면 활동이 생깁니다")}
                      </span>
                      {asked && asking && (
                        <span style={{ gridColumn: "1 / 3", display: "flex", gap: 6, padding: 8, marginTop: 4, background: T.warnBg, borderRadius: 6, flexWrap: "wrap" }}>
                          <input
                            autoFocus
                            value={asking.reason}
                            placeholder="왜 해당없음인가 (필수) — 예: 이번 범위 밖, 다른 부서가 수행"
                            aria-label="해당없음 사유"
                            onChange={(e) => setAsking({ ...asking, reason: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.nativeEvent.isComposing) return;
                              if (e.key === "Enter" && asking.reason.trim()) decide(row, "na", asking.reason);
                              if (e.key === "Escape") setAsking(null);
                            }}
                            style={{ flex: 1, minWidth: 180, border: `1px solid ${T.warnLine}`, borderRadius: 5, padding: "4px 8px", font: "inherit", fontSize: 12.5, background: T.surface, color: T.ink }}
                          />
                          <button
                            disabled={!asking.reason.trim()}
                            onClick={() => decide(row, "na", asking.reason)}
                            style={{ ...decisionChoice("na", Boolean(asking.reason.trim())), borderRadius: 5, opacity: asking.reason.trim() ? 1 : 0.5 }}
                          >
                            {ADOPTION_LABEL.na} 확정
                          </button>
                          <button onClick={() => setAsking(null)} style={{ ...choice(false), borderRadius: 5 }}>
                            취소
                          </button>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {error && (
        <div
          style={{
            margin: "0 0 12px",
            padding: "8px 12px",
            borderRadius: 6,
            fontSize: 12.5,
            background: T.criticalBg,
            border: `1px solid ${T.criticalLine}`,
            color: T.critical,
          }}
        >
          {error}
        </div>
      )}

      <TemplateSyncBanner doc={doc} templates={templates} apply={apply} choice={choice} />

      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 26, padding: "13px 16px", borderBottom: `1px solid ${T.ruleSoft}`, alignItems: "baseline" }}>
          {/* 적용·해당없음·미정 수는 위 "결정할 것" 띠에 있다 — 두 번 세우지 않는다 */}
          <b style={{ fontSize: 13 }}>전체 {TERM.templateItem}</b>
          <span style={{ marginLeft: "auto", color: T.ink3, fontSize: 11.5 }}>
            {doc.project.templateRef
              ? `템플릿 ${templates.find((t) => t.id === doc.project.templateRef!.id)?.name ?? doc.project.templateRef.id} v${doc.project.templateRef.version} · `
              : ""}
            {TERM.templateItem} {coverage.total}개
          </span>
          <button
            onClick={() => {
              setEditing((v) => !v);
              setAdding(null);
              setConfirming(null);
            }}
            aria-pressed={editing}
            style={{ ...choice(editing), borderRadius: 5 }}
            title={`${TERM.templateItem} 자체를 더하거나 지웁니다`}
          >
            항목 편집
          </button>
        </div>

        {editing && (
          <p style={{ margin: 0, padding: "9px 16px", borderBottom: `1px solid ${T.ruleSoft}`, background: T.surfaceAlt, fontSize: 12, color: T.ink2, lineHeight: 1.55 }}>
            지금 고치는 것은 <b style={{ color: T.ink }}>기준</b>입니다. 이번 프로젝트에서 하지 않기로 한
            일은 지우지 말고 <b style={{ color: T.ink }}>{ADOPTION_LABEL.na}</b>으로 두세요 — 지우면 왜 하지 않았는지가
            남지 않습니다. 항목을 지운다는 것은 <b style={{ color: T.ink }}>이런 종류의 프로젝트에서 챙길
            것이 아니었다</b>는 뜻입니다.
          </p>
        )}

        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={{ ...headCell, width: "30%" }}>{TERM.templateItem}</th>
              <th style={{ ...headCell, width: "20%" }}>결정</th>
              <th style={{ ...headCell, width: "12%" }}>요구 수준</th>
              <th style={headCell}>사유 · 비고</th>
              {editing && <th style={{ ...headCell, width: "1%" }} />}
            </tr>
          </thead>
          <tbody>
            {byPhase.map(({ phase, rows }) => (
              <Fragment key={phase.id}>
                <tr>
                  <td colSpan={editing ? 5 : 4} style={{ ...cell, background: `color-mix(in srgb, ${phase.color} 7%, ${T.surfaceAlt})`, fontWeight: 600, fontSize: 12, padding: 0, borderLeft: `4px solid ${phase.color}` }}>
                    <button
                      onClick={() => setExpanded((x) => ({ ...x, [phase.id]: !isOpen(phase.id, rows) }))}
                      aria-expanded={isOpen(phase.id, rows)}
                      disabled={editing}
                      style={{ font: "inherit", fontWeight: 600, width: "100%", display: "flex", alignItems: "center", gap: 8, border: 0, background: "none", padding: "7px 12px", cursor: editing ? "default" : "pointer", color: T.ink, textAlign: "left" }}
                    >
                      <span aria-hidden style={{ color: T.ink3, display: "inline-block", width: 10, transform: isOpen(phase.id, rows) ? "rotate(90deg)" : undefined }}>▸</span>
                      {phase.name}
                      <span style={{ marginLeft: "auto", display: "flex", gap: 5, fontWeight: 400 }}>
                        {(["adopted", "na", "undecided"] as const).map((st) => {
                          const n = rows.filter((r) => r.state === st).length;
                          return n ? (
                            <span key={st} style={pill(st)}>
                              {ADOPTION_LABEL[st]} {n}
                            </span>
                          ) : null;
                        })}
                      </span>
                    </button>
                  </td>
                </tr>
                {isOpen(phase.id, rows) && rows.map((row) => {
                  const isAsking = asking?.templateItemId === row.templateItemId && asking.where === "table";
                  // 지우기 전에 무엇이 사라지는지 core 에게 묻는다 — 규칙을 여기 옮겨 적지 않는다
                  const removal =
                    editing && confirming === row.templateItemId
                      ? templateItemRemoval(doc, row.templateItemId)
                      : null;
                  return (
                    <Fragment key={row.templateItemId}>
                    <tr>
                      <td style={cell}>
                        {editing ? (
                          <DraftInput
                            value={row.name}
                            aria-label={`${TERM.templateItem} 이름`}
                            onCommit={(name) => apply(() => updateTemplateItem(doc, row.templateItemId, { name }))}
                            style={itemName}
                          />
                        ) : row.activityId ? (
                          <button
                            onClick={() => onSelect(row.activityId!)}
                            style={{ border: "none", background: "none", font: "inherit", padding: 0, cursor: "pointer", textAlign: "left" }}
                          >
                            {row.name}
                          </button>
                        ) : (
                          row.name
                        )}
                        {!row.instantiated && (
                          <span style={{ color: T.ink3, fontSize: 11, marginLeft: 7 }}>프로젝트에 없음</span>
                        )}
                        {/* 표준이 들고 다니는 지식 — 요령·산출물. 조건은 요구 수준 칸에 */}
                        {editing ? (
                          <span style={{ display: "grid", gap: 3, marginTop: 4 }}>
                            <DraftInput
                              value={templateById.get(row.templateItemId)?.guidance ?? ""}
                              allowEmpty
                              placeholder="요령 — 이 항목을 챙기는 법 한 줄"
                              aria-label={`${row.name} 요령`}
                              onCommit={(guidance) => apply(() => updateTemplateItem(doc, row.templateItemId, { guidance }))}
                              style={{ ...itemName, fontSize: 11.5, color: T.ink2 }}
                            />
                            <DraftInput
                              value={(templateById.get(row.templateItemId)?.deliverables ?? []).join(", ")}
                              allowEmpty
                              placeholder="산출물 — 쉼표로 구분 (활동의 체크리스트로 깔립니다)"
                              aria-label={`${row.name} 산출물`}
                              onCommit={(text) =>
                                apply(() =>
                                  updateTemplateItem(doc, row.templateItemId, {
                                    deliverables: text.split(",").map((d) => d.trim()).filter(Boolean),
                                  }),
                                )
                              }
                              style={{ ...itemName, fontSize: 11.5, color: T.ink2 }}
                            />
                          </span>
                        ) : (
                          (() => {
                            const item = templateById.get(row.templateItemId);
                            if (!item?.guidance && !item?.deliverables?.length) return null;
                            return (
                              <span style={{ display: "block", color: T.ink3, fontSize: 11.5, marginTop: 2 }}>
                                {item.guidance}
                                {item.guidance && item.deliverables?.length ? " · " : ""}
                                {item.deliverables?.length ? `산출물 ${item.deliverables.join(" · ")}` : ""}
                              </span>
                            );
                          })()
                        )}
                      </td>

                      <td style={cell}>
                        <span style={{ display: "flex", gap: 0 }}>
                          <button
                            style={{ ...decisionChoice("adopted", row.state === "adopted"), borderRadius: "5px 0 0 5px" }}
                            onClick={() => decide(row, "adopted")}
                          >
                            {ADOPTION_LABEL.adopted}
                          </button>
                          <button
                            style={{ ...decisionChoice("na", row.state === "na"), borderLeft: "none", borderRight: "none", borderRadius: 0 }}
                            onClick={() =>
                              setAsking({ templateItemId: row.templateItemId, reason: row.naReason ?? "", where: "table" })
                            }
                          >
                            {ADOPTION_LABEL.na}
                          </button>
                          <button
                            style={{ ...decisionChoice("undecided", row.state === "undecided"), borderRadius: "0 5px 5px 0" }}
                            onClick={() => row.activityId && decide(row, "undecided")}
                            disabled={!row.activityId}
                            title={row.activityId ? "" : `프로젝트에 없는 항목은 이미 ${ADOPTION_LABEL.undecided}입니다`}
                          >
                            {ADOPTION_LABEL.undecided}
                          </button>
                        </span>
                      </td>

                      <td style={{ ...cell, color: T.ink3, fontSize: 11.5 }}>
                        {editing ? (
                          <span style={{ display: "flex" }}>
                            {REQUIREMENTS.map(([value, label], i) => (
                              <button
                                key={value}
                                onClick={() =>
                                  apply(() => updateTemplateItem(doc, row.templateItemId, { requirement: value }))
                                }
                                style={{
                                  ...choice(row.requirement === value),
                                  padding: "2px 6px",
                                  borderLeft: i === 0 ? undefined : "none",
                                  borderRadius:
                                    i === 0 ? "5px 0 0 5px" : i === REQUIREMENTS.length - 1 ? "0 5px 5px 0" : 0,
                                }}
                              >
                                {label}
                              </button>
                            ))}
                          </span>
                        ) : (
                          <>
                            {REQUIREMENT_LABEL[row.requirement]}
                            {templateById.get(row.templateItemId)?.condition && (
                              <span style={{ display: "block", color: T.ink3 }}>{templateById.get(row.templateItemId)!.condition}</span>
                            )}
                          </>
                        )}
                        {editing && row.requirement === "conditional" && (
                          <DraftInput
                            value={templateById.get(row.templateItemId)?.condition ?? ""}
                            allowEmpty
                            placeholder="언제 해당하나 — 예: 해외 조달 시"
                            aria-label={`${row.name} 조건`}
                            onCommit={(condition) => apply(() => updateTemplateItem(doc, row.templateItemId, { condition }))}
                            style={{ ...itemName, fontSize: 11.5, color: T.ink2, marginTop: 4 }}
                          />
                        )}
                      </td>

                      <td style={{ ...cell, color: T.ink2 }}>
                        {/* 사유는 사유 열에 적는다 — 결정 열(20%)에 끼우면 세 글자 넘게 못 본다 */}
                        {isAsking ? (
                          <span style={{ display: "flex", gap: 6, maxWidth: 520 }}>
                            <input
                              autoFocus
                              value={asking.reason}
                              placeholder="왜 해당없음인가 — 예: 이번 범위 밖, 다른 부서가 수행"
                              aria-label="해당없음 사유"
                              onChange={(e) => setAsking({ ...asking, reason: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.nativeEvent.isComposing) return;
                                if (e.key === "Enter") decide(row, "na", asking.reason);
                                if (e.key === "Escape") setAsking(null);
                              }}
                              style={{ flex: 1, minWidth: 0, border: `1px solid ${T.rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit", fontSize: 12 }}
                            />
                            <button
                              onClick={() => decide(row, "na", asking.reason)}
                              style={{ ...choice(false), borderRadius: 5 }}
                            >
                              확인
                            </button>
                            <button onClick={() => setAsking(null)} style={{ ...choice(false), borderRadius: 5 }}>
                              취소
                            </button>
                          </span>
                        ) : (
                          <>
                            {row.state === "na" && row.naReason}
                            {row.state === "undecided" && (
                              <span style={pill("undecided")}>{DECISION_NEEDED}</span>
                            )}
                          </>
                        )}
                      </td>

                      {editing && (
                        <td style={{ ...cell, whiteSpace: "nowrap", textAlign: "right" }}>
                          {doc.phases.length > 1 && (
                            <select
                              value={row.phaseId}
                              aria-label="단계 옮기기"
                              onChange={(e) =>
                                apply(() => updateTemplateItem(doc, row.templateItemId, { phaseId: e.target.value }))
                              }
                              style={phasePick}
                            >
                              {[...doc.phases]
                                .sort((a, b) => a.order - b.order)
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                            </select>
                          )}
                          <button
                            onClick={() =>
                              setConfirming(confirming === row.templateItemId ? null : row.templateItemId)
                            }
                            style={{ ...choice(false), borderRadius: 5, color: T.critical, marginLeft: 5 }}
                            aria-label={`'${row.name}' ${TERM.templateItem} 삭제`}
                          >
                            삭제
                          </button>
                        </td>
                      )}
                    </tr>

                    {removal && (
                      <tr>
                        <td colSpan={5} style={{ ...cell, background: T.criticalBg, fontSize: 12, color: T.ink2 }}>
                          <span style={{ marginRight: 10 }}>
                            <b style={{ color: T.ink }}>‘{row.name}’</b>{" — "}
                            {removal.removesActivity
                              ? `${ADOPTION_LABEL.na}으로 접어 둔 활동이라 항목과 함께 사라집니다.`
                              : removal.activityId
                                ? `활동은 프로젝트에 그대로 남고 ${TERM.templateItem}만 빠집니다.`
                                : "이 항목을 점검 기준에서 뺍니다."}
                          </span>
                          <button
                            onClick={() => {
                              if (apply(() => removeTemplateItem(doc, row.templateItemId))) setConfirming(null);
                            }}
                            style={{ ...choice(false), borderRadius: 5, color: T.critical }}
                          >
                            지웁니다
                          </button>
                          <button
                            onClick={() => setConfirming(null)}
                            style={{ ...choice(false), borderRadius: 5, marginLeft: 5 }}
                          >
                            그만둡니다
                          </button>
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}

                {editing && (
                  <tr>
                    <td colSpan={5} style={{ ...cell, padding: "6px 12px" }}>
                      {adding?.phaseId === phase.id ? (
                        <span style={{ display: "flex", gap: 6, maxWidth: 440 }}>
                          <input
                            autoFocus
                            value={adding.name}
                            placeholder="이 종류의 프로젝트에서 챙겨야 할 것"
                            onChange={(e) => setAdding({ ...adding, name: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") addItem(phase.id, adding.name);
                              if (e.key === "Escape") setAdding(null);
                            }}
                            style={{ flex: 1, minWidth: 0, border: `1px solid ${T.rule}`, borderRadius: 5, padding: "3px 7px", font: "inherit", fontSize: 12 }}
                          />
                          <button onClick={() => addItem(phase.id, adding.name)} style={{ ...choice(false), borderRadius: 5 }}>
                            추가
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setAdding({ phaseId: phase.id, name: "" })}
                          style={{ ...choice(false), borderRadius: 5 }}
                        >
                          + 항목 추가
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: 14, margin: "0 0 4px", letterSpacing: "-0.015em" }}>단계</h2>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 12px" }}>
        프로젝트의 뼈대입니다. 순서를 바꾸면 흐름 지도와 타임라인의 띠 순서가 함께 바뀝니다.
        활동이나 {TERM.templateItem}이 남아 있는 단계는 지울 수 없습니다 — 조용히 잃지 않게.
      </p>

      <div style={{ background: T.surface, border: `1px solid ${T.rule}`, borderRadius: 7, marginBottom: 18 }}>
        {[...doc.phases]
          .sort((a, b) => a.order - b.order)
          .map((phase, i, sorted) => {
            const activityCount = doc.activities.filter((a) => a.phaseId === phase.id).length;
            const itemCount = doc.template.filter((t) => t.phaseId === phase.id).length;
            return (
              <div
                key={phase.id}
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  padding: "8px 14px",
                  borderBottom: i === sorted.length - 1 ? "none" : `1px solid ${T.ruleFaint}`,
                }}
              >
                <span style={{ width: 10, height: 10, borderRadius: 2, background: phase.color, flex: "0 0 10px" }} />
                <DraftInput
                  value={phase.name}
                  aria-label="단계 이름"
                  onCommit={(name) => apply(() => updatePhase(doc, phase.id, { name }))}
                  style={{
                    border: `1px solid transparent`,
                    borderRadius: 5,
                    padding: "3px 6px",
                    font: "inherit",
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: "transparent",
                    color: T.ink,
                    width: 220,
                  }}
                  onFocus={(e) => (e.target.style.borderColor = T.rule)}
                  onBlur={(e) => (e.target.style.borderColor = "transparent")}
                />
                <span style={{ color: T.ink3, fontSize: 11.5 }}>
                  활동 {activityCount} · {TERM.templateItem} {itemCount}
                </span>
                <span style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
                  <button
                    style={{ ...choice(false), borderRadius: 5 }}
                    onClick={() => apply(() => movePhase(doc, phase.id, "up"))}
                    disabled={i === 0}
                    title="위로"
                  >
                    ↑
                  </button>
                  <button
                    style={{ ...choice(false), borderRadius: 5 }}
                    onClick={() => apply(() => movePhase(doc, phase.id, "down"))}
                    disabled={i === sorted.length - 1}
                    title="아래로"
                  >
                    ↓
                  </button>
                  <button
                    style={{ ...choice(false), borderRadius: 5, color: T.critical }}
                    onClick={() => apply(() => removePhase(doc, phase.id))}
                    title="단계 삭제"
                  >
                    삭제
                  </button>
                </span>
              </div>
            );
          })}
        <div style={{ padding: "8px 14px", borderTop: `1px solid ${T.ruleSoft}` }}>
          <button style={{ ...choice(false), borderRadius: 5 }} onClick={() => apply(() => addPhase(doc).doc)}>
            + 단계 추가
          </button>
        </div>
      </div>

      <CalendarCard doc={doc} apply={apply} choice={choice} />

      <h2 style={{ fontSize: 14, margin: "0 0 4px", letterSpacing: "-0.015em" }}>게이트</h2>
      <p style={{ color: T.ink2, fontSize: 12.5, maxWidth: 800, margin: "0 0 12px" }}>
        조건을 다 채우지 않아도 <b style={{ color: T.ink }}>막지는 않습니다</b>. 실무에서는 조건을
        다 못 채운 채 진행하는 일이 실제로 생기고, 막으면 사람이 조건을 가짜로 체크해
        기록 자체를 못 믿게 되기 때문입니다. 대신 미충족 상태는 여기와 오늘 화면에 계속 남습니다.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
        {gates.map((status) => {
          const activity = doc.activities.find((a) => a.id === status.activityId);
          const gate = doc.gates.find((g) => g.activityId === status.activityId)!;
          return (
            <section
              key={status.activityId}
              style={{
                background: T.surface,
                border: `1px solid ${status.passable ? T.rule : T.criticalLine}`,
                borderRadius: 7,
              }}
            >
              <header style={{ padding: "11px 14px 9px", borderBottom: `1px solid ${T.ruleSoft}`, display: "flex", gap: 10, alignItems: "center" }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    transform: "rotate(45deg)",
                    border: `1.6px solid ${status.passable ? T.ok : T.critical}`,
                    background: status.passable ? T.ok : "transparent",
                    flex: "0 0 12px",
                  }}
                />
                <button
                  onClick={() => onSelect(status.activityId)}
                  style={{ border: "none", background: "none", font: "inherit", fontWeight: 600, fontSize: 13, padding: 0, cursor: "pointer" }}
                >
                  {activity?.name ?? status.activityId}
                </button>
                <span style={{ marginLeft: "auto", fontSize: 11.5, color: status.passable ? T.ok : T.critical, fontWeight: 600 }}>
                  {status.met}/{status.total}
                </span>
              </header>
              <ul style={{ listStyle: "none", margin: 0, padding: "8px 14px 12px" }}>
                {gate.criteria.map((c) => (
                  <li key={c.text} style={{ padding: "3px 0" }}>
                    <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, cursor: "pointer", color: c.done ? T.ink2 : T.ink }}>
                      <input
                        type="checkbox"
                        checked={c.done}
                        onChange={(e) => apply(() => setGateCriterion(doc, status.activityId, c.text, e.target.checked))}
                        style={{ marginTop: 2 }}
                      />
                      <span>
                        {c.text}
                        {!c.required && <span style={{ color: T.ink3, fontSize: 11 }}> (선택)</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

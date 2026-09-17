/**
 * 표준 개정 배너 — 이 프로젝트가 나온 템플릿이 바뀌었으면 점검 표 위에서 말한다.
 *
 * 계산은 전부 `core/templateSync`. 여기서는 목록을 그리고 항목별·전체 반영 버튼을 부른다.
 * 추가된 항목은 미정으로 들어오고(활동 없음), 결정은 점검 표에서 한다 — 앱의 철학 그대로.
 */

import { useState } from "react";
import type { CairnDoc } from "../../core/doc";
import { setTemplateRef } from "../../core/edit";
import { REQUIREMENT_LABEL, TERM } from "../../core/labels";
import type { ProjectTemplate } from "../../core/template";
import {
  acceptAdded,
  acceptAll,
  acceptChanged,
  acceptRemoved,
  describeChange,
  diffTemplate,
  isEmptyDiff,
} from "../../core/templateSync";
import { T } from "../theme";

export interface TemplateSyncBannerProps {
  doc: CairnDoc;
  /** 보관함 + 내장. 문서의 `templateRef.id` 로 찾는다. */
  templates: readonly ProjectTemplate[];
  apply: (fn: () => CairnDoc) => boolean;
  choice: (active: boolean) => React.CSSProperties;
}

export function TemplateSyncBanner({ doc, templates, apply, choice }: TemplateSyncBannerProps) {
  const [open, setOpen] = useState(false);
  const ref = doc.project.templateRef;
  const template = ref ? templates.find((t) => t.id === ref.id) : undefined;
  if (!ref || !template) return null;

  const diff = diffTemplate(doc, template);
  const empty = isEmptyDiff(diff);
  const versionBehind = ref.version < template.version;
  if (empty && !versionBehind) return null;

  const phaseName = (id: string) =>
    doc.phases.find((p) => p.id === id)?.name ?? template.phases.find((p) => p.id === id)?.name ?? id;
  const total = diff.added.length + diff.changed.length + diff.removed.length;

  return (
    <div
      role="status"
      style={{
        margin: "0 0 12px",
        border: `1px solid ${empty ? T.rule : "#E8C9C4"}`,
        background: empty ? T.surface : "#FCF6F5",
        borderRadius: 7,
        fontSize: 12.5,
      }}
    >
      <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "9px 14px", flexWrap: "wrap" }}>
        <span>
          {empty ? (
            <>
              표준 <b style={{ color: T.ink }}>{template.name}</b> v{template.version}과 항목이 같습니다. 이 프로젝트는 v{ref.version}로 적혀 있습니다.
            </>
          ) : (
            <>
              표준 <b style={{ color: T.ink }}>{template.name}</b> v{template.version}
              {versionBehind ? `(이 프로젝트는 v${ref.version})` : ""}과 다른 {TERM.templateItem}{" "}
              <b style={{ color: T.critical }}>{total}건</b> — 추가 {diff.added.length} · 변경 {diff.changed.length} · 빠짐 {diff.removed.length}
            </>
          )}
        </span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {!empty && (
            <button onClick={() => setOpen((v) => !v)} aria-expanded={open} style={{ ...choice(open), borderRadius: 5 }}>
              {open ? "접기" : "보기"}
            </button>
          )}
          <button
            onClick={() => apply(() => (empty ? setTemplateRef(doc, { id: template.id, version: template.version }) : acceptAll(doc, template)))}
            style={{ ...choice(true), borderRadius: 5 }}
            title={empty ? "판만 맞춥니다" : "추가는 미정으로 들어오고, 변경은 값만 맞추고, 빠짐은 기준에서 뺍니다. 결정은 건드리지 않습니다"}
          >
            {empty ? `v${template.version}으로 맞추기` : "모두 반영"}
          </button>
        </span>
      </div>

      {open && !empty && (
        <ul style={{ listStyle: "none", margin: 0, padding: "0 14px 10px", borderTop: `1px solid ${T.ruleFaint}` }}>
          {diff.added.map((item) => (
            <li key={`a-${item.id}`} style={row}>
              <span style={tag("#2E7D51")}>추가</span>
              <span style={{ flex: 1 }}>
                <b style={{ color: T.ink }}>{item.name}</b> · {phaseName(item.phaseId)} · {REQUIREMENT_LABEL[item.requirement]}
                {item.condition && <span style={{ color: T.ink3 }}> — {item.condition}</span>}
                <span style={{ color: T.ink3 }}> · 미정으로 들어옵니다</span>
              </span>
              <button onClick={() => apply(() => acceptAdded(doc, template, item.id))} style={{ ...choice(false), borderRadius: 5 }}>
                넣기
              </button>
            </li>
          ))}
          {diff.changed.map((change) => (
            <li key={`c-${change.id}`} style={row}>
              <span style={tag("#B5761E")}>변경</span>
              <span style={{ flex: 1 }}>
                <b style={{ color: T.ink }}>{change.before.name}</b>
                <span style={{ color: T.ink2 }}> — {describeChange(change, phaseName)}</span>
              </span>
              <button onClick={() => apply(() => acceptChanged(doc, template, change.id))} style={{ ...choice(false), borderRadius: 5 }}>
                반영
              </button>
            </li>
          ))}
          {diff.removed.map((item) => (
            <li key={`r-${item.id}`} style={row}>
              <span style={tag(T.ink3)}>빠짐</span>
              <span style={{ flex: 1 }}>
                <b style={{ color: T.ink }}>{item.name}</b> · {phaseName(item.phaseId)}
                <span style={{ color: T.ink3 }}> · 표준에서 사라졌습니다. 빼면 활동은 프로젝트 고유로 남습니다</span>
              </span>
              <button onClick={() => apply(() => acceptRemoved(doc, item.id))} style={{ ...choice(false), borderRadius: 5 }}>
                기준에서 빼기
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const row: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "center",
  padding: "7px 0",
  borderBottom: `1px solid ${T.ruleFaint}`,
};

const tag = (color: string): React.CSSProperties => ({
  display: "inline-block",
  minWidth: 32,
  textAlign: "center",
  border: `1px solid ${color}`,
  color,
  borderRadius: 20,
  padding: "0 7px",
  fontSize: 11,
  fontWeight: 600,
});

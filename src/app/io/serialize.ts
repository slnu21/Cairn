/**
 * `.cairn` 문서의 문자열 ↔ 객체 변환. 파일을 여는 유일한 입구는 `parseDoc` 이다.
 *
 * 파생값(ES/EF/LS/LF/총여유)은 저장하지 않는다 — 문서에는 입력만 들어간다.
 */

import type { PlainDate } from "../core/date";
import { migrate, SCHEMA_VERSION, type CairnDoc } from "../core/doc";
import { templateItems, type ProjectTemplate } from "../core/template";
import { findBuiltInTemplate } from "../core/templates";

export const CAIRN_EXTENSION = "cairn";
export const TEMPLATE_EXTENSION = "cairnt";

export function serializeDoc(doc: CairnDoc): string {
  // 사람이 diff 로 읽을 수 있어야 한다. 들여쓰기 2칸 + 끝 개행.
  return `${JSON.stringify({ ...doc, schemaVersion: SCHEMA_VERSION }, null, 2)}\n`;
}

export function parseDoc(text: string): CairnDoc {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`JSON 으로 읽히지 않는다: ${(e as Error).message}`);
  }
  // v1 문서에는 템플릿이 없다. `templateRef` 가 가리키는 내장 템플릿을 찾아 붙인다 —
  // 못 찾으면 빈 목록으로 열린다(문서는 열리고 점검 화면만 비어 있다).
  return migrate(raw, {
    resolveTemplate: (ref) => {
      const template = findBuiltInTemplate(ref?.id);
      return template ? templateItems(template) : undefined;
    },
  });
}

function sanitize(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 80)
    .trim();
  return cleaned || fallback;
}

/** Windows 파일명에 못 쓰는 문자를 걷어낸다. 빈 이름이면 대체값을 준다. */
export function toFileName(projectName: string): string {
  return `${sanitize(projectName, "프로젝트")}.${CAIRN_EXTENSION}`;
}

export function toTemplateFileName(templateName: string): string {
  return `${sanitize(templateName, "템플릿")}.${TEMPLATE_EXTENSION}`;
}

/**
 * 내보내기 파일 이름. **날짜를 붙인다** — 내보낸 문서의 일정 값은 뽑은 시점의 계산 결과라
 * 언제 뽑았는지가 곧 내용의 일부다. 이름만 보고 두 장을 구별할 수 있어야 한다.
 */
export function toExportFileName(
  projectName: string,
  what: string,
  extension: string,
  date: PlainDate,
): string {
  return `${sanitize(projectName, "프로젝트")}-${what}-${date}.${extension}`;
}

export function serializeTemplate(template: ProjectTemplate): string {
  return `${JSON.stringify(template, null, 2)}\n`;
}

/**
 * 템플릿 파일을 읽는다. 문서만큼 촘촘히 검증하지는 않되,
 * **형태가 아닌 것을 조용히 받아들이지는 않는다** — 그러면 새 프로젝트가 이상하게 만들어진다.
 */
export function parseTemplate(text: string): ProjectTemplate {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`JSON 으로 읽히지 않는다: ${(e as Error).message}`);
  }
  const t = raw as ProjectTemplate;
  const problems: string[] = [];

  if (typeof t?.id !== "string" || !t.id) problems.push("id 가 없다");
  if (typeof t?.name !== "string" || !t.name) problems.push("name 이 없다");
  if (!Number.isInteger(t?.version)) problems.push("version 이 정수가 아니다");
  if (!Array.isArray(t?.phases) || t.phases.length === 0) problems.push("phases 가 비어 있다");
  if (!Array.isArray(t?.items)) problems.push("items 가 배열이 아니다");
  if (!Array.isArray(t?.links)) problems.push("links 가 배열이 아니다");

  if (problems.length === 0) {
    const phaseIds = new Set(t.phases.map((p) => p.id));
    for (const item of t.items) {
      if (typeof item?.id !== "string" || !item.id) problems.push("항목에 id 가 없다");
      else if (!phaseIds.has(item.phaseId)) problems.push(`항목 '${item.id}' 의 단계가 없다`);
      else if (!Number.isInteger(item.duration) || item.duration <= 0) {
        problems.push(`항목 '${item.id}' 의 duration 이 잘못됐다`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(`템플릿 파일을 읽을 수 없다:\n- ${problems.join("\n- ")}`);
  }
  return t;
}

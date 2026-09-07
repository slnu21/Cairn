/**
 * `.cairn` 문서의 문자열 ↔ 객체 변환. 파일을 여는 유일한 입구는 `parseDoc` 이다.
 *
 * 파생값(ES/EF/LS/LF/총여유)은 저장하지 않는다 — 문서에는 입력만 들어간다.
 */

import { migrate, SCHEMA_VERSION, type CairnDoc } from "../core/doc";

export const CAIRN_EXTENSION = "cairn";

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
  return migrate(raw);
}

/** Windows 파일명에 못 쓰는 문자를 걷어낸다. 빈 이름이면 대체값을 준다. */
export function toFileName(projectName: string): string {
  const cleaned = projectName
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 80)
    .trim();
  return `${cleaned || "프로젝트"}.${CAIRN_EXTENSION}`;
}

/**
 * 템플릿 보관함 — 사용자가 저장한 템플릿을 앱이 기억한다.
 *
 * v0.11 까지 가져온 템플릿은 `App` 의 상태에만 있어서 **앱을 껐다 켜면 사라졌다.** 같은 템플릿으로
 * 여러 프로젝트를 만들려면 매번 `.cairnt` 파일을 다시 찾아야 했다 — 프레임워크로 쓰는 데 가장 큰 구멍.
 *
 * 보관함은 **템플릿 내용 자체**를 담는다(경로가 아니라). 경로만 기억하면 파일을 옮기는 순간 목록이
 * 깨지고, 브라우저에는 경로가 없다. 내보내기·가져오기(`.cairnt`)는 나눠 쓰기 위한 별도 길이다.
 *
 * 목록 관리는 전부 순수 함수. 저장은 `FileAdapter.readAppData/writeAppData`.
 */

import type { ProjectTemplate } from "../core/template";
import { parseTemplate } from "./serialize";

export const LIBRARY_LIMIT = 50;

/**
 * 같은 id 는 덮어쓴다(새 판). 맨 앞에 둔다 — 방금 저장한 것이 새 프로젝트 대화상자의 첫 자리에 온다.
 * 원본 배열은 건드리지 않는다.
 */
export function upsertTemplate(
  list: readonly ProjectTemplate[],
  template: ProjectTemplate,
  limit: number = LIBRARY_LIMIT,
): ProjectTemplate[] {
  return [template, ...list.filter((t) => t.id !== template.id)].slice(0, limit);
}

export function removeTemplate(list: readonly ProjectTemplate[], id: string): ProjectTemplate[] {
  return list.filter((t) => t.id !== id);
}

/**
 * 저장된 보관함을 읽는다. **깨진 항목은 버리고 나머지는 살린다**(fail-soft) — 템플릿 하나가 깨졌다고
 * 보관함 전체가 사라지면 안 된다. 각 항목은 `.cairnt` 와 같은 검증(`parseTemplate`)을 지난다.
 */
export function parseLibrary(json: string | null): ProjectTemplate[] {
  if (!json) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  const items = Array.isArray(raw) ? raw : Array.isArray((raw as { templates?: unknown })?.templates) ? (raw as { templates: unknown[] }).templates : [];
  const out: ProjectTemplate[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    try {
      const t = parseTemplate(JSON.stringify(item));
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
    } catch {
      /* 깨진 항목 하나는 버린다 */
    }
  }
  return out.slice(0, LIBRARY_LIMIT);
}

export function serializeLibrary(list: readonly ProjectTemplate[]): string {
  return JSON.stringify({ templates: list }, null, 2);
}

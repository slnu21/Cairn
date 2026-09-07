/**
 * 최근 연 항목. 목록 관리는 전부 순수 함수로 여기 두고 어댑터는 저장만 한다 —
 * 그래야 Tauri 든 브라우저든 같은 규칙으로 움직이고 테스트가 한 벌로 끝난다.
 */

export interface RecentEntry {
  path: string;
  name: string;
  /** YYYY-MM-DD */
  openedAt: string;
}

export const RECENT_LIMIT = 10;

/** Windows 경로는 대소문자를 구분하지 않는다. 같은 파일이 두 줄로 남지 않게 한다. */
function samePath(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** 맨 앞에 넣고 중복은 걷어내고 개수를 자른다. 원본 배열은 건드리지 않는다. */
export function pushRecent(
  list: readonly RecentEntry[],
  entry: RecentEntry,
  limit: number = RECENT_LIMIT,
): RecentEntry[] {
  return [entry, ...list.filter((e) => !samePath(e.path, entry.path))].slice(0, limit);
}

export function removeRecent(list: readonly RecentEntry[], path: string): RecentEntry[] {
  return list.filter((e) => !samePath(e.path, path));
}

/**
 * 저장된 목록을 읽는다. **깨져 있어도 던지지 않는다** — 최근 목록 때문에 앱이
 * 안 열리면 안 된다. 읽을 수 있는 항목만 남기고 나머지는 버린다(fail-soft).
 */
export function parseRecent(json: string): RecentEntry[] {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const out: RecentEntry[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as RecentEntry).path === "string" &&
      (item as RecentEntry).path.length > 0
    ) {
      const e = item as RecentEntry;
      out.push({
        path: e.path,
        name: typeof e.name === "string" && e.name ? e.name : e.path,
        openedAt: typeof e.openedAt === "string" ? e.openedAt : "",
      });
    }
  }
  return out.slice(0, RECENT_LIMIT);
}

export function serializeRecent(list: readonly RecentEntry[]): string {
  return JSON.stringify(list, null, 2);
}

/**
 * 현황판이 읽는 곳 — 폴더 하나이거나 파일 목록이다. 앱 데이터에 남겨 두어 다음에 열 때 다시 고르지
 * 않는다. 최근 목록과 같은 방식: 규칙은 순수 함수로 여기, 어댑터는 문자열을 저장만 한다.
 *
 * 데스크톱에서만 의미가 있다 — 브라우저의 핸들 키는 새로고침하면 죽는다. 그래도 저장은 한다(같은 코드가
 * 돌아야 한다). 죽은 키를 읽으면 어댑터가 "다시 선택할 것"이라고 말하고 현황판은 그것을 한 줄로 보인다.
 */

export type DashboardSources =
  | { kind: "folder"; path: string }
  | { kind: "files"; paths: string[] };

/** 파일 목록 상한. 현황판은 8~20개를 위한 것이지 파일 서버 색인이 아니다. */
export const DASHBOARD_FILES_LIMIT = 50;

/**
 * 저장된 값을 읽는다. **깨져 있어도 던지지 않는다** — 현황판이 어디를 읽는지 기억하지 못하는 것은
 * 불편일 뿐이고, 그것 때문에 앱이 안 열리면 안 된다. 형태가 아니면 `null`.
 */
export function parseDashboardSources(json: string | null): DashboardSources | null {
  if (!json) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { kind?: unknown; path?: unknown; paths?: unknown };
  if (r.kind === "folder" && typeof r.path === "string" && r.path.length > 0) {
    return { kind: "folder", path: r.path };
  }
  if (r.kind === "files" && Array.isArray(r.paths)) {
    const paths = r.paths.filter((p): p is string => typeof p === "string" && p.length > 0);
    return paths.length > 0 ? { kind: "files", paths: paths.slice(0, DASHBOARD_FILES_LIMIT) } : null;
  }
  return null;
}

export function serializeDashboardSources(sources: DashboardSources): string {
  return JSON.stringify(sources, null, 2);
}

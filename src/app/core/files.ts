/**
 * 파일 경로 문자열을 다루는 순수 함수. **파일을 읽지 않는다** — `core` 는 아무것도
 * import 하지 않으므로 여기서 하는 일은 문자열 계산뿐이고, 실제 접근은 `io` 의 몫이다.
 *
 * Windows 경로(`C:\a\b`)와 POSIX 경로(`/a/b`)를 함께 받는다. 데스크톱에서는 전자만
 * 나오지만 브라우저 모드에서 손으로 적을 수 있고, 테스트도 두 모양을 다 통과해야 한다.
 */

const SEPARATORS = /[\\/]/;

/** 경로에서 파일명만. 뒤에 붙은 구분자는 무시한다(`C:\a\b\` → `b`). */
export function fileName(path: string): string {
  const parts = path.split(SEPARATORS).filter((s) => s.length > 0);
  return parts.length > 0 ? parts[parts.length - 1] : path.trim();
}

/**
 * 절대 경로인가. `C:\...` · `\\서버\공유` · `/...` 셋만 절대로 본다.
 *
 * 상대 경로를 막는 이유: `.cairn` 파일을 옮기거나 남에게 보내는 순간 가리키는 곳이
 * 조용히 달라진다. 깨진 링크를 보여 주는 편이 엉뚱한 파일을 여는 것보다 낫다.
 */
export function isAbsolutePath(path: string): boolean {
  const p = path.trim();
  if (p.length === 0) return false;
  if (/^[A-Za-z]:[\\/]/.test(p)) return true;
  if (p.startsWith("\\\\")) return true;
  return p.startsWith("/");
}

/** 화면에 쓸 이름. 라벨을 적어 뒀으면 그것, 아니면 파일명. */
export function displayName(ref: { path: string; label?: string }): string {
  const label = ref.label?.trim();
  return label || fileName(ref.path);
}

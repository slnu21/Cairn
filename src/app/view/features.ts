/**
 * 기능 플래그. **빌드 시점에 정해지고 화면에서만 읽는다** — `core` 는 플래그를 모른다.
 *
 * 숨긴 기능의 코드와 테스트는 그대로 둔다. 지우면 다시 꺼낼 때 처음부터고, 두면 e2e 가
 * 계속 지켜 준다(`playwright.config.ts` 가 플래그를 켜고 dev 서버를 띄운다).
 */

/** 값이 정확히 `"1"` 일 때만 켠다 — `"true"`·`"yes"` 를 받기 시작하면 설정마다 갈라진다. */
export function isExportEnabled(env: { VITE_CAIRN_EXPORT?: string }): boolean {
  return env.VITE_CAIRN_EXPORT === "1";
}

export const FEATURES = {
  /**
   * 내보내기(요약 HTML · 흐름 지도 PNG · 인쇄). **2026-09-17 숨김.**
   *
   * 화면용 지도(1760px+)를 종이·그림에 그대로 넣는 구조라 인쇄에서는 글자가 4~6px 로
   * 줄고 PNG 에는 단계 이름(SVG 밖 HTML 거터)이 빠진다. 제대로 하려면 인쇄용 간트를
   * 따로 그려야 한다 — 그때까지 릴리스에서 뺀다. 근거: `docs/design/review-2026-09-17-terms-forms.md` §1.
   */
  export: isExportEnabled(import.meta.env),
} as const;

/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * `"1"` 이면 내보내기(요약 HTML·흐름 지도 PNG·인쇄)를 툴바에 보인다. 릴리스 빌드에는
   * 주지 않는다 — `view/features.ts` 참조. e2e 는 `playwright.config.ts` 가 켜고 돈다.
   */
  readonly VITE_CAIRN_EXPORT?: string;
}

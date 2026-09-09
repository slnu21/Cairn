/**
 * e2e 설정. 두 갈래다.
 *
 * - `browser` — `npm run dev` 를 띄우고 크로미움으로 전 화면을 돈다. 대부분이 여기 있다.
 * - `desktop` — 이미 빌드된 `Cairn.exe` 를 **원격 디버깅 포트를 열어** 실행하고 CDP 로 붙는다.
 *   브라우저가 탈 수 없는 경로(Tauri 커맨드)만 여기서 본다. exe 가 없으면 통째로 건너뛴다.
 *
 * 데스크톱 쪽을 만든 이유는 v0.7·v0.8 두 번 연속 "확인 못 함"으로 나간 자리에서 실제로
 * 버그가 났기 때문이다(`docs/개발로그/2026-09-09-02-file-error-visible.md`).
 */

import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // 화면을 실제로 그리고 확인하는 테스트라 순차로 돈다. 30개 규모에서 병렬 이득이 없다.
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  projects: [
    {
      name: "browser",
      testMatch: /browser\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:1420" },
    },
    {
      name: "desktop",
      testMatch: /desktop\.spec\.ts/,
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1420",
    // 개발 중에 이미 띄워 놓은 서버가 있으면 그걸 쓴다.
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

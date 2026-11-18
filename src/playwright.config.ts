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

// 포트를 env 로 뺀 이유: 워크트리에서 e2e 를 돌릴 때 **다른 트리가 띄워 둔 1420 서버를
// 그대로 재사용해 옛 코드를 시험하고 통과**한다. 통과한 초록불이 거짓이 되는 것이라
// 실패보다 나쁘다. 자기 트리의 서버로 돌리려면 `CAIRN_E2E_PORT=1430 npm run e2e`.
const PORT = Number(process.env.CAIRN_E2E_PORT ?? 1420);
const BASE_URL = `http://localhost:${PORT}`;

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
      // 크로미움을 받지 않은 머신(이 개발 PC)은 설치된 Edge 로: `CAIRN_E2E_CHANNEL=msedge`
      use: { ...devices["Desktop Chrome"], baseURL: BASE_URL, ...(process.env.CAIRN_E2E_CHANNEL ? { channel: process.env.CAIRN_E2E_CHANNEL } : {}) },
    },
    {
      name: "desktop",
      testMatch: /desktop\.spec\.ts/,
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    // 숨긴 기능도 e2e 는 계속 지킨다 — 릴리스에서 뺐다고 테스트까지 빼면 다시 꺼낼 때
    // 아무것도 보장되지 않는다(`view/features.ts`).
    env: { ...process.env, VITE_CAIRN_EXPORT: "1" },
    // 개발 중에 이미 띄워 놓은 서버가 있으면 그걸 쓴다. **플래그 없이 띄운 서버면 내보내기
    // 테스트가 "버튼 없음"으로 실패한다** — 그 서버를 내리거나 `VITE_CAIRN_EXPORT=1` 로 띄울 것.
    reuseExistingServer: true,
    timeout: 60_000,
  },
});

/**
 * 웹판 e2e — `npm run build:web` 결과(web-dist)를 Pages 처럼(_headers 의 CSP 까지) 내는 서버 위에서 돈다.
 * dev 서버가 아니라 **실제로 올라갈 파일**을 시험한다 — CSP 위반은 여기서만 보인다.
 *
 * 브라우저: 기본은 Playwright 크로미움. 이 머신처럼 크로미움을 받지 않았으면 `CAIRN_E2E_CHANNEL=msedge`.
 */

import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.CAIRN_WEB_PORT ?? 1492);
const channel = process.env.CAIRN_E2E_CHANNEL;

export default defineConfig({
  testDir: "./e2e",
  testMatch: /web\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${PORT}`, ...(channel ? { channel } : {}) },
  webServer: {
    command: "node scripts/serve-web.mjs",
    url: `http://localhost:${PORT}/`,
    env: { ...process.env, CAIRN_WEB_PORT: String(PORT) },
    reuseExistingServer: false,
    timeout: 30_000,
  },
});

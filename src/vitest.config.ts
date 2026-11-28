import { defineConfig } from "vitest/config";

// vitest는 app/core의 순수 로직과 cli/run(메모리 IO)을 돌린다 — 날짜 계산, 근무일 캘린더, CPM 스케줄러,
// 커버리지 집계, CLI 명령. 전부 DOM도 Tauri도 모르는 함수라 node 환경이면 충분하다(jsdom 없음).
// Tauri 개발 서버용으로 조정된 vite.config.ts와 분리해 둔다 — 테스트 설정이 앱 빌드
// 설정으로 흘러들지 않게 하기 위해서다.
export default defineConfig({
  test: {
    environment: "node",
    include: ["app/**/*.test.ts", "cli/**/*.test.ts", "scripts/**/*.test.mjs"],
  },
});

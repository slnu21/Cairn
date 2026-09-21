import { defineConfig } from "vite";

// `cairn` CLI 를 단일 .mjs 로 묶는다. core 는 의존성이 0 이라 번들이 곧 배포물이다 — Node 18+ 만 있으면 돈다.
// 앱 빌드(`vite build` → dist/)와 출력 폴더를 나눠 서로 지우지 않게 한다.
export default defineConfig({
  build: {
    lib: { entry: "cli/main.ts", formats: ["es"], fileName: () => "cairn.mjs" },
    outDir: "dist-cli",
    emptyOutDir: true,
    target: "node18",
    minify: false,
    sourcemap: false,
    rollupOptions: {
      external: [/^node:/],
      output: { banner: "#!/usr/bin/env node" },
    },
  },
});

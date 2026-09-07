import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// Tauri 셸은 v0.3에서 붙는다. 그때까지 이 설정으로 브라우저 단독 실행이 가능하고,
// 셸이 붙은 뒤에도 `npm run dev`(브라우저)와 `npm run tauri dev`(데스크톱)가 같은 앱을 띄운다.
export default defineConfig(async () => ({
  plugins: [react()],

  // 1. Rust 오류가 화면 지우기에 묻히지 않게 한다
  clearScreen: false,
  // 2. Tauri는 고정 포트를 기대한다. 포트를 못 잡으면 실패시킨다
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. src-tauri는 Vite가 감시하지 않는다
      ignored: ["**/src-tauri/**"],
    },
  },
}));

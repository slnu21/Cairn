import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import * as site from "./app/web/site";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// Tauri 셸은 v0.3에서 붙는다. 그때까지 이 설정으로 브라우저 단독 실행이 가능하고,
// 셸이 붙은 뒤에도 `npm run dev`(브라우저)와 `npm run tauri dev`(데스크톱)가 같은 앱을 띄운다.
/** 웹판 정적 사이트 파일(cairn.ondolworks.com) — `--mode web` 빌드에만 붙는다. 문자열은 app/web/site.ts(단위 테스트). */
function webSite(): Plugin {
  return {
    name: "cairn-web-site",
    generateBundle: {
      order: "post",
      handler(_opts, bundle) {
        const idx = bundle["index.html"];
        if (!idx || idx.type !== "asset") throw new Error("web-site: index.html 이 번들에 없다");
        idx.source = site.renderAppPage(String(idx.source));
        const out: Record<string, string | Uint8Array> = {
          "404.html": site.render404(),
          _headers: site.headersFile(),
          "robots.txt": site.robotsTxt(),
          "sitemap.xml": site.sitemapXml(),
          "site.css": site.siteCss(),
          "favicon-32.png": readFileSync(new URL("./src-tauri/icons/32x32.png", import.meta.url)),
          "icon-128.png": readFileSync(new URL("./src-tauri/icons/128x128.png", import.meta.url)),
          [site.OG_IMAGE.path.slice(1)]: readFileSync(new URL("./app/web/og.png", import.meta.url)),
        };
        for (const id of site.TEMPLATE_IDS) out[site.fileOf(site.templatePath(id))] = site.renderTemplatePage(id);
        for (const [fileName, source] of Object.entries(out)) this.emitFile({ type: "asset", fileName, source });
      },
    },
  };
}

// 웹판: `npm run build:web` → web-dist/ (Cloudflare Pages 루트 "/"). 미리보기·e2e 는 scripts/serve-web.mjs(1492, _headers 적용).
export default defineConfig(async ({ mode }) => ({
  plugins: mode === "web" ? [react(), webSite()] : [react()],
  // 한 덩어리(500KB 근처, gzip 150KB)는 의도다 — 데스크톱은 로컬 디스크에서 읽고 웹판도 한 번 받으면 끝이라
  // 나눠 받을 이득이 없다. Vite 의 500KB 경고는 원격 첫 화면용 어림이라 650 으로 둔다(2026-11-28, 500.13KB 에서 걸림).
  // 이 선을 또 넘으면 그때는 현황판·내보내기를 lazy import 로 떼어 낸다.
  build: {
    chunkSizeWarningLimit: 650,
    ...(mode === "web" ? { outDir: "web-dist", emptyOutDir: true } : {}),
  },
  ...(mode === "web" ? { base: "/" } : {}),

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

// 웹판 미리보기 서버 — web-dist 를 Cloudflare Pages 처럼 낸다: _headers(CSP 포함)를 적용하고, /templates/poc/ → templates/poc/index.html,
// 없는 파일은 404.html. 미리보기(`npm run preview:web`)와 웹판 e2e(playwright.web.config.ts)가 같이 쓴다.
// 포트 1492 (CAIRN_WEB_PORT 로 바꿈). 사용자 미리보기 서버(4173·4180·4190)와 겹치지 않는다.

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../web-dist");
const PORT = Number(process.env.CAIRN_WEB_PORT ?? 1492);

if (!fs.existsSync(path.join(DIST, "_headers"))) {
  console.error("web-dist 가 없다 — 먼저 `npm run build:web`");
  process.exit(1);
}

function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!line.startsWith(" ")) rules.push((cur = { pat: line.trim(), h: {} }));
    else if (cur) {
      const i = line.indexOf(":");
      cur.h[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return (p) => {
    const out = {};
    for (const r of rules) {
      const on = r.pat.endsWith("*") ? p.startsWith(r.pat.slice(0, -1)) : p === r.pat;
      if (on) for (const [k, v] of Object.entries(r.h)) out[k] = out[k] ? `${out[k]}, ${v}` : v;
    }
    return out;
  };
}

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml", ".txt": "text/plain" };
const headersFor = parseHeaders(fs.readFileSync(path.join(DIST, "_headers"), "utf8"));

http
  .createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(DIST, p.endsWith("/") ? `${p}index.html` : p);
    let status = 200;
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, "404.html");
      status = 404;
    }
    res.writeHead(status, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", ...headersFor(p) });
    res.end(fs.readFileSync(file));
  })
  .listen(PORT, "127.0.0.1", () => console.log(`Cairn 웹판 미리보기 http://localhost:${PORT}/`));

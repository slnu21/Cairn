// 웹판(cairn.ondolworks.com) 정적 사이트 파일 — 웹 빌드(`npm run build:web`)만 쓴다. 순수 문자열이라 vitest 로 잰다.
// 페이지: / (앱 + 스크롤 아래 소개) · /templates/<id>/ (템플릿마다 절차·체크리스트 글, 스크립트 없음)
// 그리고 404 · _headers(CSP·캐시) · robots · sitemap · site.css
// 한국어만 — 앱에 i18n 이 없고 내장 템플릿이 한국 실무·한국 공휴일 기준이다.

import { diffDays } from "../core/date";
import { REQUIREMENT_LABEL } from "../core/labels";
import { schedule } from "../core/schedule";
import { instantiateProject, type ProjectTemplate } from "../core/template";
import { BUILT_IN_TEMPLATES } from "../core/templates";
import { CONTACT_EMAIL, mailto } from "./contact";
import { APP_COPY, TEMPLATE_COPY } from "./siteCopy";

export const SITE_URL = "https://cairn.ondolworks.com";
export const HUB_URL = "https://ondolworks.com";
export const THEME_COLOR = "#EDF0F3";
/** 브랜드 색 — 단계 색 첫째(검증된 값). */
export const BRAND = "#2B5FA8";

/** Cloudflare Web Analytics(쿠키 없는 방문 통계) — Pages 가 비콘을 끼워 넣는다. 허브 처리방침 "방문 통계"(2026-11-17) */
export const CF_ANALYTICS = { script: "https://static.cloudflareinsights.com", connect: "https://cloudflareinsights.com" } as const;

/**
 * 앱이 쓰는 것만 연다. 스크립트는 자기 출처 + 분석 비콘, 스타일은 인라인 스타일 속성·index.html 의 리셋 때문에
 * 'unsafe-inline', 그림 내보내기(일정표·흐름도 PNG — SVG 를 blob: 으로 불러 캔버스에 그린다)는 blob:.
 * 파일은 File System Access 라 네트워크를 쓰지 않는다. 엑셀 WBS 도 브라우저 안에서 만든다.
 */
export const CSP = [
  "default-src 'self'",
  `script-src 'self' ${CF_ANALYTICS.script}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${CF_ANALYTICS.connect}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

// ── 경로 ──
export const TEMPLATE_IDS = BUILT_IN_TEMPLATES.map((t) => t.id);
export const templatePath = (id: string) => `/templates/${id}/`;
/** 빌드 산출 파일 이름 */
export const fileOf = (path: string) => `${path.replace(/^\//, "")}index.html`;
export const allPaths = () => ["/", ...TEMPLATE_IDS.map(templatePath)];

/** Cloudflare Pages `_headers`. 같은 경로에 Cache-Control 이 두 규칙에서 겹치면 값이 이어 붙으므로 경로마다 한 번씩만. */
export function headersFile(): string {
  const noCache = ["/", "/index.html", "/templates/*", "/site.css"];
  return [
    "/*",
    `  Content-Security-Policy: ${CSP}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()",
    "",
    ...noCache.flatMap((p) => [p, "  Cache-Control: no-cache", ""]),
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
  ].join("\n");
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

export function sitemapXml(): string {
  const urls = allPaths().map((p) => `  <url>\n    <loc>${SITE_URL}${p}</loc>\n  </url>`);
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, "</urlset>", ""].join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** 글 안의 **굵게** 와 `코드` 만 */
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

/** 공유 그림(1200×630) — 실제 화면 캡처 + 제목. app/web/og.png 를 빌드가 그대로 낸다 */
export const OG_IMAGE = { path: "/og.png", width: 1200, height: 630, alt: "Cairn — 프로젝트 일정표·WBS를 템플릿으로" } as const;

/** JSON-LD 를 <script> 안에 안전하게 — `</script>` 로 끊기지 않게 `<` 를 이스케이프한다. 실행되는 스크립트가 아니라 CSP 와 무관 */
export function ldScript(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

/** 홈 — 무료 웹 앱 */
export function appLd(): object {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Cairn",
    alternateName: APP_COPY.title,
    description: APP_COPY.desc,
    url: `${SITE_URL}/`,
    image: `${SITE_URL}${OG_IMAGE.path}`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web browser",
    inLanguage: "ko",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "KRW" },
    publisher: { "@type": "Organization", name: "Ondol Works", url: HUB_URL },
  };
}

/** 템플릿 페이지 — 단계가 곧 절차. 단계마다 표준 항목 이름을 글로 */
export function templateLd(t: ProjectTemplate, title: string, desc: string): object {
  const steps = [...t.phases]
    .sort((a, b) => a.order - b.order)
    .map((p, n) => ({
      "@type": "HowToStep",
      position: n + 1,
      name: p.name,
      text: t.items.filter((i) => i.phaseId === p.id).map((i) => i.name).join(", ") || p.name,
    }));
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: title,
    description: desc,
    url: `${SITE_URL}${templatePath(t.id)}`,
    image: `${SITE_URL}${OG_IMAGE.path}`,
    inLanguage: "ko",
    step: steps,
  };
}

function headMeta(o: { title: string; desc: string; path: string; ld: object }): string {
  return [
    `<title>${esc(o.title)}</title>`,
    `<meta name="description" content="${esc(o.desc)}" />`,
    `<link rel="canonical" href="${SITE_URL}${o.path}" />`,
    `<meta name="theme-color" content="${THEME_COLOR}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Ondol Works" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:title" content="${esc(o.title)}" />`,
    `<meta property="og:description" content="${esc(o.desc)}" />`,
    `<meta property="og:url" content="${SITE_URL}${o.path}" />`,
    `<meta property="og:image" content="${SITE_URL}${OG_IMAGE.path}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${esc(OG_IMAGE.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ldScript(o.ld),
    `<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />`,
    `<link rel="apple-touch-icon" href="/icon-128.png" />`,
    `<link rel="stylesheet" href="/site.css" />`,
  ].join("\n    ");
}

/** 광고 자리 — 지금은 자체 광고(Ondol Works 다른 도구). 애드센스 승인 뒤 이 칸만 바꾼다 */
function houseCard(): string {
  const c = APP_COPY;
  return `<aside class="ad-slot" aria-label="${esc(c.houseLabel)}"><span class="ad-label">${esc(c.houseLabel)}</span><a class="house" href="https://archy.ondolworks.com/ko/"><b>${esc(c.houseTitle)}</b><span>${esc(c.houseDesc)}</span><em>archy.ondolworks.com →</em></a></aside>`;
}

/** 템플릿 하나의 규모 — 단계·항목·게이트 수, 기본 소요로 잡은 전체 기간(주). */
export function templateStats(t: ProjectTemplate) {
  const doc = instantiateProject(t, { name: t.name, start: "2027-01-04" });
  const r = schedule(doc);
  return {
    phases: t.phases.length,
    items: t.items.length,
    gates: t.items.filter((i) => i.gate?.length).length,
    weeks: Math.round((diffDays(r.projectStart, r.projectFinish) + 1) / 7),
  };
}

function templateCards(except?: string): string {
  const items = BUILT_IN_TEMPLATES.filter((t) => t.id !== except).map((t) => {
    const s = templateStats(t);
    return `<li><a href="${templatePath(t.id)}"><b>${esc(TEMPLATE_COPY[t.id]?.h1 ?? t.name)}</b><span>${esc(t.description)}</span><small>${s.phases}단계 · 표준 항목 ${s.items}개 · 게이트 ${s.gates}개 · 기본 약 ${s.weeks}주</small></a></li>`;
  });
  return `<ul class="tpl-cards">${items.join("")}</ul>`;
}

/** 바닥글 — 허브 · 문의(앱 전용 메일, [Cairn] 말머리) · 형제 앱. 메일 앱이 없는 사람도 옮겨 적게 주소를 글자로 보인다 */
function footer(): string {
  const contact = `<a class="contact" href="${esc(mailto(APP_COPY.contactSubject))}">${esc(APP_COPY.contact)} ${esc(CONTACT_EMAIL)}</a>`;
  return `<footer class="site-foot"><p><a href="${HUB_URL}/ko/">${esc(APP_COPY.footer)}</a> · ${contact}</p><p><a href="https://archy.ondolworks.com/ko/">Archyscape</a> · <a href="https://timer.ondolworks.com/ko/">Pulsar Timer</a> · <a href="https://md.ondolworks.com/ko/">README.md</a></p></footer>`;
}

/** 앱 페이지(/) — Vite 가 만든 index.html 을 틀로. 앱은 첫 화면, 소개는 스크롤 아래 본문(검색에 보이는 글). */
export function renderAppPage(tpl: string): string {
  const c = APP_COPY;
  const sections = c.sections
    .map((s, i) => {
      const body = (s.p ?? []).map((p) => `<p>${inline(p)}</p>`).join("") + (s.li ? `<ol>${s.li.map((x) => `<li>${inline(x)}</li>`).join("")}</ol>` : "");
      return `<section><h2>${esc(s.h)}</h2>${body}</section>${i === 1 ? houseCard() : ""}`;
    })
    .join("");
  const about = `<div class="site-wrap"><main id="about" class="site-body"><h1>${esc(c.h1)} <span class="beta">${esc(c.beta)}</span></h1><p class="lead">${inline(c.lead)}</p>${sections}<section><h2>${esc(c.templatesH)}</h2>${templateCards()}</section></main>${footer()}</div>`;
  const narrow = `<div class="narrow-note" role="note">${esc(c.narrow)} <a href="#about">${esc(c.narrowLink)}</a></div>`;
  const out = tpl
    .replace(/<html lang="[^"]*">/, `<html lang="ko" class="web">`)
    .replace(/<title>[^<]*<\/title>/, headMeta({ title: c.title, desc: c.desc, path: "/", ld: appLd() }))
    .replace('<div id="root"></div>', `${narrow}\n    <div id="root"></div>\n    ${about}`);
  if (!out.includes('class="web"') || !out.includes('id="about"') || !out.includes("canonical")) throw new Error("site: index.html 틀이 바뀌었다(<html lang>·<title>·#root 를 찾지 못함)");
  return out;
}

/** 템플릿 페이지 — 스크립트 없는 정적 글. 단계마다 표준 항목과 조건·요령·산출물, 게이트 조건. */
export function renderTemplatePage(id: string): string {
  const t = BUILT_IN_TEMPLATES.find((x) => x.id === id);
  const c = TEMPLATE_COPY[id];
  if (!t || !c) throw new Error(`site: 템플릿 ${id} 의 글이 없다`);
  const s = templateStats(t);
  const open = `<p class="cta"><a class="btn-open" href="/?template=${encodeURIComponent(id)}">이 템플릿으로 시작 →</a></p>`;
  const phases = [...t.phases]
    .sort((a, b) => a.order - b.order)
    .map((p, n) => {
      const items = t.items
        .filter((i) => i.phaseId === p.id)
        .map((i) => {
          const req = `<span class="req req-${i.requirement}">${esc(REQUIREMENT_LABEL[i.requirement])}</span>`;
          const cond = i.condition ? `<p class="cond">해당: ${esc(i.condition)}</p>` : "";
          const guide = i.guidance ? `<p>${esc(i.guidance)}</p>` : "";
          const made = i.deliverables?.length ? `<p class="made">산출물: ${i.deliverables.map(esc).join(" · ")}</p>` : "";
          const gate = i.gate?.length ? `<p class="gate">통과 조건: ${i.gate.map(esc).join(" · ")}</p>` : "";
          return `<li><h4>${esc(i.name)} ${req}${i.gate?.length ? ' <span class="req req-gate">게이트</span>' : ""}</h4>${cond}${guide}${made}${gate}</li>`;
        })
        .join("");
      return `<section class="phase" style="--phase:${p.color}"><h3>${n + 1}. ${esc(p.name)}</h3><ul class="items">${items}</ul></section>`;
    })
    .join("\n      ");
  const title = `${c.h1} — Cairn`;
  const desc = `${t.description} ${s.phases}단계·표준 항목 ${s.items}개의 절차와 항목별 요령·산출물.`;
  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${headMeta({ title, desc, path: templatePath(id), ld: templateLd(t, title, desc) })}
  </head>
  <body class="site">
    <header class="site-top"><a href="/" class="brand">← Cairn <span class="beta">${esc(APP_COPY.beta)}</span></a></header>
    <main class="site-body">
      <h1>${esc(c.h1)}</h1>
      <p class="lead">${esc(t.description)}</p>
      <p class="stats">${s.phases}단계 · 표준 항목 ${s.items}개 · 게이트 ${s.gates}개 · 기본 소요로 약 ${s.weeks}주</p>
      ${open}
      <p>${inline(c.fits)}</p>
      <p>${inline(c.watch)}</p>
      <p>Cairn 에서 이 템플릿으로 프로젝트를 만들면 아래 항목이 시작일 기준으로 일정에 깔리고, <b>필수</b> 항목은 적용으로, <b>권장·조건부</b> 항목은 미정으로 시작합니다. 미정을 하나씩 적용 또는 해당없음(사유)으로 정하면 빠진 것이 남지 않습니다.</p>
      ${houseCard()}
      <section><h2>단계별 표준 항목</h2>
      ${phases}
      </section>
      ${open}
      <section><h2>다른 템플릿</h2>${templateCards(id)}</section>
    </main>
    ${footer()}
  </body>
</html>
`;
}

export function render404(): string {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="noindex" />
<title>404 — Cairn</title>
<link rel="stylesheet" href="/site.css" />
</head>
<body class="site"><main class="site-body pick"><h1>404</h1><p>없는 페이지예요.</p><p><a href="/">Cairn 으로 가기</a></p></main></body>
</html>
`;
}

/** 웹판 전용 CSS — 앱 페이지의 스크롤·폰 안내·소개 본문, 템플릿 페이지. 데스크톱 앱은 이 파일을 읽지 않는다. */
export function siteCss(): string {
  return `/* Cairn 웹판 — app/web/site.ts 가 만든다 */
:root{--s-bg:${THEME_COLOR};--s-text:#111A23;--s-muted:#55606B;--s-line:#D5DBE1;--s-card:#FFFFFF;--s-brand:${BRAND}}
html.web body{overflow:auto}
html.web #root{height:100vh;min-height:600px}
.narrow-note{display:none}
@media (max-width:900px){html.web .narrow-note{display:block;padding:10px 14px;background:#fff4d6;color:#5b4300;font:14px/1.5 system-ui,sans-serif}html.web .narrow-note a{color:inherit;font-weight:700}}
.site-body,.site-foot{font:16px/1.75 "Pretendard","Malgun Gothic","Apple SD Gothic Neo",system-ui,sans-serif;color:var(--s-text)}
.site-wrap,body.site{background:var(--s-bg)}
body.site{margin:0;overflow:auto;height:auto}
.site-body{max-width:780px;margin:0 auto;padding:56px 20px 24px}
.site-body h1{font-size:30px;line-height:1.3;margin:0 0 12px;letter-spacing:-.3px}
.site-body h2{font-size:21px;margin:36px 0 8px}
.site-body h3{font-size:18px;margin:26px 0 8px;padding-left:10px;border-left:4px solid var(--phase,var(--s-brand))}
.site-body h4{font-size:16px;margin:0 0 4px}
.site-body .lead{font-size:18px;color:var(--s-muted)}
.site-body .stats{font-size:14px;color:var(--s-muted)}
.site-body a{color:var(--s-brand)}
.site-body code{background:var(--s-card);border:1px solid var(--s-line);border-radius:5px;padding:0 5px;font-size:.92em}
.site-body ol,.site-body ul{padding-left:22px}
.beta{display:inline-block;vertical-align:middle;font:700 11px/1 system-ui,sans-serif;letter-spacing:.3px;color:#8a4b00;background:#fff1d6;border:1px solid #f0d29a;border-radius:999px;padding:4px 8px}
.cta{margin:20px 0}
.btn-open{display:inline-block;background:var(--s-brand);color:#fff!important;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:10px}
.tpl-cards{list-style:none;padding:0!important;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:12px}
.tpl-cards a{display:flex;flex-direction:column;gap:4px;height:100%;box-sizing:border-box;padding:14px 16px;background:var(--s-card);border:1px solid var(--s-line);border-radius:12px;text-decoration:none;color:var(--s-text)}
.tpl-cards a:hover{border-color:var(--s-brand)}
.tpl-cards b{color:var(--s-brand)}
.tpl-cards span{font-size:14px;color:var(--s-muted)}
.tpl-cards small{font-size:12.5px;color:var(--s-muted)}
.items{list-style:none;padding:0!important}
.items li{background:var(--s-card);border:1px solid var(--s-line);border-radius:10px;padding:12px 14px;margin:8px 0}
.items p{margin:2px 0;font-size:15px}
.items .cond{color:#8a4b00}
.items .made,.items .gate{font-size:13.5px;color:var(--s-muted)}
.req{font:600 11px/1 system-ui,sans-serif;border-radius:4px;padding:3px 6px;vertical-align:middle;background:#eef2f6;color:#3b4652}
.req-required{background:#e6eef8;color:${BRAND}}
.req-conditional{background:#fff1d6;color:#8a4b00}
.req-gate{background:#f3e8ee;color:#8E2547}
.ad-slot{margin:32px auto;max-width:336px;min-height:250px;box-sizing:border-box;border:1px dashed var(--s-line);border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px}
.ad-label{font-size:11px;letter-spacing:.4px;color:var(--s-muted)}
.house{flex:1;display:flex;flex-direction:column;gap:8px;justify-content:center;text-decoration:none;color:var(--s-text);background:var(--s-card);border-radius:10px;padding:18px}
.house b{font-size:18px;color:var(--s-brand)}
.house span{font-size:14px;color:var(--s-muted)}
.house em{font-style:normal;font-size:13px;color:var(--s-brand)}
.site-top{max-width:780px;margin:0 auto;padding:16px 20px 0;font:600 15px/1.4 system-ui,sans-serif}
.site-top a{color:var(--s-brand);text-decoration:none}
.site-foot{max-width:780px;margin:0 auto;padding:24px 20px 48px;border-top:1px solid var(--s-line);font-size:14px;color:var(--s-muted)}
.site-foot a{color:var(--s-muted)}
.pick{text-align:center;padding-top:20vh}
`;
}

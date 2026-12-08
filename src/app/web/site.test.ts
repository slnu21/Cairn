import { describe, expect, it } from "vitest";
import { BUILT_IN_TEMPLATES } from "../core/templates";
import { allPaths, appLd, CSP, fileOf, ldScript, OG_IMAGE, headersFile, render404, renderAppPage, renderTemplatePage, robotsTxt, siteCss, SITE_URL, sitemapXml, TEMPLATE_IDS, templatePath, templateStats } from "./site";
import { CONTACT_EMAIL, mailto } from "./contact";
import { APP_COPY, TEMPLATE_COPY } from "./siteCopy";

const TPL = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Cairn</title>
    <style>body{margin:0}</style>
    <script type="module" crossorigin src="/assets/index-abc.js"></script>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

/** Pages 처럼 경로에 맞는 규칙의 값을 모은다(같은 이름은 ", " 로 이어 붙음) */
function headersFor(file: string, path: string): Record<string, string> {
  const h: Record<string, string> = {};
  let on = false;
  for (const line of file.split("\n")) {
    if (!line.trim()) continue;
    if (!line.startsWith(" ")) {
      const pat = line.trim();
      on = pat.endsWith("*") ? path.startsWith(pat.slice(0, -1)) : path === pat;
      continue;
    }
    if (!on) continue;
    const [k, ...v] = line.trim().split(": ");
    h[k] = h[k] ? `${h[k]}, ${v.join(": ")}` : v.join(": ");
  }
  return h;
}

describe("웹판 정적 사이트 — 헤더·사이트맵", () => {
  it("경로: 앱 1 + 템플릿 5, 파일 이름", () => {
    expect(allPaths()).toEqual(["/", ...BUILT_IN_TEMPLATES.map((t) => `/templates/${t.id}/`)]);
    expect(fileOf("/")).toBe("index.html");
    expect(fileOf(templatePath("poc"))).toBe("templates/poc/index.html");
  });

  it("_headers — 모든 경로에 CSP, Cache-Control 은 경로마다 한 번만", () => {
    const f = headersFile();
    for (const p of ["/", "/index.html", "/templates/poc/", "/assets/index-abc.js", "/404.html", "/site.css"]) {
      const h = headersFor(f, p);
      expect(h["Content-Security-Policy"], p).toBe(CSP);
      expect(((h["Cache-Control"] ?? "").match(/no-cache|max-age/g) ?? []).length, p).toBeLessThanOrEqual(1);
    }
    expect(headersFor(f, "/")["Cache-Control"]).toBe("no-cache");
    expect(headersFor(f, "/assets/x.js")["Cache-Control"]).toBe("public, max-age=31536000, immutable");
  });

  it("CSP — 스크립트는 자기 출처 + 분석 비콘만(인라인·eval 없음), 비콘은 같은 출처로 보낸다", () => {
    expect(CSP).toContain("script-src 'self' https://static.cloudflareinsights.com;");
    expect(CSP).toContain("connect-src 'self' https://cloudflareinsights.com;");
    expect(CSP).not.toMatch(/script-src[^;]*unsafe/);
  });

  it("sitemap·robots", () => {
    const x = sitemapXml();
    for (const p of allPaths()) expect(x).toContain(`<loc>${SITE_URL}${p}</loc>`);
    expect(x.match(/<url>/g)).toHaveLength(allPaths().length);
    expect(robotsTxt()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
  });
});

/** 실행되는 스크립트만(ld+json 데이터 블록은 빼고) */
const EXEC_SCRIPT = /<script(?! type="application\/ld\+json")/g;
type Ld = { "@type": string; url: string; offers: { price: string }; step: { position: number }[] };
function ldOf(html: string): Ld {
  const m = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/g);
  expect(m, "ld+json 한 개").toHaveLength(1);
  return JSON.parse(m![0].replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "")) as Ld;
}

describe("웹판 정적 사이트 — 공유·구조화 데이터", () => {
  it("모든 페이지에 og:image(1200×630)·twitter 카드", () => {
    for (const html of [renderAppPage(TPL), ...TEMPLATE_IDS.map(renderTemplatePage)]) {
      expect(html).toContain(`<meta property="og:image" content="${SITE_URL}${OG_IMAGE.path}" />`);
      expect(html).toContain('<meta property="og:image:width" content="1200" />');
      expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    }
  });

  it("ld+json 은 </script> 로 끊기지 않는다", () => {
    const s = ldScript({ name: "a</script><b>" });
    expect(s.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(s.slice(s.indexOf(">") + 1, -"</script>".length)).name).toBe("a</script><b>");
  });

  it("홈 ld 는 앱 문구를 설명으로 쓴다", () => {
    expect((appLd() as { description: string }).description.length).toBeGreaterThan(20);
  });
});

describe("웹판 정적 사이트 — 페이지", () => {
  it("앱 페이지 — html.web, 메타, 베타, 소개 본문·템플릿 링크·광고 칸, 스크립트는 번들 하나", () => {
    const html = renderAppPage(TPL);
    expect(html).toContain('<html lang="ko" class="web">');
    expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/" />`);
    expect(html).toContain('id="about"');
    expect(html).toContain('class="narrow-note"');
    expect(html).toContain('class="beta"');
    expect(html.match(/class="ad-slot"/g)).toHaveLength(1);
    for (const id of TEMPLATE_IDS) expect(html).toContain(`href="/templates/${id}/"`);
    expect(html.match(EXEC_SCRIPT)).toHaveLength(1);
    expect(html.indexOf('id="root"')).toBeLessThan(html.indexOf('id="about"'));
    const ld = ldOf(html);
    expect(ld["@type"]).toBe("WebApplication");
    expect(ld.url).toBe(`${SITE_URL}/`);
    expect(ld.offers.price).toBe("0");
    expect(html).not.toMatch(/\*\*/); // 굵게 표식이 남지 않았다
  });

  it("틀이 바뀌면 빌드를 멈춘다", () => {
    expect(() => renderAppPage("<html></html>")).toThrow();
  });

  for (const t of BUILT_IN_TEMPLATES)
    it(`템플릿 ${t.id} — 글·모든 항목·시작 링크, 스크립트 없음`, () => {
      const html = renderTemplatePage(t.id);
      expect(html).toContain(`<h1>${TEMPLATE_COPY[t.id].h1}</h1>`);
      expect(html).toContain(`href="/?template=${t.id}"`);
      expect(html).toContain(`<link rel="canonical" href="${SITE_URL}/templates/${t.id}/" />`);
      for (const i of t.items) expect(html, i.id).toContain(i.name.replace(/&/g, "&amp;"));
      expect(html.match(/<h4>/g)).toHaveLength(t.items.length);
      expect(html.match(EXEC_SCRIPT)).toBeNull();
      expect(html.match(/class="ad-slot"/g)).toHaveLength(1);
      const ld = ldOf(html);
      expect(ld["@type"]).toBe("HowTo");
      expect(ld.url).toBe(`${SITE_URL}/templates/${t.id}/`);
      expect(ld.step.map((s: { position: number }) => s.position)).toEqual(t.phases.map((_, n) => n + 1));
      expect(html).not.toMatch(/\*\*/);
    });

  it("템플릿마다 글이 있고 서로 다르다", () => {
    expect(Object.keys(TEMPLATE_COPY).sort()).toEqual([...TEMPLATE_IDS].sort());
    const paras = TEMPLATE_IDS.flatMap((id) => [TEMPLATE_COPY[id].fits, TEMPLATE_COPY[id].watch]);
    expect(new Set(paras).size).toBe(paras.length);
    expect(() => renderTemplatePage("nope")).toThrow();
  });

  it("템플릿 규모 — 기본 소요로 잡은 전체 기간이 그럴듯하다", () => {
    for (const t of BUILT_IN_TEMPLATES) {
      const s = templateStats(t);
      expect(s.items).toBe(t.items.length);
      expect(s.weeks, t.id).toBeGreaterThan(2);
      expect(s.weeks, t.id).toBeLessThan(80);
    }
  });

  it("바닥글 — 앱·템플릿 페이지 모두 문의 mailto(앱 전용 주소, [Cairn] 말머리)와 허브 링크", () => {
    const href = `href="${mailto(APP_COPY.contactSubject).replace(/&/g, "&amp;")}"`;
    expect(href).toContain(`mailto:${CONTACT_EMAIL}?subject=`);
    for (const html of [renderAppPage(TPL), ...TEMPLATE_IDS.map(renderTemplatePage)]) {
      const foot = html.slice(html.indexOf('<footer class="site-foot">'));
      expect(foot).toContain(href);
      expect(foot).toContain(`>${APP_COPY.contact} ${CONTACT_EMAIL}</a>`);
      expect(foot).toContain('href="https://ondolworks.com/ko/"');
      expect(html).not.toContain("raltlsdn");
    }
  });

  it("404·CSS", () => {
    expect(render404()).toContain('content="noindex"');
    expect(render404()).not.toContain("<script");
    expect(siteCss()).toContain("html.web body{overflow:auto}");
  });
});

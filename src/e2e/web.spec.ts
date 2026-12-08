/**
 * 웹판 e2e — 실제로 올라갈 web-dist 를 _headers(CSP) 까지 적용해 띄운 위에서 본다(playwright.web.config.ts).
 * dev 서버 e2e(browser.spec)가 기능을 지키고, 여기는 **정적 사이트로 나갔을 때만 생기는 것**을 본다 —
 * CSP 위반, html.web 의 스크롤·소개 본문, 템플릿 페이지 → ?template= → 새 프로젝트, 404, 폰 폭 안내.
 */

import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** CSP 위반·스크립트 오류를 모은다. 분석 비콘은 Pages 가 끼우는 것이라 로컬엔 없다. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("앱 페이지 — CSP 위반 없이 뜨고, 베타 표시와 소개 본문이 있다", async ({ page }) => {
  const errors = watchErrors(page);
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain("script-src 'self'");
  await expect(page.getByRole("tab", { name: /^오늘[A-Z]/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("header").getByText("베타", { exact: true })).toBeVisible();
  await expect(page.getByRole("note").filter({ hasText: "지금 보는 것은 예시입니다" })).toBeVisible();

  await page.getByRole("link", { name: /사용법·소개/ }).click();
  await expect(page.locator("#about h1")).toBeInViewport();
  await expect(page.locator("#about .tpl-cards a")).toHaveCount(5);
  expect(errors).toEqual([]);
});

test("템플릿 페이지 → 이 템플릿으로 시작 → 그 템플릿이 골라진 새 프로젝트", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/templates/poc/");
  await expect(page.locator("h1")).toHaveText("기술 검증(PoC) 진행 절차와 체크리스트");
  await expect(page.locator(".items h4").first()).toBeVisible();
  await expect(page.getByText("해당: 외부 솔루션이나 업체 기술을 시험할 때")).toBeVisible();

  await page.getByRole("link", { name: "이 템플릿으로 시작 →" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "템플릿 기술 검증(PoC)" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/$/); // ?template= 은 주소에서 지운다

  await dialog.getByPlaceholder("예: B라인 검사기 도입").fill("비전 AI PoC");
  await dialog.getByRole("button", { name: "만들기" }).click();
  await expect(page.getByRole("tab", { name: /^점검[A-Z]/ })).toHaveAttribute("aria-selected", "true");
  // 템플릿 지식이 점검 표에 보인다(미정이 남은 단계만 펼쳐진다 — 준비 단계의 요령)
  await expect(page.getByText(/반출 승인을 먼저 받는다/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("CSP 아래서도 엑셀용 CSV 가 내려받아진다", async ({ page }) => {
  await page.goto("/");
  // File System Access 피커는 자동화로 못 연다 — 지워서 다운로드 경로로
  await page.evaluate(() => {
    delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
  });
  await page.getByRole("button", { name: "파일 메뉴" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /엑셀용 표/ }).click()]);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  expect(csv).toContain("견적 요청·접수");
});

test("CSP 아래서도 엑셀 WBS 와 일정표·흐름도 그림이 내려받아진다 — 그림은 blob: 으로 그린다", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page.evaluate(() => {
    delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
  });
  const grab = async (name: RegExp) => {
    await page.getByRole("button", { name: "파일 메뉴" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name }).click()]);
    return readFile((await download.path())!);
  };
  const xlsx = await grab(/엑셀 WBS/);
  expect([...xlsx.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
  for (const name of [/일정표 그림 저장/, /흐름도 그림 저장/]) {
    const png = await grab(name);
    expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  }
  expect(errors).toEqual([]);
});

test("바닥글 — 앱·템플릿 페이지에 문의 메일 링크([Cairn] 말머리)", async ({ page }) => {
  for (const path of ["/", "/templates/poc/"]) {
    await page.goto(path);
    const link = page.locator("footer.site-foot").getByRole("link", { name: /^문의 cairn@ondolworks\.com$/ });
    await expect(link, path).toBeVisible();
    const href = (await link.getAttribute("href"))!;
    expect(href.startsWith("mailto:cairn@ondolworks.com?"), path).toBe(true);
    expect(new URLSearchParams(href.slice(href.indexOf("?") + 1)).get("subject")).toBe("[Cairn] 문의");
  }
});

test("없는 주소는 404 페이지", async ({ page }) => {
  const res = await page.goto("/nope/");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "Cairn 으로 가기" })).toBeVisible();
});

test("폰 폭에서는 PC 용이라고 알리고 소개로 보낸다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  const note = page.locator(".narrow-note");
  await expect(note).toBeVisible();
  await note.getByRole("link").click();
  await expect(page.locator("#about h1")).toBeInViewport();
  // 가로로 넘치지 않는다(소개 본문)
  const overflow = await page.evaluate(() => document.querySelector("#about")!.scrollWidth - document.querySelector("#about")!.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

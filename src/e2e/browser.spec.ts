/**
 * 브라우저 모드 e2e. `npm run dev` 위에서 돈다.
 *
 * 단위 테스트가 답하지 못하는 것만 본다 — **화면에 실제로 보이는가.**
 * "오류를 던진다"와 "오류가 보인다"는 다른 일이고, 후자를 못 봐서 v0.8 에 버그가 나갔다.
 */

import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

import { unzipStored } from "../app/core/zip";
import { printed, watchPrint } from "./printProbe";

const FIXTURE = fileURLToPath(new URL("./fixtures/broken-link.cairn", import.meta.url));
/** 현황판용 세 파일 — 지연·게이트·기준 계획이 있는 것, 조용한 것, 깨진 것. */
const BOARD_FIXTURES = ["board-late", "board-quiet", "board-broken"].map((n) =>
  fileURLToPath(new URL(`./fixtures/${n}.cairn`, import.meta.url)),
);

test.beforeEach(async ({ page }) => {
  // File System Access 피커는 자동화로 못 연다. 지워서 <input type=file> 경로로 떨어뜨린다.
  await page.addInitScript(() => {
    delete (window as unknown as Record<string, unknown>).showOpenFilePicker;
    delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
  });
  await page.goto("/");
  // 처음 화면은 오늘 탭이다(아래 "처음 연 사람" 시험). 나머지 시험은 흐름도에서 시작한다.
  await expect(page.getByRole("tab", { name: /^오늘[A-Z]/ })).toHaveAttribute("aria-selected", "true");
  await go(page, "흐름도");
});

/**
 * 잡기 안전한 막대를 고른다.
 *
 * 타임라인은 처음에 "오늘" 근처로 스크롤하므로 앞쪽 막대가 **고정된 이름 칸 뒤로** 들어갈 수
 * 있다. 그 위를 누르면 이름 칸이 이벤트를 먹어 끌기가 시작되지 않는다.
 */
async function grabbable(page: Page, selector: string) {
  const all = page.locator(selector);
  for (let i = 0; i < (await all.count()); i++) {
    const bar = all.nth(i);
    const box = await bar.boundingBox();
    if (box && box.x > 320 && box.width >= 8) return { bar, box };
  }
  throw new Error(`잡을 수 있는 막대가 없다: ${selector}`);
}

/** 흐름 지도에서 이름으로 활동을 고른다. */
async function select(page: Page, name: string) {
  await page.locator(`svg g[role="button"]`).filter({ has: page.locator("title", { hasText: name }) }).first().click();
  await expect(page.locator("aside input").first()).toHaveValue(name);
}

/**
 * 탭의 접근성 이름은 `표Table` 처럼 ko 바로 뒤에 en 이 붙는다(사이에 공백 노드가 없다).
 * `/표/` 는 `일정표Gantt` 에도 걸리므로 머리부터 en 의 첫 대문자까지 맞춘다.
 */
function tab(page: Page, ko: string) {
  return page.getByRole("tab", { name: new RegExp(`^${ko}[A-Z]`) });
}

/**
 * 화면으로 간다. 탭은 오늘·계획·점검 셋이고(2026-11-27), 흐름도·일정표·표는 계획 안에서 바꾸며,
 * 현황판은 ⋯ 메뉴에서 연다.
 */
const PLAN_VIEWS = ["흐름도", "일정표", "표"];
async function go(page: Page, ko: string) {
  if (PLAN_VIEWS.includes(ko)) {
    await go(page, "계획");
    await page.getByRole("group", { name: "계획 보기" }).getByRole("button", { name: ko, exact: true }).click();
  } else if (ko === "현황판") {
    await fileMenu(page);
    await page.getByRole("menuitem", { name: /^현황판/ }).click();
  } else {
    await tab(page, ko).click();
  }
}

/** 지금 그 화면인가. */
async function expectOn(page: Page, ko: string) {
  if (PLAN_VIEWS.includes(ko)) {
    await expect(tab(page, "계획")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("group", { name: "계획 보기" }).getByRole("button", { name: ko, exact: true })).toHaveAttribute("aria-pressed", "true");
  } else {
    await expect(tab(page, ko)).toHaveAttribute("aria-selected", "true");
  }
}

/** ⋯ 메뉴 — 새 프로젝트·열기·저장·기준 계획·템플릿·현황판. */
async function fileMenu(page: Page) {
  await page.getByRole("button", { name: "파일 메뉴" }).click();
}

/** 인스펙터의 접힌 줄을 편다. */
async function unfold(page: Page, title: string) {
  const summary = page.locator("aside summary", { hasText: title }).first();
  const open = await summary.evaluate((el) => (el.parentElement as HTMLDetailsElement).open);
  if (!open) await summary.click();
}

test("예시 프로젝트가 여섯 화면 모두 뜬다", async ({ page }) => {
  for (const ko of ["오늘", "흐름도", "일정표", "점검", "표", "현황판"]) {
    await go(page, ko);
    await expectOn(page, ko);
  }
});

test("바깥 스크롤이 생기지 않는다 — 이중 스크롤 회귀 방지", async ({ page }) => {
  for (const ko of ["오늘", "흐름도", "일정표", "점검", "표", "현황판"]) {
    await go(page, ko);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
    );
    expect(overflow, `${ko} 탭에 빈 바깥 스크롤이 있다`).toBe(0);
  }
});

test("활동을 추가하고 되돌린다", async ({ page }) => {
  const undo = page.getByRole("button", { name: /되돌리기/ });
  await expect(undo).toBeDisabled();

  await page.getByRole("button", { name: "+ 활동" }).click();
  await expect(page.locator("aside input").first()).toHaveValue("새 활동");
  await expect(undo).toBeEnabled();

  await undo.click();
  await expect(page.locator("svg title", { hasText: "새 활동" })).toHaveCount(0);
  await expect(undo).toBeDisabled();
});

test("이름은 Enter 에서 한 번에 확정되고, 되돌리기도 한 걸음이다", async ({ page }) => {
  await select(page, "사양서 작성");
  const name = page.locator("aside input").first();
  await name.fill("사양서 작성 v2");
  // 아직 초안이다 — 지도에는 옛 이름
  await expect(page.locator("svg title", { hasText: "사양서 작성 v2" })).toHaveCount(0);
  await name.press("Enter");
  await expect(page.locator("svg title", { hasText: "사양서 작성 v2" })).not.toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(name).toHaveValue("사양서 작성");
});

/**
 * 글자마다 core 로 보내던 때는 빈 이름을 거절당해 **칸을 비울 수 없었다** — 전체 선택 후 Backspace 가
 * 오류 배너와 함께 튕겨 나갔다(2026-09-17). 이제 빈 값은 확정하지 않고 되돌아온다.
 */
test("이름 칸을 비우면 오류 없이 원래 이름으로 돌아온다", async ({ page }) => {
  await select(page, "사양서 작성");
  const name = page.locator("aside input").first();
  await name.fill("");
  await expect(name).toHaveValue("");
  await name.press("Enter");
  await expect(name).toHaveValue("사양서 작성");
  await expect(page.getByRole("alert")).toHaveCount(0);

  // 비운 뒤 새로 적는 것이 본래 하려던 일이다
  await name.fill("사양서 작성 (개정)");
  await name.press("Enter");
  await expect(page.locator("svg title", { hasText: "사양서 작성 (개정)" })).not.toHaveCount(0);
});

test("+ 활동 추가는 선택한 활동의 후행으로 붙고 이름부터 적게 한다", async ({ page }) => {
  await select(page, "장비 제작");
  await page.getByRole("button", { name: "+ 활동 추가" }).click();

  const name = page.locator("aside input").first();
  await expect(name).toHaveValue("새 활동");
  await expect(name).toBeFocused();
  await name.fill("제작 완료 보고");
  await name.press("Enter");

  // 앞 활동 1 — 방금 선택했던 활동이다
  await expect(page.locator("aside").getByText("앞 1 · 뒤 0")).toBeVisible();
  await expect(page.locator("aside").getByRole("button", { name: "장비 제작", exact: true })).toBeVisible();
});

test("프로젝트 이름·코드·담당자는 머리에서 제자리 편집한다", async ({ page }) => {
  const name = page.getByLabel("프로젝트 이름");
  await expect(name).toHaveValue("A라인 비전검사기 도입");
  await name.fill("B라인 비전검사기 도입");
  await name.press("Enter");
  await expect(name).toHaveValue("B라인 비전검사기 도입");

  const code = page.getByLabel("프로젝트 코드");
  await code.fill("EQ-2026-099");
  await code.press("Enter");
  await expect(code).toHaveValue("EQ-2026-099");

  // 빈 이름은 확정되지 않는다 — 프로젝트 이름은 비울 수 없다
  await name.fill("");
  await name.press("Enter");
  await expect(name).toHaveValue("B라인 비전검사기 도입");

  await page.keyboard.press("Control+z");
  await expect(code).toHaveValue("EQ-2026-014");
});

test("새 프로젝트에 코드·담당자를 적으면 머리에 보인다", async ({ page }) => {
  await page.getByRole("button", { name: "새 프로젝트" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("예: B라인 검사기 도입").fill("C라인 검사기");
  // 고를 것은 이름·착수일·템플릿 — 나머지는 접혀 있다
  await expect(dialog.getByPlaceholder("예: EQ-2026-014")).toBeHidden();
  await dialog.getByText("더 보기").click();
  await dialog.getByPlaceholder("예: EQ-2026-014").fill("EQ-2026-100");
  await dialog.getByPlaceholder("예: 김OO").fill("박PM");
  await dialog.getByRole("button", { name: "만들기" }).click();

  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("C라인 검사기");
  await expect(page.getByLabel("프로젝트 코드")).toHaveValue("EQ-2026-100");
  await expect(page.getByLabel("프로젝트 담당자")).toHaveValue("박PM");

  // 새 프로젝트는 한국 공휴일을 들고 시작한다 — 넣을 것이 없어 버튼이 꺼져 있다
  await go(page, "점검");
  await expect(page.getByRole("button", { name: /한국 공휴일 .* 넣기/ })).toBeDisabled();
  await expect(page.getByText(/^휴일 \d+일$/)).not.toHaveText("휴일 0일");
});

/**
 * 캘린더. 휴일은 v0.1 부터 스키마에 있었지만 채울 UI 가 없었다 — 연휴를 근무일로 세는 것은
 * 조용히 낙관적인 일정이라 화면에서 잡히지 않는다. 공휴일을 넣으면 종료 예정이 실제로 미뤄지는지 본다.
 */
test("한국 공휴일을 넣으면 종료 예정이 밀린다", async ({ page }) => {
  const finish = page.getByText(/^종료 예정 \d{4}-\d{2}-\d{2}$/);
  const before = (await finish.innerText()).slice(-10);

  await go(page, "점검");
  const fill = page.getByRole("button", { name: /한국 공휴일 .* 넣기/ });
  await expect(fill).toBeEnabled();
  await fill.click();
  await expect(fill).toBeDisabled(); // 두 번 넣을 것이 없다

  const after = (await finish.innerText()).slice(-10);
  expect(after > before, `${before} → ${after}`).toBe(true);

  // 휴일 하나를 빼면 되돌아가는 방향이다
  await page.getByRole("button", { name: "휴일 2026-12-25 빼기" }).click();
  await expect(fill).toBeEnabled();
});

/**
 * 템플릿 보관함. v0.11 까지 저장한 템플릿은 상태에만 있어 **새로고침하면 사라졌다** — 같은 템플릿으로
 * 여러 프로젝트를 만들려면 매번 파일을 다시 찾아야 했다. 보관함은 앱 데이터(브라우저는 localStorage)에 남는다.
 */
test("템플릿으로 저장하면 보관함에 남고, 새로고침해도 새 프로젝트 대화상자에 보인다", async ({ page }) => {
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /템플릿으로 저장/ }).click();

  const dialog = page.getByRole("dialog", { name: "템플릿으로 저장" });
  await expect(dialog.getByText(/v1으로 보관합니다/)).toBeVisible();
  await dialog.getByPlaceholder("예: 설비 도입 표준").fill("내 설비 표준");
  await dialog.getByPlaceholder("어떤 프로젝트에 쓰는 표준인지 한 줄").fill("우리 회사 설비 도입 절차");
  await dialog.getByRole("button", { name: "보관함에 저장" }).click();
  await expect(page.getByText(/'내 설비 표준' v1 을\(를\) 보관함에 저장했습니다/)).toBeVisible();

  // 새로고침 — 상태가 아니라 보관함에 있어야 살아남는다
  await page.reload();
  await expect(tab(page, "계획")).toBeVisible();
  await page.getByRole("button", { name: "새 프로젝트" }).click();
  const card = page.getByRole("button", { name: "템플릿 내 설비 표준", exact: true });
  await expect(card).toBeVisible();
  await expect(card).toContainText("우리 회사 설비 도입 절차");

  // 보관함에서 빼면 사라진다
  await page.getByRole("button", { name: "템플릿 내 설비 표준 보관함에서 빼기" }).click();
  await expect(card).toHaveCount(0);
  await page.keyboard.press("Escape");
});

test("보관함 템플릿으로 만든 프로젝트를 다시 템플릿으로 저장하면 다음 판이 된다", async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem("cairn.templates.json"));
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /템플릿으로 저장/ }).click();
  await page.getByRole("dialog").getByPlaceholder("예: 설비 도입 표준").fill("판 올리기 표준");
  await page.getByRole("button", { name: "보관함에 저장" }).click();
  await expect(page.getByText(/'판 올리기 표준' v1/)).toBeVisible();

  // 방금 저장한 프로젝트는 그 판의 인스턴스다 — 다시 저장하면 v2
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /템플릿으로 저장/ }).click();
  const dialog = page.getByRole("dialog", { name: "템플릿으로 저장" });
  await expect(dialog.getByPlaceholder("예: 설비 도입 표준")).toHaveValue("판 올리기 표준");
  await expect(dialog.getByText(/v2으로 보관합니다/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.evaluate(() => localStorage.removeItem("cairn.templates.json"));
});

/**
 * 표준 개정 전파. 보관함의 템플릿과 문서의 표준 항목이 다르면 점검 탭이 말하고, 항목별로 받아들인다.
 * 추가된 항목은 **미정**으로 들어온다 — 자동으로 적용하면 결정 기록이 거짓이 된다.
 */
test("표준과 달라지면 점검 탭이 알리고, 받아들이면 미정으로 들어온다", async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem("cairn.templates.json"));
  // 지금 프로젝트를 표준 v1 로 — 이 순간 프로젝트는 v1 의 인스턴스
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /템플릿으로 저장/ }).click();
  await page.getByRole("dialog").getByPlaceholder("예: 설비 도입 표준").fill("동기화 표준");
  await page.getByRole("button", { name: "보관함에 저장" }).click();
  await expect(page.getByText(/'동기화 표준' v1/)).toBeVisible();

  await go(page, "점검");
  await expect(page.getByRole("status")).toHaveCount(0); // 같은 판이니 배너 없음

  // 문서에서 항목 하나를 기준에서 뺀다 → 표준 쪽에서는 '추가'로 잡힌다
  await page.getByRole("button", { name: "항목 편집" }).click();
  await page.getByRole("button", { name: "'수입 통관' 표준 항목 삭제" }).click();
  await page.getByRole("button", { name: "지웁니다" }).click();
  await page.getByRole("button", { name: "항목 편집" }).click();

  const banner = page.getByRole("status");
  await expect(banner).toContainText("동기화 표준");
  await expect(banner).toContainText("추가 1");
  await banner.getByRole("button", { name: "보기" }).click();
  await expect(banner.getByText("수입 통관")).toBeVisible();
  await banner.getByRole("button", { name: "넣기" }).click();

  // 받아들이면 배너가 사라지고, 항목은 미정·프로젝트에 없음으로 돌아온다
  await expect(page.getByRole("status")).toHaveCount(0);
  const row = page.getByRole("row").filter({ hasText: "수입 통관" }).first();
  await expect(row).toContainText("프로젝트에 없음");
  await expect(row).toContainText("결정 필요");

  await page.evaluate(() => localStorage.removeItem("cairn.templates.json"));
});

test("프로젝트 고유 활동을 표준 항목으로 올리면 점검 표에 적용으로 나타난다", async ({ page }) => {
  await select(page, "장비 제작");
  await page.getByRole("button", { name: "+ 활동 추가" }).click();
  const name = page.locator("aside input").first();
  await name.fill("제작 중 사진 기록");
  await name.press("Enter");
  await expect(page.locator("aside").getByText("프로젝트 고유 활동")).toBeVisible();

  await page.getByRole("button", { name: "표준 항목으로 올리기" }).click();
  await expect(page.locator("aside").getByText("표준 항목", { exact: true })).toBeVisible();

  await go(page, "점검");
  // 결정할 것이 없는 단계는 접혀 있다 — 편다
  const phase = page.getByRole("button", { name: /^▸?\s*제작·검수/ });
  if ((await phase.getAttribute("aria-expanded")) !== "true") await phase.click();
  const row = page.getByRole("row").filter({ hasText: "제작 중 사진 기록" }).first();
  await expect(row).toBeVisible();
  await expect(row.getByRole("button", { name: "적용" })).toBeVisible();
  await expect(row).not.toContainText("결정 필요");
});

/**
 * 실적. 착수 실적을 적으면 후행이 사실에서 출발해 종료 예정이 움직이고, 종료 실적은 상태를 완료로 끌고 간다.
 * 규칙은 docs/design/decisions/0001-actuals.md.
 */
test("착수 실적을 적으면 종료 예정이 밀리고, 오늘 완료를 누르면 완료가 된다", async ({ page }) => {
  const finish = page.getByText(/^종료 예정 \d{4}-\d{2}-\d{2}$/);
  const before = (await finish.innerText()).slice(-10);

  await select(page, "견적 요청·접수");
  await unfold(page, "실적");
  const start = page.getByLabel("착수 실적");
  // 예시는 오늘 기준으로 밀려 있고, 진행 중 활동에는 계획 착수일이 실적으로 적혀 있다 — 그보다 한 주 늦게
  const planned = await start.inputValue();
  const late = new Date(Date.parse(`${planned}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  await start.fill(late);
  await expect(page.locator("aside").getByText("진행 중 — 착수는 이 날짜로 계산")).toBeVisible();
  const after = (await finish.innerText()).slice(-10);
  expect(after > before, `${before} → ${after}`).toBe(true);
  // 상태가 진행으로 따라갔다
  await expect(page.locator("aside").getByRole("group", { name: "상태" }).getByRole("button", { name: "진행" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "오늘 완료" }).click();
  await expect(page.locator("aside").getByRole("group", { name: "상태" }).getByRole("button", { name: "완료" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("aside").getByText("끝남 — 계획 대신 이 날짜로 계산")).toBeVisible();

  // 표에 실적 열이 생긴다
  await go(page, "표");
  await expect(page.getByRole("columnheader", { name: "착수 실적" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "견적 요청·접수" }).first()).toContainText(late);
});

test("활동 삭제는 패널 안에서 묻고, 되돌릴 수 있다", async ({ page }) => {
  await select(page, "환경안전 검토");
  await page.getByRole("button", { name: "활동 삭제" }).click();
  await expect(page.locator("aside").getByText(/함께 사라집니다/)).toBeVisible();
  await page.getByRole("button", { name: "지웁니다" }).click();

  await expect(page.locator("svg title", { hasText: "환경안전 검토" })).toHaveCount(0);
  await page.keyboard.press("Control+z");
  await expect(page.locator("svg title", { hasText: "환경안전 검토" })).toHaveCount(1);
});

test("막대를 끌면 놓기 전에 무엇이 밀리는지 보여준다", async ({ page }) => {
  await go(page, "일정표");
  const { box } = await grabbable(page, 'span[title*="착수일 옮기기"]');

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 });

  await expect(page.getByText(/로 옮기면 —/)).toBeVisible();
  await expect(page.getByText(/놓으면 확정, Esc 취소/)).toBeVisible();

  // Esc 로 취소하면 흔적이 남지 않는다
  await page.keyboard.press("Escape");
  await expect(page.getByText(/로 옮기면 —/)).toHaveCount(0);
  await page.mouse.up();
});

test("기간 손잡이를 끌면 기간 변화를 먼저 말한다", async ({ page }) => {
  await go(page, "일정표");
  const { box } = await grabbable(page, 'span[title*="기간 바꾸기"]');

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 8 });

  await expect(page.getByText(/기간 \d+ → \d+일/)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
});

test("깨진 파일 링크는 조용히 넘어가지 않는다", async ({ page }) => {
  // 옮겨진 파일을 가리키는 문서를 연다. 브라우저 어댑터는 <input> 을 DOM 에 붙이지 않고
  // 바로 click() 하므로, 요소가 아니라 파일 선택 이벤트를 잡는다.
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    fileMenu(page).then(() => page.getByRole("menuitem", { name: /^열기/ }).click()),
  ]);
  await chooser.setFiles(FIXTURE);
  // 프로젝트 이름은 머리의 편집칸(input)이라 getByText 로는 안 잡힌다
  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("링크 확인용");

  await select(page, "도면 검토");

  // 파일 섹션은 인스펙터 아래쪽이다 — 여기서 누른 오류가 위쪽에만 뜨면 화면 밖이 된다
  await unfold(page, "파일");
  const open = page.locator('aside button[title*="눌러서 열기"]').first();
  await open.scrollIntoViewIfNeeded();
  await open.click();

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();
  await expect(alert).toBeInViewport();
  await expect(page.getByText(/찾을 수 없습니다/)).toBeVisible();
});

/**
 * 기준을 고치는 길은 결정하는 길과 따로 있어야 한다. 단위 테스트는 `core/edit` 가 옳게
 * 고친다는 것까지만 말해 준다 — **그 손잡이가 기본으로 숨어 있는가**는 화면에서만 보인다.
 */
test("표준 항목을 더하고 지운다 — 편집은 한 번 눌러야 열린다", async ({ page }) => {
  await page.getByRole("tab", { name: /점검/ }).click();

  const count = async () => {
    const text = await page.getByText(/표준 항목 \d+개/).innerText();
    return Number(text.match(/표준 항목 (\d+)개/)![1]);
  };
  const before = await count();

  // 기본은 결정만 — 항목을 지우는 길이 접는 길보다 쉬우면 안 된다
  await expect(page.getByRole("button", { name: "+ 항목 추가" })).toHaveCount(0);

  await page.getByRole("button", { name: "항목 편집" }).click();
  await expect(page.getByText(/지금 고치는 것은/)).toBeVisible();

  await page.getByRole("button", { name: "+ 항목 추가" }).first().click();
  await page.getByPlaceholder("이 종류의 프로젝트에서 챙겨야 할 것").fill("보전 교육 계획");
  await page.getByRole("button", { name: "추가", exact: true }).click();
  expect(await count()).toBe(before + 1);

  // 더하자마자 채택이 아니다 — 새 항목은 결정되지 않은 채로 남는다
  const remove = page.getByRole("button", { name: "'보전 교육 계획' 표준 항목 삭제" });
  await expect(remove).toBeVisible();
  await expect(
    page.getByRole("row").filter({ has: remove }).getByText("프로젝트에 없음"),
  ).toBeVisible();

  // 지우기 전에 무엇이 사라지는지 먼저 말한다
  await remove.click();
  await expect(page.getByText("이 항목을 점검 기준에서 뺍니다.")).toBeVisible();
  await page.getByRole("button", { name: "지웁니다" }).click();

  await expect(remove).toHaveCount(0);
  expect(await count()).toBe(before);
});

/**
 * 내보내기 메뉴를 연다.
 *
 * 내보내기는 릴리스에서 숨겨져 있고(`view/features.ts`) e2e 만 `VITE_CAIRN_EXPORT=1` 로 켜서 본다.
 * 플래그 없이 띄운 dev 서버를 재사용하면 버튼이 없다 — "찾지 못했다"로 헤매지 않게 이유를 말한다.
 */
async function openExport(page: Page) {
  await fileMenu(page);
  const button = page.getByRole("menuitem", { name: /^내보내기/ });
  await expect(
    button,
    "내보내기 버튼이 없다 — VITE_CAIRN_EXPORT=1 없이 띄운 dev 서버(1420)를 재사용한 것 아닌가",
  ).toBeVisible();
  await button.click();
}

/**
 * 내보내기. 단위 테스트는 `core/export` 가 옳은 문자열을 만든다는 것까지만 말해 준다 —
 * **파일이 실제로 나오는가, 그 파일이 열리는 물건인가**는 브라우저에서만 보인다.
 */
test("요약을 한 장짜리 HTML 로 내보낸다", async ({ page }) => {
  // 흐름이 아닌 화면에서 부른다 — 지도를 담으려면 잠깐 흐름에 다녀와야 한다
  await page.getByRole("tab", { name: /점검/ }).click();

  await openExport(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /요약 HTML 저장/ }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/-요약-\d{4}-\d{2}-\d{2}\.html$/);
  const html = await readFile((await download.path())!, "utf8");

  expect(html.startsWith("<!doctype html>")).toBe(true);
  // 완결형 단일 파일 — 바깥에서 가져오는 것이 없어야 오프라인에서 똑같이 보인다.
  // `xmlns` 의 w3.org 는 이름공간의 이름이지 주소가 아니라 빼고 센다.
  const fetchable = html.replace(/\sxmlns(:\w+)?="[^"]*"/g, "");
  expect(fetchable).not.toMatch(/https?:\/\//);
  expect(fetchable).not.toMatch(/<script\b|<link\b|@import/i);
  expect(fetchable).not.toMatch(/\bsrc\s*=/i);
  expect(fetchable).not.toMatch(/url\(\s*['"]?(?!#)/i);
  expect(html).toContain('<figure class="map">');
  expect(html).toContain("미정");

  // 지도를 담으려고 흐름에 다녀왔어도 보던 화면으로 돌아온다
  await expect(page.getByRole("tab", { name: /점검/ })).toHaveAttribute("aria-selected", "true");
});

test("흐름도를 PNG 로 내보낸다", async ({ page }) => {
  await openExport(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /흐름도 PNG 저장/ }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/-흐름도-\d{4}-\d{2}-\d{2}\.png$/);
  const bytes = await readFile((await download.path())!);

  // 확장자만 보면 빈 파일도 통과한다. 매직 바이트와 크기를 본다
  expect(bytes.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  expect(bytes.byteLength).toBeGreaterThan(5000);
});

/**
 * 인쇄(PDF). **대화상자는 네이티브라 못 열지만 "어느 문서에 print() 가 가는가"는 볼 수 있다** —
 * v0.10·v0.11 은 iframe 의 초기 `about:blank` 에 print() 를 보내 **빈 장을 인쇄했다.**
 * "인쇄가 안 된다"가 아니라 "빈 것이 인쇄된다"였으므로 예외도 로그도 없었다.
 */
test("요약 인쇄는 빈 문서가 아니라 요약을 인쇄한다", async ({ page }) => {
  // 그냥 두면 네이티브 대화상자가 떠서 테스트가 멈춘다
  await watchPrint(page);

  await openExport(page);
  await page.getByRole("button", { name: /요약 인쇄/ }).click();
  const prints = await printed(page);

  // 초기 빈 문서에서 한 번, 요약에서 또 한 번 부르면 대화상자가 두 번 뜬다
  expect(prints).toHaveLength(1);
  expect(prints[0].href, "초기 빈 문서를 인쇄했다").not.toBe("about:blank");
  // 인쇄 대상 문서에 요약이 실제로 들어 있는지 — 여기가 비면 빈 장이 나간다
  expect(prints[0].text).toContain("A라인 비전검사기 도입");
  expect(prints[0].text).toContain("미정");
});

/**
 * 인쇄 레이아웃. **단위 테스트는 CSS 문자열이 들어 있다는 것까지만 말해 준다** — named page
 * (`@page map`)가 실제로 먹는지는 엔진이 찍은 PDF 의 페이지 크기로만 확인된다. 세로 본문
 * 폭에 지도를 넣으면 글자가 4px 가 되므로, 이 한 장이 가로인지가 인쇄물의 쓸모를 가른다.
 */
test("지도는 인쇄에서 가로 한 장에 단독으로 앉는다", async ({ page }, testInfo) => {
  test.skip(testInfo.project.use.headless === false, "page.pdf() 는 헤드리스에서만 된다");

  await openExport(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /요약 HTML 저장/ }).click(),
  ]);

  // **확장자 없는 임시 파일로 열면 안 된다** — `file:` 은 확장자로 형식을 정하므로 평문으로
  // 읽히고, 스타일이 없으니 전부 세로로 찍혀 이 테스트가 조용히 무의미해진다
  const file = testInfo.outputPath("summary.html");
  await download.saveAs(file);

  const doc = await page.context().newPage();
  await doc.goto(pathToFileURL(file).href);
  // preferCSSPageSize 를 주지 않으면 전부 A4 세로로 찍혀 판정이 무의미해진다
  const pdf = await doc.pdf({ printBackground: true, preferCSSPageSize: true });
  await doc.close();

  const boxes = [
    ...pdf
      .toString("latin1")
      .matchAll(/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)\s+([\d.]+)\s*\]/g),
  ].map((m) => ({ w: Math.round(+m[1]), h: Math.round(+m[2]) }));

  expect(boxes.length, "PDF 에서 페이지 박스를 못 읽었다").toBeGreaterThan(1);
  const landscape = boxes.flatMap((b, i) => (b.w > b.h ? [i] : []));

  expect(landscape, "가로 장은 지도 한 장뿐이어야 한다").toHaveLength(1);
  // 첫 장이 가로면 제목·수치가 가로로 나가고 지도가 앞장을 비운 것이다
  expect(landscape[0]).toBeGreaterThan(0);
  expect(boxes[landscape[0]], "A4 가로(842x595pt)가 아니다").toEqual({ w: 842, h: 595 });
  expect(boxes[0], "첫 장이 A4 세로(595x842pt)가 아니다").toEqual({ w: 595, h: 842 });
});

test("⋯ 메뉴는 파일·계획·내보내기 세 묶음이고, 그림은 한 줄에 복사·저장이다 (이슈 #5)", async ({ page }) => {
  await fileMenu(page);
  const menu = page.getByRole("menu");
  for (const g of ["파일", "계획", "내보내기"]) await expect(menu.getByRole("group", { name: g })).toBeVisible();
  const out = menu.getByRole("group", { name: "내보내기" });
  for (const name of ["엑셀 WBS (xlsx)", "엑셀용 표 (CSV)", "일정표 그림 복사", "일정표 그림 저장 (PNG)", "흐름도 그림 복사", "흐름도 그림 저장 (PNG)"]) {
    await expect(out.getByRole("menuitem", { name, exact: true })).toBeVisible();
  }
  // 같은 그림의 복사·저장은 한 줄에 있다
  const copy = await out.getByRole("menuitem", { name: "일정표 그림 복사", exact: true }).boundingBox();
  const save = await out.getByRole("menuitem", { name: "일정표 그림 저장 (PNG)", exact: true }).boundingBox();
  expect(Math.abs(copy!.y - save!.y)).toBeLessThan(2);
  // 화면 안에 다 들어온다
  const box = await menu.boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test("내보내기 메뉴는 바깥을 누르면 닫힌다", async ({ page }) => {
  const menu = page.getByRole("menu");
  await openExport(page);
  await expect(menu).toBeVisible();

  await page.locator("header").first().click({ position: { x: 8, y: 8 } });
  await expect(menu).toHaveCount(0);
});

/**
 * 기준선. 델타 계산은 단위 테스트가 촘촘히 본다 — 여기서는 **잡은 것이 화면에 나타나고
 * 뒤에 달라진 것이 잡히는가**만 본다.
 */
test("기준 계획을 잡으면 기준 대비가 머리와 표에 나타난다", async ({ page }) => {
  await expect(page.getByText(/기준 대비/)).toHaveCount(0);

  await fileMenu(page);
  await page.getByRole("menuitem", { name: /^기준 계획/ }).click();
  await page.getByLabel("기준 계획 이름").fill("계약 시점");
  await page.getByRole("button", { name: /지금 계획을 기준 계획으로/ }).click();

  // 막 잡았으니 종료는 그대로다
  await expect(page.getByText(/기준 대비/).first()).toBeVisible();

  await go(page, "표");
  await expect(page.getByRole("columnheader", { name: "기준 착수" })).toBeVisible();
  await expect(page.getByText("계약 시점")).toBeVisible();
  await expect(page.getByText(/밀림 0 · 당김 0 · 추가 0 · 빠짐 0/)).toBeVisible();

  // 기준선 뒤에 들어온 활동은 `추가`로 잡힌다
  await go(page, "흐름도");
  await page.getByRole("button", { name: "+ 활동" }).click();
  await go(page, "표");
  await expect(page.getByText(/추가 1/)).toBeVisible();
});

test("기준 계획을 잡으면 요약 HTML 에도 실린다", async ({ page }) => {
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /^기준 계획/ }).click();
  await page.getByRole("button", { name: /지금 계획을 기준 계획으로/ }).click();

  await openExport(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /요약 HTML 저장/ }).click(),
  ]);

  const html = await readFile((await download.path())!, "utf8");
  expect(html).toContain("기준 계획 대비");
  expect(html).toContain("기준 계획과 달라진 활동이 없습니다");
});

/**
 * 현황판은 **읽기 전용**이다. 단위 테스트는 숫자가 맞는다는 것까지만 말해 준다 — 파일 하나가 깨져도
 * 나머지가 표에 오르는가, 행을 누르면 정말 그 파일이 열리는가, 편집 손잡이가 정말 없는가는 화면에서만 보인다.
 */
test("현황판 — 여러 파일을 한 표에 놓고, 깨진 파일은 한 줄로 말하고, 행을 누르면 그 파일을 연다", async ({ page }) => {
  await go(page, "현황판");
  await expect(page.getByText(/읽기만 하고/)).toBeVisible();

  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "파일 여러 개 고르기" }).click(),
  ]);
  expect(chooser.isMultiple()).toBe(true);
  await chooser.setFiles(BOARD_FIXTURES);

  const table = page.getByRole("table", { name: "현황판" });
  await expect(table).toBeVisible();
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(3);

  // 기본은 급한 순 — 지연이 있는 B 가 맨 위, 깨진 파일은 맨 뒤
  await expect(rows.nth(0)).toContainText("설비 B — 지연");
  await expect(rows.nth(0)).toContainText("+5일"); // 기준 계획 대비 — 기준선의 5일이 지금 10일
  await expect(rows.nth(0)).toContainText("일 지남"); // 다음 착수 기한을 넘겼다
  await expect(rows.nth(1)).toContainText("설비 C — 조용");
  await expect(rows.nth(2)).toContainText("board-broken.cairn");
  await expect(rows.nth(2).getByRole("alert")).toContainText("못 읽음");
  await expect(page.getByText(/못 읽음 1/)).toBeVisible();

  // 열 머리를 누르면 그 열로 정렬된다 — 이름순이면 C 가 B 뒤에 온다는 것은 같지만 종료 예정 내림차순이면 C 가 앞
  await page.getByRole("button", { name: /^종료 예정/ }).click(); // asc
  await page.getByRole("button", { name: /^종료 예정/ }).click(); // desc
  await expect(rows.nth(0)).toContainText("설비 C — 조용");
  await expect(rows.nth(2)).toContainText("board-broken.cairn"); // 오류는 여전히 맨 뒤

  // 편집 손잡이가 없다 — 현황판에 "+ 활동" 이 있으면 1 파일 = 1 프로젝트가 깨진 것
  await expect(page.getByRole("button", { name: "+ 활동" })).toHaveCount(0);

  // 행을 누르면 그 파일이 열리고 오늘 화면으로 간다
  await rows.filter({ hasText: "설비 B — 지연" }).click();
  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("설비 B — 지연");
  await expect(tab(page, "오늘")).toHaveAttribute("aria-selected", "true");

  // 돌아오면 같은 곳을 다시 읽고, 열려 있는 파일을 표시한다
  await go(page, "현황판");
  await expect(rows).toHaveCount(3);
  await expect(table.getByText("열려 있음")).toBeVisible();
});

/**
 * 바깥에서 바뀐 파일(에이전트·CLI·편집기). 앱은 파일을 감시하지 않고 **창이 포커스될 때와 저장 직전에** 디스크를
 * 견준다 — 그 판정은 단위 테스트(`core/external`)가 맡고, 여기서는 **자동 저장이 남의 변경을 덮어쓰지 않는가**와
 * 묻는 띠가 실제로 뜨고 두 버튼이 각자 약속한 일을 하는가만 본다.
 *
 * File System Access 핸들을 가짜로 끼운다 — `getFile()` 이 `window.__disk` 를 읽고 `createWritable()` 이 거기 쓴다.
 * 그래서 "디스크"를 테스트가 마음대로 바꿀 수 있다. 데스크톱은 같은 App 코드가 Tauri 어댑터로 읽을 뿐이다.
 */
test("바깥에서 바뀐 파일 — 편집이 없으면 다시 읽고, 있으면 묻고, 답하기 전엔 저장하지 않는다", async ({ page }) => {
  const original = await readFile(fileURLToPath(new URL("./fixtures/board-quiet.cairn", import.meta.url)), "utf8");
  await page.addInitScript((text: string) => {
    const w = window as unknown as Record<string, unknown>;
    w.__disk = { text };
    const disk = w.__disk as { text: string };
    w.showOpenFilePicker = async () => [
      {
        name: "외부.cairn",
        getFile: async () => new File([disk.text], "외부.cairn", { type: "application/json" }),
        createWritable: async () => ({
          write: async (data: string | Blob) => {
            disk.text = typeof data === "string" ? data : await data.text();
          },
          close: async () => {},
        }),
      },
    ];
  }, original);
  await page.goto("/");
  const disk = () => page.evaluate(() => (window as unknown as { __disk: { text: string } }).__disk.text);
  const setDisk = (text: string) => page.evaluate((t) => ((window as unknown as { __disk: { text: string } }).__disk.text = t), text);
  const focus = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const renamed = (name: string) => JSON.stringify({ ...JSON.parse(original), project: { ...JSON.parse(original).project, name } }, null, 2);

  await fileMenu(page).then(() => page.getByRole("menuitem", { name: /^열기/ }).click());
  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("설비 C — 조용");

  // 1. 편집이 없으면 포커스에서 그냥 바꿔 끼운다
  await setDisk(renamed("에이전트가 고침 1"));
  await focus();
  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("에이전트가 고침 1");
  await expect(page.getByText(/바깥에서 바뀌어 다시 읽었다/)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);

  // 2. 편집이 있으면 묻는다 — 그리고 자동 저장(2초)이 답하기 전에 덮어쓰지 않는다
  await setDisk(renamed("에이전트가 고침 2"));
  await page.getByLabel("프로젝트 코드").fill("MINE-1");
  await page.getByLabel("프로젝트 코드").press("Enter");
  await expect(page.getByText("● 저장 안 됨")).toBeVisible();
  await focus();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("바깥에서 바뀌었습니다");
  await expect(alert.getByRole("button", { name: "디스크 내용으로 다시 읽기" })).toBeVisible();
  await page.waitForTimeout(2_600);
  expect(JSON.parse(await disk()).project.name, "묻는 동안 자동 저장이 덮어썼다").toBe("에이전트가 고침 2");
  expect(JSON.parse(await disk()).project.code).toBe("EQ-C");

  // 디스크 쪽을 받아들이면 내 편집(코드)은 버려진다
  await alert.getByRole("button", { name: "디스크 내용으로 다시 읽기" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByLabel("프로젝트 이름")).toHaveValue("에이전트가 고침 2");
  await expect(page.getByLabel("프로젝트 코드")).toHaveValue("EQ-C");
  await expect(page.getByText("● 저장 안 됨")).toHaveCount(0);

  // 3. 내 편집으로 덮어쓰기 — 디스크가 내 것이 된다
  await setDisk(renamed("에이전트가 고침 3"));
  await page.getByLabel("프로젝트 코드").fill("MINE-2");
  await page.getByLabel("프로젝트 코드").press("Enter");
  await expect(page.getByText("● 저장 안 됨")).toBeVisible();
  await focus();
  await expect(page.getByRole("alert")).toContainText("바깥에서 바뀌었습니다");
  await page.getByRole("alert").getByRole("button", { name: "내 편집으로 덮어쓰기" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect.poll(async () => JSON.parse(await disk()).project.code as string).toBe("MINE-2");
  expect(JSON.parse(await disk()).project.name).toBe("에이전트가 고침 2");

  // 4. 읽히지 않는 내용(반쯤 쓴 파일)도 조용히 덮어쓰지 않는다 — 받아들일 수는 없으니 버튼은 하나
  await setDisk("{ 반쯤 쓴");
  await focus();
  await expect(page.getByRole("alert")).toContainText("읽을 수 없습니다");
  await expect(page.getByRole("alert").getByRole("button", { name: "디스크 내용으로 다시 읽기" })).toHaveCount(0);
  await page.getByLabel("프로젝트 코드").fill("MINE-3");
  await page.getByLabel("프로젝트 코드").press("Enter");
  await page.waitForTimeout(2_600);
  expect(await disk(), "읽히지 않는 파일을 자동 저장이 덮어썼다").toBe("{ 반쯤 쓴");
  await page.getByRole("alert").getByRole("button", { name: "내 편집으로 덮어쓰기" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  // 띠는 바로 사라지고 쓰기는 그 뒤에 끝난다 — 디스크가 내 것이 될 때까지 기다린다
  await expect
    .poll(async () => {
      try {
        return JSON.parse(await disk()).project.code as string;
      } catch {
        return null;
      }
    })
    .toBe("MINE-3");
});

/**
 * 처음 연 사람. 예시는 오늘 기준으로 밀려 있어 "지연"이 줄줄이 붙지 않고, 세 걸음 안내가 보이며,
 * 새 프로젝트를 만들면 다음 할 일(미정 정하기)이 있는 점검 탭에서 시작한다.
 */
test("처음 연 사람 — 예시는 지연 없이, 안내가 보이고, 새 프로젝트는 점검에서 시작한다", async ({ page }) => {
  await page.goto("/");
  await expect(tab(page, "오늘")).toHaveAttribute("aria-selected", "true");
  const guide = page.getByRole("note");
  await expect(guide).toContainText("지금 보는 것은 예시입니다");
  await expect(page.getByText(/착수 기한을 넘겼다/)).toHaveCount(0);

  await page.getByRole("button", { name: "새 프로젝트" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByPlaceholder("예: B라인 검사기 도입").fill("D라인 검사기");
  await dialog.getByRole("button", { name: "만들기" }).click();
  await expect(tab(page, "점검")).toHaveAttribute("aria-selected", "true");
  await expect(guide).toHaveCount(0);
  await expect(page.getByText(/먼저 미정 항목을/)).toBeVisible();
});

test("저장 안 한 편집이 있으면 떠나기 전에 묻는다", async ({ page }) => {
  await page.getByRole("button", { name: "+ 활동" }).click();
  const asked = page.waitForEvent("dialog");
  void page.close({ runBeforeUnload: true });
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();
});

test("일정 표를 CSV 로 내보낸다 — 엑셀용 BOM, 표와 같은 행 수", async ({ page }) => {
  await fileMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: /엑셀용 표/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-일정표-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  const lines = csv.slice(1).trimEnd().split(/\r\n/);
  expect(lines[0]).toMatch(/^단계,활동,결정,/);
  await go(page, "표");
  await expect(page.locator("table tbody tr").first()).toBeVisible();
  expect(lines.length - 1).toBe(await page.locator("table").first().locator("tbody tr").count());
});

/**
 * 시간 축 화면의 이동(v0.18) — 흐름도와 일정표가 같은 훅(`view/flow/viewport`)을 쓴다. 일정표는 줄 전체가
 * 고르기 영역이라 "끌면 밀고, 그냥 누르면 고른다"가 갈라져야 한다.
 */
test("일정표도 Ctrl+휠로 확대하고, 배경을 끌어 밀고, 그냥 누르면 줄을 고른다", async ({ page }) => {
  await go(page, "일정표");
  const scroller = page.getByRole("region", { name: "일정표" });
  const pos = () => scroller.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }));

  const box = (await scroller.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -300);
  await page.keyboard.up("Control");
  await expect(page.getByRole("group", { name: "축척" })).toContainText("%");

  const before = await pos();
  await page.mouse.move(box.x + box.width - 60, box.y + box.height - 40);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 260, box.y + box.height - 40, { steps: 6 });
  await page.mouse.up();
  expect((await pos()).left, "끌었는데 화면이 밀리지 않았다").toBeGreaterThan(before.left + 150);
  // 끈 뒤의 click 이 줄 고르기로 새면 끌 때마다 인스펙터가 바뀐다
  await expect(page.locator("aside")).not.toContainText("내가 정하는 것");

  await page.getByText("기술 검토·업체 선정").first().click();
  await expect(page.locator("aside input").first()).toHaveValue("기술 검토·업체 선정");
});

test("흐름도의 짧은 활동은 이름을 바깥에 다 쓴다 — 노드 안에서 잘리지 않는다", async ({ page }) => {
  await go(page, "흐름도");
  const node = page.locator('[data-activity-id][aria-label^="기술 검토·업체 선정"]');
  await expect(node.locator("text").first()).toHaveText("기술 검토·업체 선정");
});

test("연결 관계는 실제 이름이 든 문장으로 보이고, SF 는 새로 고르지 않는다 (이슈 #4)", async ({ page }) => {
  await go(page, "흐름도");
  // 예시의 요구사항 정의 → 사양서 작성, 시작해야 시작 +5(fixtures/example)
  await select(page, "사양서 작성");
  await page.locator("aside").getByRole("button", { name: /시작해야 시작/ }).click();
  await expect(page.getByTestId("link-sentence")).toHaveText(
    "‘요구사항 정의’가 시작하고 5일 뒤에야 ‘사양서 작성’을 시작할 수 있습니다",
  );
  // SF 는 새로 고르는 목록에 없다
  await expect(page.locator("aside").getByRole("button", { name: "시작해야 끝남" })).toHaveCount(0);
  // 끝나야 끝남으로 바꾸면 문장도 따라 바뀐다
  await page.locator("aside").getByRole("button", { name: "끝나야 끝남", exact: true }).click();
  await expect(page.getByTestId("link-sentence")).toHaveText(
    "‘요구사항 정의’가 끝나고 5일 뒤에야 ‘사양서 작성’을 끝낼 수 있습니다",
  );
});
test("엑셀 WBS(xlsx)로 내보낸다 — 표와 같은 활동 수, 엑셀이 여는 zip (이슈 #3)", async ({ page }) => {
  await fileMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: /엑셀 WBS/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-WBS-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const files = unzipStored(new Uint8Array(await readFile((await download.path())!)));
  const sheet = new TextDecoder().decode(files.get("xl/worksheets/sheet1.xml"));
  // 활동 행은 A열 WBS 번호가 `단계.순번` — 표 탭의 행 수와 같다(2행의 `2026.7` 같은 달 이름은 A열이 아니다)
  const activityRows = sheet.match(/<c r="A\d+"[^>]*t="inlineStr"><is><t xml:space="preserve">\d+\.\d+<\/t><\/is>/g) ?? [];
  await go(page, "표");
  await expect(page.locator("table tbody tr").first()).toBeVisible();
  expect(activityRows.length).toBe(await page.locator("table").first().locator("tbody tr").count());
});
test("Ctrl+휠을 한 프레임에 여러 번 굴려도 굴린 만큼 확대된다 — 옛 배율에서 계산돼 버려지지 않는다", async ({ page }) => {
  await go(page, "흐름도");
  const ratio = await page.evaluate(async () => {
    const svg = document.querySelector('svg[aria-label^="프로젝트"]')!;
    const el = svg.closest('div[style*="overflow: auto"]') as HTMLElement;
    const rect = el.getBoundingClientRect();
    const w0 = Number(svg.getAttribute("width"));
    // 고해상도 휠·터치패드처럼 한 프레임에 8번 × 5 프레임(합계 deltaY −1000 — 한계까지 가고도 남는다)
    for (let f = 0; f < 5; f++) {
      for (let k = 0; k < 8; k++) {
        el.dispatchEvent(new WheelEvent("wheel", { deltaY: -25, ctrlKey: true, clientX: rect.left + 700, clientY: rect.top + 300, bubbles: true, cancelable: true }));
      }
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    }
    return Number(document.querySelector('svg[aria-label^="프로젝트"]')!.getAttribute("width")) / w0;
  });
  // 주(8px/일) → 상한 32px/일 = 약 4배. 예전엔 이벤트마다 옛 배율에서 계산돼 1.2배에 그쳤다
  expect(ratio).toBeGreaterThan(3.5);
});
test("일정표 그림 — PNG 로 저장되고, 클립보드에도 그림으로 들어간다", async ({ page, context }) => {
  // 저장: PNG 서명 + 2배 해상도
  await fileMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: /일정표 그림 저장/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-일정표-\d{4}-\d{2}-\d{2}\.png$/);
  const png = await readFile((await download.path())!);
  expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  expect(width).toBeGreaterThan(1500); // 그림 폭 × 2
  expect(height).toBeGreaterThan(800);
  if (process.env.CAIRN_SHOT_DIR) await download.saveAs(`${process.env.CAIRN_SHOT_DIR}/gantt.png`);

  // 복사: 클립보드에서 다시 읽으면 image/png
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await fileMenu(page);
  await page.getByRole("menuitem", { name: /일정표 그림 복사/ }).click();
  await expect(page.getByText(/그림을 복사했습니다/)).toBeVisible();
  const types = await page.evaluate(async () => (await navigator.clipboard.read()).flatMap((i) => [...i.types]));
  expect(types).toContain("image/png");
});
test("흐름도 그림 — 단계 이름 칸을 붙여 전체 기간을 한 장에, 찍고 나면 보던 화면으로 돌아온다", async ({ page }) => {
  await go(page, "오늘");
  await fileMenu(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: /흐름도 그림 저장/ }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-흐름도-\d{4}-\d{2}-\d{2}\.png$/);
  const png = await readFile((await download.path())!);
  expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  const width = png.readUInt32BE(16);
  // 전체 기간 ≈ 2000px + 단계 칸, 2배 해상도. 화면 배율(주)로 찍던 예전보다 넓고, 1만 px 로 폭주하지 않는다
  expect(width).toBeGreaterThan(3000);
  expect(width).toBeLessThan(6000);
  if (process.env.CAIRN_SHOT_DIR) await download.saveAs(`${process.env.CAIRN_SHOT_DIR}/flow.png`);
  await expect(tab(page, "오늘")).toHaveAttribute("aria-selected", "true");
});
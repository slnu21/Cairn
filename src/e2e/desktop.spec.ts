/**
 * 데스크톱 e2e. **브라우저가 탈 수 없는 경로만** 본다 — Tauri 커맨드 경계.
 *
 * WebView2 는 `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` 로 원격 디버깅 포트를 열 수 있다.
 * 그래서 Playwright 가 CDP 로 붙는다 — Tauri 쪽에 의존성이 늘지 않는다.
 *
 * 화면 동작(오류가 보이는지 등)은 `browser.spec.ts` 가 맡는다. 여기서 또 하면 두 벌이 된다.
 *
 * **자동화하지 못하는 것 세 가지** — 전부 OS 로 넘어가는 일이라 원리상 붙을 자리가 없다.
 * 1. 파일 대화상자(`pickAnyFile`) — 네이티브 창이라 CDP 가 닿지 않는다
 * 2. "기본 프로그램으로 실제로 뜬다" — `explorer.exe` 에 넘긴 뒤는 OS 의 일이고,
 *    테스트가 남의 화면에 창을 띄우게 두는 것도 곤란하다
 * 3. 인쇄 대화상자가 뜨고 종이에 무엇이 찍히는지 — WebView2 의 네이티브 창이다
 * 그래서 여기서는 **거절 계약**(없는 경로)과 **인쇄하러 가는 문서**만 자동으로 못 박는다.
 * 실제로 열리는지·찍히는지는 릴리스 전 수동 확인 항목이다.
 */

import { chromium, expect, test, type Browser, type Page } from "@playwright/test";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { exampleDoc } from "../app/core/example";
import { todayLocal } from "../app/core/date";
import { serializeDoc } from "../app/io/serialize";
import { printed, watchPrint } from "./printProbe";

const HERE = dirname(fileURLToPath(import.meta.url));
const CDP_PORT = 9333;

/** target 디렉터리는 머신마다 다르다(D: 로 뺀다 — docs/pitfalls.md). pack-zip.ps1 과 같은 규칙. */
function findExe(): string | null {
  if (process.env.CAIRN_EXE) return existsSync(process.env.CAIRN_EXE) ? process.env.CAIRN_EXE : null;
  const root = resolve(HERE, "..");
  const config = join(root, "src-tauri", ".cargo", "config.toml");
  let targetDir = join(root, "src-tauri", "target");
  if (existsSync(config)) {
    const m = /^\s*target-dir\s*=\s*"(.+)"/m.exec(readFileSync(config, "utf8"));
    if (m) targetDir = m[1];
  }
  const exe = join(targetDir, "release", "Cairn.exe");
  return existsSync(exe) ? exe : null;
}

const EXE = findExe();

test.describe("데스크톱 (Tauri 경계)", () => {
  test.skip(
    EXE === null,
    "빌드된 Cairn.exe 가 없다 — `npm run tauri build` 뒤에 다시 돌릴 것",
  );

  let app: ChildProcess;
  let browser: Browser;
  let page: Page;

  test.beforeAll(async () => {
    app = spawn(EXE!, [], {
      env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${CDP_PORT}` },
      stdio: "ignore",
    });

    // WebView2 가 포트를 열 때까지 기다린다. 붙지 못하면 그대로 실패해야 한다.
    const deadline = Date.now() + 20_000;
    for (;;) {
      try {
        browser = await chromium.connectOverCDP(`http://localhost:${CDP_PORT}`);
        break;
      } catch (e) {
        if (Date.now() > deadline) throw e;
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    page = browser.contexts()[0].pages()[0];
    await page.waitForLoadState("domcontentloaded");
  });

  test.afterAll(async () => {
    await browser?.close();
    app?.kill();
  });

  test("앱이 뜨고 Tauri 런타임 위에서 돈다", async () => {
    await expect(page.getByRole("tab", { name: /계획/ })).toBeVisible();
    // 브라우저 모드와 데스크톱 모드를 가르는 바로 그 판정
    expect(await page.evaluate(() => "__TAURI_INTERNALS__" in window)).toBe(true);
    // 파일 이름·실행 환경은 ⋯ 메뉴 머리에 있다(2026-11-27 — 머리를 두 줄로 줄이며 옮김)
    await page.getByRole("button", { name: "파일 메뉴" }).click();
    await expect(page.getByText(/· 데스크톱$/)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  test("open_path 는 없는 경로를 열기 전에 거절한다", async () => {
    // v0.7·v0.8 두 번 연속 확인 못 하고 나갔던 자리다. 이제 여기서 막힌다.
    const error = await page.evaluate(async () => {
      const invoke = (window as unknown as { __TAURI_INTERNALS__: { invoke: (c: string, a: unknown) => Promise<unknown> } })
        .__TAURI_INTERNALS__.invoke;
      try {
        await invoke("open_path", { path: "C:\\없는폴더\\없는파일.pdf" });
        return null;
      } catch (e) {
        return String(e);
      }
    });
    expect(error, "없는 경로인데 조용히 성공했다").not.toBeNull();
    expect(error).toMatch(/찾을 수 없다/);
  });

  test("파일 링크를 걸 수 있는 환경으로 인식한다", async () => {
    // 브라우저는 false 라 안내만 뜬다. 데스크톱에서 이게 false 면 기능이 통째로 죽는다.
    await page.getByRole("tab", { name: /계획/ }).click();
    await page.getByRole("button", { name: "+ 활동 추가" }).click();
    await page.locator("aside summary", { hasText: "파일" }).first().click();
    await expect(page.getByRole("button", { name: /파일 걸기/ })).toBeVisible();
    await page.keyboard.press("Control+z");
  });

  test("write_binary_file 은 바이트를 그대로 쓴다 — 내보낸 PNG 가 열려야 한다", async () => {
    // 브라우저는 Blob 으로 내려받으므로 이 경로를 타지 않는다. 데스크톱에서 여기가 깨지면
    // 파일은 만들어지는데 열리지 않는 PNG 가 나온다 — 열어 보기 전까지 티가 안 난다.
    const dir = mkdtempSync(join(tmpdir(), "cairn-e2e-"));
    const target = join(dir, "내보내기 확인.png");
    try {
      const error = await page.evaluate(async (path) => {
        const invoke = (
          window as unknown as {
            __TAURI_INTERNALS__: { invoke: (c: string, a: unknown) => Promise<unknown> };
          }
        ).__TAURI_INTERNALS__.invoke;
        const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 254, 255]);
        try {
          await invoke("write_binary_file", { path, contents: bytes });
          return null;
        } catch (e) {
          return String(e);
        }
      }, target);

      expect(error, "바이너리 저장이 던졌다").toBeNull();
      expect(existsSync(target), "파일이 만들어지지 않았다").toBe(true);
      // 문자열로 통과시키면 여기서 0x89·0xFE 가 U+FFFD 로 바뀌어 길이부터 어긋난다
      expect([...readFileSync(target)]).toEqual([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 254, 255,
      ]);
      // 내보낸 파일은 원본이 아니라 산출물이다. `.bak` 을 남기지 않는다
      expect(existsSync(`${target}.bak1`)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  /**
   * 현황판의 "폴더 지정"은 셸이 나열한다(`list_files`). 브라우저는 폴더를 못 고르니 이 경로를 타지 않는다 —
   * 여기가 틀리면 `.bak` 이 프로젝트로 올라오거나 하위 폴더의 파일이 조용히 빠진다.
   */
  test("list_files 는 폴더 바로 아래의 확장자 맞는 파일만 이름순으로 준다", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cairn-e2e-board-"));
    try {
      mkdirSync(join(dir, "sub"));
      for (const name of ["b.cairn", "a.cairn", "a.cairn.bak1", "note.txt", "C.CAIRN", join("sub", "d.cairn")]) {
        writeFileSync(join(dir, name), "{}");
      }
      const result = await page.evaluate(async (dir) => {
        const invoke = (
          window as unknown as {
            __TAURI_INTERNALS__: { invoke: (c: string, a: unknown) => Promise<unknown> };
          }
        ).__TAURI_INTERNALS__.invoke;
        const listed = (await invoke("list_files", { dir, extension: "cairn" })) as string[];
        let rejected: string | null = null;
        try {
          await invoke("list_files", { dir: `${dir}\\note.txt`, extension: "cairn" });
        } catch (e) {
          rejected = String(e);
        }
        return { listed, rejected };
      }, dir);
      expect(result.listed.map((p) => p.split(/[\\/]/).pop())).toEqual(["a.cairn", "b.cairn", "C.CAIRN"]);
      // 전체 경로로 돌려준다 — 그대로 read_text_file 에 넣을 수 있어야 한다
      for (const p of result.listed) expect(existsSync(p), p).toBe(true);
      expect(result.rejected, "파일을 폴더라며 받아들였다").toMatch(/폴더가 아니다/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  /**
   * 앱 데이터(최근 목록·템플릿 보관함)는 앱 데이터 폴더의 파일이다. 브라우저는 localStorage 라 이 경로를
   * 타지 않는다 — 여기가 깨지면 보관함이 데스크톱에서만 조용히 비어 있다. 이름 검증(경로 탈출 거절)도 본다.
   */
  test("read_app_data / write_app_data 는 이름으로 왕복하고, 경로가 섞인 이름은 거절한다", async () => {
    const result = await page.evaluate(async () => {
      const invoke = (
        window as unknown as {
          __TAURI_INTERNALS__: { invoke: (c: string, a: unknown) => Promise<unknown> };
        }
      ).__TAURI_INTERNALS__.invoke;
      const name = "e2e-probe.json";
      const payload = JSON.stringify({ at: Date.now() });
      await invoke("write_app_data", { name, contents: payload });
      const back = await invoke("read_app_data", { name });
      const missing = await invoke("read_app_data", { name: "e2e-never-written.json" });
      let rejected: string | null = null;
      try {
        await invoke("write_app_data", { name: "../escape.json", contents: "x" });
      } catch (e) {
        rejected = String(e);
      }
      return { back, payload, missing, rejected };
    });
    expect(result.back).toBe(result.payload);
    expect(result.missing).toBeNull();
    expect(result.rejected, "경로가 섞인 이름을 받아들였다").toMatch(/잘못됐다/);
  });

  /**
   * **사용자가 빈 장을 받은 자리가 여기다.** 엔진은 브라우저와 같지만 실제로 인쇄하는 곳은
   * WebView2 이고, v0.7·v0.8 의 교훈대로 확인하지 않은 자리에서 버그가 난다. 대화상자는
   * 네이티브라 못 보므로 **어느 문서로 인쇄하러 가는지**까지 본다.
   */
  test("요약 인쇄는 빈 문서가 아니라 요약을 인쇄한다", async () => {
    // 릴리스 exe 는 내보내기를 숨긴다(`view/features.ts`). 이 테스트가 보는 것은 **배포되는
    // 물건**이므로 플래그를 켜서 다시 빌드하지 않고, 숨겨져 있으면 그 사실을 적고 건너뛴다.
    // 브라우저 쪽 같은 테스트가 플래그를 켜고 계속 지킨다.
    await page.getByRole("button", { name: "파일 메뉴" }).click();
    const exportButton = page.getByRole("menuitem", { name: /^내보내기/ });
    test.skip(
      (await exportButton.count()) === 0,
      "내보내기가 숨겨진 빌드다 (VITE_CAIRN_EXPORT 없음) — 브라우저 e2e 가 대신 본다",
    );

    // 바꿔치기하지 않으면 남의 화면에 인쇄 대화상자가 떠서 테스트가 멈춘다
    await watchPrint(page);

    await exportButton.click();
    await page.getByRole("button", { name: /요약 인쇄/ }).click();
    const prints = await printed(page);

    expect(prints).toHaveLength(1);
    expect(prints[0].href, "초기 빈 문서를 인쇄했다").not.toBe("about:blank");
    expect(prints[0].text).toContain("A라인 비전검사기 도입");
    // 라벨은 버전마다 바뀔 수 있다(미결정 → 미정). 절 제목으로 점검 표가 실렸는지만 본다
    expect(prints[0].text).toContain("점검");
  });
});

/**
 * 창의 시작과 끝(v0.18). Store 판을 막던 두 가지다 — 둘 다 셸과 OS 사이의 일이라 브라우저 e2e 가 볼 수 없다.
 * 1. 한 번도 저장하지 않은 문서는 창을 닫을 때 묻는다(전에는 조용히 사라졌다). 경로가 있으면 묻지 않고 저장하고 닫는다.
 * 2. `.cairn` 을 실행 인자로 주면 그 파일이 열린다(탐색기 더블클릭·MSIX 파일 연결이 이 길로 온다).
 *
 * 창 닫기는 `taskkill`(강제 아님)로 보낸다 — 제목 표시줄의 ✕ 와 같은 `WM_CLOSE` 라 셸의 닫기 요청을 그대로 탄다.
 * 앱마다 따로 띄운다(포트도 따로) — 앞 시험이 창을 닫아 버리기 때문이다.
 */
test.describe("데스크톱 — 창 닫기와 실행 인자", () => {
  test.skip(EXE === null, "빌드된 Cairn.exe 가 없다 — `npm run tauri build` 뒤에 다시 돌릴 것");

  interface Running {
    app: ChildProcess;
    browser: Browser;
    page: Page;
    exited: Promise<number | null>;
  }
  const running: Running[] = [];

  async function launch(args: string[], port: number): Promise<Running> {
    const app = spawn(EXE!, args, {
      env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` },
      stdio: "ignore",
    });
    const exited = new Promise<number | null>((done) => app.once("exit", (code) => done(code)));
    const deadline = Date.now() + 20_000;
    let browser: Browser;
    for (;;) {
      try {
        browser = await chromium.connectOverCDP(`http://localhost:${port}`);
        break;
      } catch (e) {
        if (Date.now() > deadline) throw e;
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    const page = browser.contexts()[0].pages()[0];
    await page.waitForLoadState("domcontentloaded");
    const run = { app, browser, page, exited };
    running.push(run);
    return run;
  }

  /** ✕ 를 누른 것과 같다. 창이 닫기를 막으면 프로세스는 그대로 남는다. */
  function requestClose(run: Running) {
    execFileSync("taskkill", ["/PID", String(run.app.pid)], { stdio: "ignore" });
  }

  async function exitsWithin(run: Running, ms: number): Promise<boolean> {
    return Promise.race([run.exited.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), ms))]);
  }

  test.afterEach(async () => {
    for (const run of running.splice(0)) {
      await run.browser.close().catch(() => {});
      if (run.app.exitCode === null) run.app.kill();
    }
  });

  test("저장하지 않은 문서는 닫을 때 묻고, 취소하면 남고, 버리면 닫힌다", async () => {
    const run = await launch([], 9334);
    const { page } = run;
    await page.getByRole("tab", { name: /계획/ }).click();
    await page.getByRole("button", { name: "+ 활동 추가" }).click(); // 예시를 고쳤다 — 저장할 곳이 없다

    requestClose(run);
    const dialog = page.getByRole("alertdialog", { name: "닫기 전에" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("저장한 적이 없습니다");
    expect(await exitsWithin(run, 1000), "묻는 동안 창이 닫혔다").toBe(false);

    await dialog.getByRole("button", { name: "취소" }).click();
    await expect(dialog).toBeHidden();
    expect(run.app.exitCode, "취소했는데 닫혔다").toBeNull();

    requestClose(run);
    await dialog.getByRole("button", { name: "저장하지 않고 닫기" }).click();
    expect(await exitsWithin(run, 10_000), "버리고 닫기를 눌렀는데 창이 남았다").toBe(true);
  });

  test("실행 인자로 준 .cairn 이 열리고, 고친 뒤 닫으면 묻지 않고 저장하고 닫힌다", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cairn-e2e-launch-"));
    const file = join(dir, "실행 인자 확인.cairn");
    const base = exampleDoc(todayLocal());
    const doc = { ...base, project: { ...base.project, name: "실행 인자로 연 프로젝트" } };
    writeFileSync(file, serializeDoc(doc), "utf8");
    try {
      const run = await launch([file], 9335);
      const { page } = run;
      await expect(page.getByRole("textbox", { name: "프로젝트 이름" })).toHaveValue("실행 인자로 연 프로젝트");

      await page.getByRole("tab", { name: /계획/ }).click();
      await page.getByRole("button", { name: "+ 활동 추가" }).click();
      // 자동 저장(2초)을 기다리지 않고 바로 닫는다 — 그 2초 사이의 편집이 사라지면 안 된다
      requestClose(run);
      expect(await exitsWithin(run, 10_000), "경로가 있는 문서인데 닫히지 않았다(물었거나 막혔다)").toBe(true);

      const saved = JSON.parse(readFileSync(file, "utf8")) as { activities: unknown[] };
      expect(saved.activities.length, "닫기 직전의 편집이 저장되지 않았다").toBe(doc.activities.length + 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

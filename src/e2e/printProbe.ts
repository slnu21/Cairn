/**
 * 인쇄가 **어느 문서로 가는지** 엿본다.
 *
 * 네이티브 인쇄 대화상자는 자동화할 수 없다 — 그래서 대화상자를 띄우는 대신 `print()` 를
 * 바꿔치기해 **그때 인쇄될 문서**만 기록한다. 대화상자가 실제로 뜨고 종이에 무엇이 찍히는지는
 * 여전히 수동 확인이지만, "무엇을 인쇄하러 갔는가"는 여기서 못 박을 수 있다.
 *
 * v0.10·v0.11 은 iframe 의 **초기 `about:blank`** 로 인쇄하러 가서 빈 장을 냈다. 예외도
 * 로그도 없이 빈 것이 인쇄됐으므로, 이 프로브 없이는 초록불이 계속 거짓말을 한다.
 *
 * 브라우저와 데스크톱(WebView2) 둘 다 같은 것을 보므로 한 벌만 둔다.
 */

import type { Page } from "@playwright/test";

export interface Printed {
  /** 인쇄하러 간 문서의 주소. `about:blank` 면 빈 장이 나간 것이다. */
  href: string;
  /** 그 문서의 글자. 비어 있으면 역시 빈 장이다. */
  text: string;
}

/** `print()` 를 바꿔치기한다. **인쇄를 부르기 전에** 걸어야 한다. */
export async function watchPrint(page: Page): Promise<void> {
  await page.evaluate(() => {
    const prints: Printed[] = [];
    (window as unknown as Record<string, unknown>).__prints = prints;

    const proto = Document.prototype as unknown as Record<
      string,
      (...args: unknown[]) => HTMLElement
    >;
    const create = proto.createElement;
    proto.createElement = function (this: Document, ...args: unknown[]): HTMLElement {
      const el = create.apply(this, args);
      if (String(args[0]).toLowerCase() !== "iframe") return el;

      // **앱이 다는 onload 보다 먼저 달아 둔다** — 먼저 등록한 listener 가 먼저 돈다.
      // 그래서 앱이 print() 를 부르는 순간에는 이미 바꿔치기가 끝나 있다.
      el.addEventListener("load", () => {
        const win = (el as HTMLIFrameElement).contentWindow as
          | (Window & { __patched?: boolean })
          | null;
        // 문서가 바뀌면 realm 이 새로 생겨 바꿔치기가 사라진다 — load 마다 다시 건다
        if (!win || win.__patched) return;
        win.__patched = true;
        win.print = () => {
          prints.push({ href: win.location.href, text: win.document.body?.textContent ?? "" });
        };
      });
      return el;
    };
  });
}

/** 인쇄가 한 번이라도 불릴 때까지 기다렸다가 기록을 가져온다. */
export async function printed(page: Page): Promise<Printed[]> {
  const handle = await page.waitForFunction(() => {
    const prints = (window as unknown as { __prints: Printed[] }).__prints;
    return prints.length > 0 ? prints : null;
  });
  return (await handle.jsonValue())!;
}

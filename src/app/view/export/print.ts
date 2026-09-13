/**
 * 요약 한 장을 인쇄한다. **인쇄 대화상자에서 PDF 로 저장하는 것이 곧 PDF 내보내기다** —
 * 브라우저도 WebView2 도 PDF 출력을 이미 들고 있으므로 PDF 라이브러리를 들이지 않는다.
 * 덤으로 사용자가 이미 아는 대화상자를 쓴다.
 *
 * 지금 화면을 인쇄하지 않고 **숨은 iframe 에 요약을 띄워 인쇄한다.** 앱 화면은 인쇄용으로
 * 만든 것이 아니고, 인쇄 CSS 를 앱 전체에 얹으면 화면 코드가 인쇄를 신경 쓰기 시작한다.
 *
 * **iframe 의 `load` 는 두 번 뜬다.** DOM 에 끼우는 순간 생기는 초기 `about:blank` 문서로
 * 한 번, 그다음 `srcdoc` 의 요약으로 한 번이다. 첫 번째에서 인쇄하면 **빈 장이 나온다** —
 * v0.10·v0.11 이 그렇게 나갔다. 그래서 `isPrintable` 로 갈라 요약이 들어온 load 만 인쇄한다.
 */

/** afterprint 를 주지 않는 환경이 있다. 영영 남지 않게 시간도 함께 건다. */
const CLEANUP_MS = 60_000;

/** 끼워 넣는 순간 먼저 뜨는 초기 빈 문서의 주소. */
const INITIAL_BLANK = "about:blank";

/**
 * 이 `load` 가 인쇄할 요약 문서인가.
 *
 * 주소만 보지 않고 **내용이 들어왔는지도 본다** — 빈 문서를 무슨 주소로 부르는지는 엔진의
 * 몫이지만 "몸통이 비었으면 인쇄할 것이 없다"는 어디서나 참이다.
 */
export function isPrintable(href: string, hasContent: boolean): boolean {
  return href !== INITIAL_BLANK && hasContent;
}

export function printHtml(html: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  // 화면 밖으로 보내 눈에만 안 띄게 둔다. `display:none`·`visibility:hidden` 은 인쇄 대상에서
  // 빠질 수 있고, 1px 로 접어 두면 인쇄 레이아웃이 그 폭을 물려받을 수 있다.
  //
  // 크기는 **요약이 쓰는 장 중 가장 넓은 본문 박스**에 맞춘다 — 가로 A4(지도 장)의
  // 297-28 = 269mm. 전지 크기(210×297mm)로 두면 세로 본문(182mm)보다 13% 넓게 배치되어
  // 오른쪽이 잘릴 수 있다(2026-09-13 보고).
  //
  // **세로 폭은 문서가 스스로 지킨다** — `core/export` 의 `@media print { body { max-width:
  // 182mm } }`. 인쇄 틀의 폭과 종이의 폭 중 어느 쪽이 배치에 쓰이는지는 엔진의 몫이라,
  // 둘 다 맞아도 되도록 양쪽에서 막는다. mm 로 적는 이유는 `@page` 와 같은 단위로 묶어
  // 두 값이 따로 흐르지 않게 하기 위해서다.
  frame.style.cssText =
    "position:fixed;left:-10000px;top:0;width:269mm;height:269mm;border:0;pointer-events:none";

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    frame.remove();
  };

  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    // 초기 빈 문서의 load 다 — 요약은 다음 load 로 온다. 여기서 인쇄하면 빈 장이 나온다
    if (!isPrintable(win.location.href, win.document.body?.firstChild != null)) return;

    win.addEventListener("afterprint", cleanup);
    win.focus();
    win.print();
  };

  // **치우기는 load 와 무관하게 걸어 둔다.** 요약이 끝내 들어오지 않으면 위 핸들러는 인쇄도
  // 치우기도 하지 않으므로, 여기서 걸지 않으면 숨은 iframe 이 영영 남는다.
  window.setTimeout(cleanup, CLEANUP_MS);

  document.body.appendChild(frame);
  frame.srcdoc = html;
}

/**
 * 요약 한 장을 인쇄한다. **인쇄 대화상자에서 PDF 로 저장하는 것이 곧 PDF 내보내기다** —
 * 브라우저도 WebView2 도 PDF 출력을 이미 들고 있으므로 PDF 라이브러리를 들이지 않는다.
 * 덤으로 사용자가 이미 아는 대화상자를 쓴다.
 *
 * 지금 화면을 인쇄하지 않고 **숨은 iframe 에 요약을 띄워 인쇄한다.** 앱 화면은 인쇄용으로
 * 만든 것이 아니고, 인쇄 CSS 를 앱 전체에 얹으면 화면 코드가 인쇄를 신경 쓰기 시작한다.
 */

/** afterprint 를 주지 않는 환경이 있다. 영영 남지 않게 시간도 함께 건다. */
const CLEANUP_MS = 60_000;

export function printHtml(html: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  // `visibility: hidden` 이나 `display: none` 은 인쇄 대상에서 빠질 수 있다. 눈에만 안 띄게 둔다.
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0;pointer-events:none";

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
    win.addEventListener("afterprint", cleanup);
    win.focus();
    win.print();
    window.setTimeout(cleanup, CLEANUP_MS);
  };

  document.body.appendChild(frame);
  frame.srcdoc = html;
}

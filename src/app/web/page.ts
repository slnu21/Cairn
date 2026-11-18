// 웹판 페이지 정보 — 정적 사이트(site.ts)가 <html class="web"> 을 붙인다. 데스크톱·개발 서버에서는 없다.

/** 웹판(cairn.ondolworks.com) 페이지에서 도는가 — 베타 배지·소개 링크·?template= 처리에 쓴다. */
export function isWebPage(root: { classList: { contains(c: string): boolean } } | undefined = globalThis.document?.documentElement): boolean {
  return !!root?.classList.contains("web");
}

/**
 * 템플릿 페이지의 "이 템플릿으로 시작"(`/?template=<id>`)을 읽고 주소에서 지운다 — 새로고침해도 대화상자가
 * 다시 뜨지 않게. 모르는 id 면 지우기만 한다.
 */
export function takeTemplateParam(
  loc: { pathname: string; search: string; hash: string },
  replace: (url: string) => void,
  known: (id: string) => boolean,
): string | null {
  const params = new URLSearchParams(loc.search);
  const id = params.get("template");
  if (id === null) return null;
  params.delete("template");
  const rest = params.toString();
  replace(`${loc.pathname}${rest ? `?${rest}` : ""}${loc.hash}`);
  return known(id) ? id : null;
}

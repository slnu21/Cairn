/**
 * SVG 안에서 글자를 자른다.
 *
 * 글자 **수**로 자르면 한글이 일찍 잘린다. 한글은 대략 1em, 라틴·숫자는 그 절반쯤이라
 * 같은 10글자라도 폭이 두 배 차이 난다. 정확한 측정은 브라우저만 할 수 있지만,
 * 노드 이름을 자르는 데는 이 근사로 충분하고 순수 함수라 테스트할 수 있다.
 */

/** 한글·한자·가나·전각 문장부호. 이 범위는 1em 으로 친다. */
const FULL_WIDTH = /[ᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/;
/** 그 밖의 문자 폭. Segoe UI 기준 대략값. */
const HALF_WIDTH_RATIO = 0.56;

export function charWidth(char: string, fontSize: number): number {
  return FULL_WIDTH.test(char) ? fontSize : fontSize * HALF_WIDTH_RATIO;
}

export function textWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const char of text) width += charWidth(char, fontSize);
  return width;
}

/**
 * `maxWidth` 안에 들어가도록 자르고 말줄임표를 붙인다.
 * 자를 자리가 없으면 빈 문자열을 준다 — 말줄임표만 남기는 것보다 낫다.
 */
export function clipText(text: string, maxWidth: number, fontSize: number): string {
  if (maxWidth <= 0) return "";
  if (textWidth(text, fontSize) <= maxWidth) return text;

  const ellipsis = fontSize * 0.8;
  const budget = maxWidth - ellipsis;
  if (budget <= 0) return "";

  let out = "";
  let width = 0;
  for (const char of text) {
    const w = charWidth(char, fontSize);
    if (width + w > budget) break;
    out += char;
    width += w;
  }
  return out ? `${out}…` : "";
}

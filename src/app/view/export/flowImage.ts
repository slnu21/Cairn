/**
 * 흐름도 그림 — 화면의 흐름도 SVG 에 **단계 이름 칸을 붙여** 한 장으로 만든다(2026-11-30).
 *
 * 화면의 단계 거터는 SVG 밖 HTML 이라 예전 PNG 에는 단계 이름이 없었다. 흐름도는 같은 내용을 숨긴
 * `<g data-export-gutter>` 로 SVG 안에도 그려 두고, 여기서 그 그룹을 꺼내 보이게 한 뒤 나머지를
 * 거터 폭만큼 오른쪽으로 민다. **DOM 을 아는 것은 이 파일뿐** — 배율 계산은 `flow/scale.fitPxPerDay`.
 */

import { serializeSvg, svgSize } from "./svgImage";

export interface FlowImage {
  svg: string;
  width: number;
  height: number;
}

export function flowExportSvg(source: SVGSVGElement): FlowImage {
  const { width, height } = svgSize(source);
  const clone = source.cloneNode(true) as SVGSVGElement;
  const gutter = clone.querySelector("[data-export-gutter]");
  const gutterWidth = Number(gutter?.querySelector("rect")?.getAttribute("width") ?? 0);
  gutter?.remove();

  // 화면 전용 속성은 그림에 필요 없다(커서·포인터·접근성 역할)
  clone.removeAttribute("role");
  clone.style.cursor = "";

  const ns = "http://www.w3.org/2000/svg";
  const body = document.createElementNS(ns, "g");
  body.setAttribute("transform", `translate(${gutterWidth},0)`);
  while (clone.firstChild) body.appendChild(clone.firstChild);
  clone.appendChild(body);
  if (gutter) {
    gutter.removeAttribute("display");
    clone.appendChild(gutter);
  }

  const total = width + gutterWidth;
  clone.setAttribute("width", String(total));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", `0 0 ${total} ${height}`);
  // serializeSvg 는 width/height 를 읽는다 — 붙인 칸까지 포함한 크기로
  return { svg: serializeSvg(clone), width: total, height };
}

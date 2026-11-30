/**
 * 화면의 SVG 를 그림으로 바꾼다. **여기만 DOM 을 안다** — `core/export` 는 문자열만 만든다.
 *
 * 앱 전체가 인라인 스타일이라 스타일시트를 긁어 올 필요가 없다. 외부 CSS 를 쓰는 앱이었다면
 * 여기서 규칙을 모아 `<style>` 로 심어야 했을 것이다 — 그게 이 파일이 짧은 이유다.
 */

/** 캔버스가 너무 크면 브라우저가 조용히 빈 그림을 준다. 배율을 여기에 맞춰 깎는다. */
const MAX_PIXELS = 32_000_000;

export function svgSize(svg: SVGSVGElement): { width: number; height: number } {
  const w = Number(svg.getAttribute("width"));
  const h = Number(svg.getAttribute("height"));
  if (w > 0 && h > 0) return { width: w, height: h };
  const box = svg.getBoundingClientRect();
  return { width: Math.max(1, Math.round(box.width)), height: Math.max(1, Math.round(box.height)) };
}

/**
 * 문자열로 만든다. **`viewBox` 를 반드시 붙인다** — 없으면 요약 HTML 안에서 폭에 맞춰
 * 줄어들지 않고 원래 크기 그대로 넘쳐 흐른다.
 */
export function serializeSvg(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svgSize(svg);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  return new XMLSerializer().serializeToString(clone);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("그림으로 바꾸지 못했습니다"));
    image.src = url;
  });
}

/**
 * PNG 바이트를 만든다.
 *
 * 배율을 1보다 크게 두는 이유는 등배로 뽑으면 보고서에 붙였을 때 글자가 뭉개지기 때문이다.
 * 바탕을 흰색으로 깔아 두는 이유는, 투명 PNG 를 어두운 배경의 문서에 붙이면 글자가
 * 사라지기 때문이다 — 내보낸 그림은 우리가 못 보는 곳에서 쓰인다.
 */
export async function svgToPng(svg: SVGSVGElement, scale = 2): Promise<Uint8Array> {
  const { width, height } = svgSize(svg);
  return new Uint8Array(await (await svgTextToPngBlob(serializeSvg(svg), width, height, scale)).arrayBuffer());
}

/**
 * SVG 문자열(`core/ganttSvg` 처럼 화면에 없는 그림) → PNG Blob. 클립보드는 Blob 을, 파일 저장은 바이트를 쓴다.
 */
export async function svgTextToPngBlob(svgText: string, width: number, height: number, scale = 2): Promise<Blob> {
  const capped = Math.min(scale, Math.sqrt(MAX_PIXELS / (width * height)));
  const s = Math.max(1, capped);

  const url = URL.createObjectURL(
    new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * s);
    canvas.height = Math.round(height * s);

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("캔버스를 만들지 못했습니다");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("PNG 로 바꾸지 못했습니다");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

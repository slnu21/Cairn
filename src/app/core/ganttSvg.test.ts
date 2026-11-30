import { describe, expect, it } from "vitest";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { ganttSvg, slotWidth } from "./ganttSvg";
import { planOrder } from "./planOrder";
import { schedule } from "./schedule";
import { wbsSheet, xmlText } from "./xlsx";

const doc = EQUIPMENT_INTRO_DOC;
const TODAY = "2026-11-30";
const result = schedule(doc, { today: TODAY });

describe("일정표 그림 (SVG)", () => {
  it("크기 = 여백 + 왼쪽 열 + 간트 칸 × 칸 수, 행마다 22px", () => {
    const img = ganttSvg(doc, result, { today: TODAY });
    const sheet = wbsSheet(doc, result, { today: TODAY });
    expect(img.width).toBe(16 * 2 + (40 + 230 + 72 + 76 + 76) + sheet.timelineLength * slotWidth(sheet.unit));
    expect(img.height).toBe(16 * 2 + 40 + 20 + 22 + (sheet.rows.length - 3) * 22);
    expect(img.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(img.svg).toContain(`viewBox="0 0 ${img.width} ${img.height}"`);
  });

  it("바깥에서 가져오는 것이 없다 — 주소는 xmlns 하나뿐, 이미지·글꼴 링크 없음", () => {
    const { svg } = ganttSvg(doc, result, { today: TODAY });
    expect(svg.match(/https?:\/\//g)).toEqual(["http://"]);
    expect(svg).not.toMatch(/<image|@import|url\(http/);
  });

  it("태그가 짝을 이룬다 — 그림으로 못 바꾸는 깨진 XML 이 아니다", () => {
    const { svg } = ganttSvg(doc, result, { today: TODAY });
    expect((svg.match(/<text /g) ?? []).length).toBe((svg.match(/<\/text>/g) ?? []).length);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).not.toMatch(/&(?!amp;|lt;|gt;|quot;)/);
  });

  it("제목과 모든 활동 이름(엑셀과 같은 순서)이 들어간다", () => {
    const { svg } = ganttSvg(doc, result, { today: TODAY });
    expect(svg).toContain(xmlText(`${doc.project.name} — WBS`));
    const texts = [...svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
    const names = planOrder(doc, result).map((id) => xmlText(doc.activities.find((a) => a.id === id)!.name));
    const shown = names.filter((n) => texts.includes(n));
    // 230px 열에 다 들어가는 이름은 그대로, 순서도 그대로
    expect(shown.length).toBe(names.length);
    expect(shown.map((n) => texts.indexOf(n))).toEqual([...shown.map((n) => texts.indexOf(n))].sort((a, b) => a - b));
  });

  it("막대는 단계 색, 오늘 선이 있다", () => {
    const { svg } = ganttSvg(doc, result, { today: TODAY });
    for (const p of doc.phases) expect(svg).toContain(`fill="${p.color.toUpperCase()}"`);
    expect(svg).toContain('stroke="#C2362F"');
  });

  it("오늘이 기간 밖이면 오늘 선이 없다", () => {
    const { svg } = ganttSvg(doc, result, { today: "2030-01-01" });
    expect(svg).not.toContain('stroke="#C2362F"');
  });

  it("짧은 프로젝트는 일 단위 — 칸이 좁다", () => {
    const img = ganttSvg(doc, result, { today: TODAY, unit: "day" });
    const sheet = wbsSheet(doc, result, { today: TODAY, unit: "day" });
    expect(img.width).toBe(16 * 2 + 494 + sheet.timelineLength * slotWidth("day"));
  });
});

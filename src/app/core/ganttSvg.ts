/**
 * 일정표 그림 — 보고서·PPT·메신저에 붙일 한 장(SVG 문자열 → 화면 쪽에서 PNG).
 *
 * **엑셀 WBS 와 같은 모델(`xlsx.wbsSheet`)을 그린다.** 어느 칸을 어떤 색으로 칠할지는 거기서 한 번만
 * 정하므로 엑셀과 그림이 갈라지지 않는다. 화면의 흐름도를 찍는 방식(숨겨 둔 옛 PNG)은 단계 이름이 빠지고
 * 배율 따라 1만 px 가까이 커졌다 — 이건 종이에 맞춰 처음부터 그린다(2026-11-30).
 *
 * 순수 함수 — DOM 없음. 글꼴은 시스템 글꼴(바깥에서 가져오는 것 0).
 */

import type { CairnDoc } from "./doc";
import type { ScheduleResult } from "./schedule";
import { clipText } from "./text";
import { WBS_FIXED_COLUMNS, wbsSheet, xmlText, type Cell, type WbsOptions } from "./xlsx";

export interface GanttImage {
  svg: string;
  width: number;
  height: number;
}

/** 그림에 넣는 왼쪽 열 — 시트의 열 번호와 폭. 엑셀의 열 전부는 그림에 너무 넓다. */
const COLUMNS = [
  { index: 0, width: 40 }, // WBS
  { index: 1, width: 230 }, // 단계 · 활동
  { index: 2, width: 72 }, // 담당자
  { index: 6, width: 76 }, // 시작
  { index: 7, width: 76 }, // 종료
] as const;

const PAD = 16;
const TITLE_H = 40;
const MONTH_H = 20;
const HEAD_H = 22;
const ROW_H = 22;
const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR','Segoe UI',sans-serif";
const BODY = 11.5;
const SMALL = 9.5;
const INK = "#1F2630";
const INK3 = "#6B7684";
const RULE = "#E4E8EE";
const TODAY = "#C2362F";

/** 간트 칸 폭 — 일 단위는 좁게, 주 단위는 `11/30` 이 들어가게. */
export function slotWidth(unit: "day" | "week"): number {
  return unit === "day" ? 12 : 28;
}

function text(v: Cell["v"]): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "object") return v.date;
  return String(v).trim();
}

/** 같은 칠이 이어지는 칸을 한 사각형으로 — 칸마다 그리면 경계에 실금이 보인다. */
function runs(cells: Cell[]): Array<{ from: number; to: number; fill: string }> {
  const out: Array<{ from: number; to: number; fill: string }> = [];
  cells.forEach((c, i) => {
    const fill = c.s?.fill;
    if (!fill) return;
    const last = out[out.length - 1];
    if (last && last.fill === fill && last.to === i - 1) last.to = i;
    else out.push({ from: i, to: i, fill });
  });
  return out;
}

export function ganttSvg(doc: CairnDoc, result: ScheduleResult, opts: WbsOptions): GanttImage {
  const sheet = wbsSheet(doc, result, opts);
  const cw = slotWidth(sheet.unit);
  const fixedW = COLUMNS.reduce((n, c) => n + c.width, 0);
  const slots = sheet.timelineLength;
  const body = sheet.rows.slice(3);
  const width = PAD * 2 + fixedW + slots * cw;
  const height = PAD * 2 + TITLE_H + MONTH_H + HEAD_H + body.length * ROW_H;
  const gx = PAD + fixedW; // 간트 시작 x
  const top = PAD + TITLE_H; // 달 줄 위
  const bodyTop = top + MONTH_H + HEAD_H;
  const out: string[] = [];
  const t = (x: number, y: number, s: string, attrs = "") =>
    s ? `<text x="${x}" y="${y}"${attrs}>${xmlText(s)}</text>` : "";

  out.push(`<rect width="${width}" height="${height}" fill="#FFFFFF"/>`);

  // 제목 · 범례
  out.push(t(PAD, PAD + 16, text(sheet.rows[0][0].v), ` font-size="15" font-weight="700" fill="${INK}"`));
  out.push(t(PAD, PAD + 32, text(sheet.rows[0][2].v), ` font-size="${SMALL}" fill="${INK3}"`));

  // 머리 바탕
  out.push(`<rect x="${PAD}" y="${top}" width="${width - PAD * 2}" height="${MONTH_H + HEAD_H}" fill="#EEF1F5"/>`);

  // 달 줄 + 달 경계선
  const months = sheet.rows[1].slice(WBS_FIXED_COLUMNS);
  months.forEach((c, i) => {
    const label = text(c.v);
    if (!label) return;
    const x = gx + i * cw;
    out.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${height - PAD}" stroke="${RULE}" stroke-width="1"/>`);
    out.push(t(x + 3, top + 14, label, ` font-size="${SMALL}" font-weight="700" fill="${INK}"`));
  });

  // 열 머리
  const head = sheet.rows[2];
  let x = PAD;
  for (const col of COLUMNS) {
    out.push(t(x + 4, top + MONTH_H + 15, clipText(text(head[col.index].v), col.width - 6, SMALL), ` font-size="${SMALL}" font-weight="700" fill="${INK}"`));
    x += col.width;
  }
  let todayX: number | null = null;
  head.slice(WBS_FIXED_COLUMNS).forEach((c, i) => {
    const cx = gx + i * cw;
    if (c.s?.fill && c.s.fill !== "EEF1F5") {
      out.push(`<rect x="${cx}" y="${top + MONTH_H}" width="${cw}" height="${HEAD_H}" fill="#${c.s.fill}"/>`);
      todayX = cx + cw / 2;
    }
    // 일 단위는 칸이 좁아 홀수 날만 쓴다 — 다 쓰면 숫자가 붙어 읽을 수 없다
    const label = text(c.v);
    if (sheet.unit === "day" && Number(label) % 2 === 0 && todayX !== cx + cw / 2) return;
    out.push(t(cx + cw / 2, top + MONTH_H + 15, label, ` font-size="${sheet.unit === "day" ? 8 : SMALL}" text-anchor="middle" fill="${c.s?.color ? `#${c.s.color}` : INK3}"${c.s?.bold ? ' font-weight="700"' : ""}`));
  });

  // 본문
  body.forEach((row, r) => {
    const y = bodyTop + r * ROW_H;
    const phaseRow = !text(row[0].v).includes(".");
    // 왼쪽 칸 바탕(단계 줄)
    const leftFill = row[0].s?.fill;
    if (leftFill) out.push(`<rect x="${PAD}" y="${y}" width="${fixedW}" height="${ROW_H}" fill="#${leftFill}"/>`);
    // 간트 칸 — 단계 줄은 옅게 꽉, 활동 막대는 위아래 여백을 둔다
    for (const run of runs(row.slice(WBS_FIXED_COLUMNS))) {
      const inset = phaseRow || run.fill === "F4F4F4" ? 0 : 4;
      out.push(`<rect x="${gx + run.from * cw}" y="${y + inset}" width="${(run.to - run.from + 1) * cw}" height="${ROW_H - inset * 2}"${inset ? ' rx="2"' : ""} fill="#${run.fill}"/>`);
    }
    row.slice(WBS_FIXED_COLUMNS).forEach((c, i) => {
      if (c.v === "◆") out.push(t(gx + i * cw + cw / 2, y + 16, "◆", ` font-size="12" text-anchor="middle" fill="#${c.s?.color ?? "1F2630"}"`));
    });
    // 왼쪽 글자
    let cx = PAD;
    for (const col of COLUMNS) {
      const cell = row[col.index];
      const s = clipText(text(cell.v), col.width - 8, BODY);
      const bold = cell.s?.bold ? ' font-weight="700"' : "";
      const fill = cell.s?.color ? `#${cell.s.color}` : col.index === 0 ? INK3 : INK;
      out.push(t(cx + 4 + (col.index === 1 && !phaseRow ? 10 : 0), y + 15, s, ` font-size="${BODY}" fill="${fill}"${bold}`));
      cx += col.width;
    }
    out.push(`<line x1="${PAD}" y1="${y + ROW_H}" x2="${width - PAD}" y2="${y + ROW_H}" stroke="${RULE}" stroke-width="1"/>`);
  });

  // 왼쪽 열과 간트 사이
  out.push(`<line x1="${gx}" y1="${top}" x2="${gx}" y2="${height - PAD}" stroke="#B8C0CC" stroke-width="1"/>`);
  // 오늘
  if (todayX !== null) {
    out.push(`<line x1="${todayX}" y1="${bodyTop}" x2="${todayX}" y2="${height - PAD}" stroke="${TODAY}" stroke-width="1.2" stroke-dasharray="3 2" opacity="0.8"/>`);
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}">` +
    out.join("") +
    "</svg>";
  return { svg, width, height };
}

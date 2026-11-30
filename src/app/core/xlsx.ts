/**
 * 엑셀 WBS(.xlsx) — 실무에서 흔히 쓰는 모양: 왼쪽에 번호·업무·담당·날짜, 오른쪽에 날짜 칸을 색칠한 간트.
 *
 * 두 층으로 나눈다(이슈 #3):
 * - `wbsSheet` — **무엇을 어느 칸에 어떤 모양으로** 둘지(순수 모델). 테스트가 여기에 붙는다.
 * - `wbsXlsx` — 그 모델을 SpreadsheetML XML 로 쓰고 `zip` 으로 묶는다.
 *
 * 값은 새로 계산하지 않는다 — `schedule()` 결과를 그대로 옮긴다(표 탭·CSV 와 같은 순서·같은 값).
 * 라벨은 `labels` 에서 읽는다. 날짜는 엑셀 날짜(일련번호)로 넣어 정렬·필터가 된다.
 */

import { calendarOf, type CairnDoc } from "./doc";
import { isWorkday } from "./calendar";
import { addDays, diffDays, toEpochDay, weekdayIndex, type PlainDate } from "./date";
import { ADOPTION_LABEL, BASIS_LABEL, STATUS_LABEL, TERM } from "./labels";
import { planGroups } from "./planOrder";
import type { ScheduleResult } from "./schedule";
import { zip } from "./zip";

// ── 모델 ────────────────────────────────────────────────────────────────────

/** 칸의 모양. 직렬화할 때 스타일 번호로 바뀐다. 같은 모양은 같은 번호를 쓴다. */
export interface CellStyle {
  /** `RRGGBB`. 없으면 칠하지 않는다. */
  fill?: string;
  bold?: boolean;
  /** 글자색 `RRGGBB`. */
  color?: string;
  date?: boolean;
  center?: boolean;
  /** 아래 얇은 선 — 머리줄. */
  rule?: boolean;
}

export type CellValue = string | number | { date: PlainDate } | null;

export interface Cell {
  v: CellValue;
  s?: CellStyle;
}

export interface WbsSheet {
  /** 행 우선. 모든 행의 길이가 같다. */
  rows: Cell[][];
  /** 열 너비(문자 수). */
  widths: number[];
  /** 고정할 왼쪽 열 수·위쪽 행 수. */
  freeze: { cols: number; rows: number };
  /** 간트 칸 하나의 단위. */
  unit: "day" | "week";
  /** 간트 첫 칸의 날(주 단위면 그 주 월요일). */
  timelineStart: PlainDate;
  /** 간트 칸 수. */
  timelineLength: number;
}

export interface WbsOptions {
  today: PlainDate;
  /** 비우면 기간으로 고른다 — 13주 이하면 일, 넘으면 주. */
  unit?: "day" | "week";
}

/** 이 기간(달력일)까지는 일 단위로 칠한다. 넘으면 칸이 너무 많아 화면을 넘는다. */
export const DAY_UNIT_MAX_DAYS = 91;

const HEAD = "EEF1F5";
const TODAY = "C2362F";
const UNDECIDED = "F6D5D3";
const OFFDAY = "F4F4F4";
const WHITE = "FFFFFF";
const INK3 = "6B7684";

/** `#2B5FA8` → `2B5FA8`. 형식이 다르면 회색. */
function hex(color: string): string {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(color.trim());
  return m ? m[1].toUpperCase() : "8A94A3";
}

/** 흰색과 섞는다 — `amount` 1 이면 흰색. 단계 요약줄을 옅게 칠할 때. */
export function tint(rgb: string, amount: number): string {
  const n = parseInt(rgb, 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix((n >> 16) & 0xff);
  const g = mix((n >> 8) & 0xff);
  const b = mix(n & 0xff);
  return ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0").toUpperCase();
}

/** 그 주 월요일. */
export function mondayOf(date: PlainDate): PlainDate {
  return addDays(date, -weekdayIndex(date));
}

/** 엑셀(1900 체계) 날짜 일련번호. 1970-01-01 = 25569. */
export function excelSerial(date: PlainDate): number {
  return toEpochDay(date) + 25569;
}

/** 시트 왼쪽 고정 열 수 — 그 뒤가 간트 칸이다. `ganttSvg` 가 칸을 읽을 때 쓴다. */
export const WBS_FIXED_COLUMNS = 14;

const FIXED = [
  { label: "WBS", width: 6 },
  { label: "단계 · 활동", width: 30 },
  { label: TERM.owner, width: 10 },
  { label: TERM.party, width: 10 },
  { label: "결정", width: 7 },
  { label: "상태", width: 6 },
  { label: "시작", width: 12 },
  { label: "종료", width: 12 },
  { label: "기간", width: 5 },
  { label: "단위", width: 6 },
  { label: TERM.float, width: 6 },
  { label: TERM.criticalPath, width: 8.5 },
  { label: TERM.actualStart, width: 12 },
  { label: TERM.actualFinish, width: 12 },
] as const;

export function wbsSheet(doc: CairnDoc, result: ScheduleResult, opts: WbsOptions): WbsSheet {
  const cal = calendarOf(doc);
  const span = diffDays(result.projectStart, result.projectFinish) + 1;
  const unit = opts.unit ?? (span <= DAY_UNIT_MAX_DAYS ? "day" : "week");
  const timelineStart = unit === "day" ? result.projectStart : mondayOf(result.projectStart);
  const timelineEnd = unit === "day" ? result.projectFinish : addDays(mondayOf(result.projectFinish), 6);
  const step = unit === "day" ? 1 : 7;
  const timelineLength = Math.floor(diffDays(timelineStart, timelineEnd) / step) + 1;
  const slots = Array.from({ length: timelineLength }, (_, i) => addDays(timelineStart, i * step));
  const slotEnd = (from: PlainDate) => (unit === "day" ? from : addDays(from, 6));
  const todaySlot = slots.findIndex((d) => d <= opts.today && opts.today <= slotEnd(d));

  const blank = (): Cell => ({ v: null });
  const width = FIXED.length + timelineLength;

  // 1행 — 제목과 범례
  const title: Cell[] = Array.from({ length: width }, blank);
  title[0] = { v: `${doc.project.name} — WBS`, s: { bold: true } };
  title[2] = {
    v: `${TERM.start} ${result.projectStart} · ${TERM.finish} ${result.projectFinish} · 기준일 ${opts.today} · 굵은 이름 = ${TERM.criticalPath} · ◆ 마일스톤 · 옅은 빨강 = ${ADOPTION_LABEL.undecided}`,
    s: { color: INK3 },
  };

  // 2행 — 달(간트 위), 3행 — 머리(왼쪽) + 날짜(간트)
  const months: Cell[] = Array.from({ length: width }, () => ({ v: null, s: { fill: HEAD } }));
  const head: Cell[] = FIXED.map((c) => ({ v: c.label, s: { bold: true, fill: HEAD, rule: true } }));
  slots.forEach((d, i) => {
    // 달이 바뀌는 칸에만 `2026.11` — 주 단위면 그 주 월요일의 달
    if (i === 0 || slots[i - 1].slice(0, 7) !== d.slice(0, 7)) {
      months[FIXED.length + i] = { v: `${Number(d.slice(0, 4))}.${Number(d.slice(5, 7))}`, s: { bold: true, fill: HEAD } };
    }
    const isToday = i === todaySlot;
    head.push({
      v: unit === "day" ? Number(d.slice(8, 10)) : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`,
      s: isToday ? { bold: true, fill: TODAY, color: WHITE, center: true, rule: true } : { fill: HEAD, center: true, rule: true },
    });
  });

  const rows: Cell[][] = [title, months, head];
  const byId = new Map(doc.activities.map((a) => [a.id, a]));

  // 단계 → 시작일 순(`core/planOrder`) — 표·CSV·일정표와 같은 순서
  planGroups(doc, result).forEach(({ phase, ids }, pi) => {
    const color = hex(phase.color);
    const light = tint(color, 0.72);
    const pStart = ids.map((id) => result.byId[id].es).reduce((a, b) => (a < b ? a : b));
    const pEnd = ids.map((id) => result.byId[id].ef).reduce((a, b) => (a > b ? a : b));
    const pRow: Cell[] = [
      { v: String(pi + 1), s: { bold: true, fill: light } },
      { v: phase.name, s: { bold: true, fill: light } },
      ...Array.from({ length: 4 }, () => ({ v: null, s: { fill: light } })),
      { v: { date: pStart }, s: { bold: true, fill: light, date: true } },
      { v: { date: pEnd }, s: { bold: true, fill: light, date: true } },
      ...Array.from({ length: FIXED.length - 8 }, () => ({ v: null, s: { fill: light } })),
    ];
    slots.forEach((d) => pRow.push(d <= pEnd && slotEnd(d) >= pStart ? { v: null, s: { fill: light } } : blank()));
    rows.push(pRow);

    ids.forEach((id, ai) => {
      const a = byId.get(id)!;
      const s = result.byId[id];
      const undecided = a.adoption === "undecided";
      const milestone = a.kind === "milestone";
      const row: Cell[] = [
        { v: `${pi + 1}.${ai + 1}` },
        { v: `  ${a.name}`, s: s.critical ? { bold: true } : undefined },
        { v: a.owner ?? null },
        { v: a.party ?? null },
        { v: ADOPTION_LABEL[a.adoption], s: undecided ? { color: TODAY, bold: true } : undefined },
        { v: STATUS_LABEL[a.status] },
        { v: { date: s.es }, s: { date: true } },
        { v: { date: s.ef }, s: { date: true } },
        { v: a.duration },
        { v: BASIS_LABEL[a.basis] },
        { v: s.totalFloat },
        { v: s.critical ? "●" : null, s: { color: TODAY, center: true } },
        { v: a.actualStart ? { date: a.actualStart } : null, s: { date: true } },
        { v: a.actualFinish ? { date: a.actualFinish } : null, s: { date: true } },
      ];
      slots.forEach((d) => {
        const on = d <= s.ef && slotEnd(d) >= s.es;
        const off = unit === "day" && !isWorkday(cal, d);
        if (milestone) {
          row.push(d <= s.es && s.es <= slotEnd(d) ? { v: "◆", s: { color: color, center: true, bold: true } } : off ? { v: null, s: { fill: OFFDAY } } : blank());
        } else if (on) {
          row.push({ v: null, s: { fill: undecided ? UNDECIDED : color } });
        } else {
          row.push(off ? { v: null, s: { fill: OFFDAY } } : blank());
        }
      });
      rows.push(row);
    });
  });

  return {
    rows,
    widths: [...FIXED.map((c) => c.width), ...slots.map(() => (unit === "day" ? 3.2 : 5))],
    freeze: { cols: 2, rows: 3 },
    unit,
    timelineStart,
    timelineLength,
  };
}

// ── 직렬화 ──────────────────────────────────────────────────────────────────

/** 0 → A, 25 → Z, 26 → AA. */
export function columnName(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** XML 에 넣을 수 없는 제어문자는 지우고 특수문자는 이스케이프. */
export function xmlText(s: string): string {
  return s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface StyleTable {
  index(style: CellStyle | undefined): number;
  xml(): string;
}

function styleTable(): StyleTable {
  const fonts = ['<font><sz val="10"/><name val="Malgun Gothic"/><family val="2"/></font>'];
  const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>", '<border><left/><right/><top/><bottom style="thin"><color rgb="FFB8C0CC"/></bottom><diagonal/></border>'];
  const xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const fontIdx = new Map<string, number>([["", 0]]);
  const fillIdx = new Map<string, number>([["", 0]]);
  const xfIdx = new Map<string, number>([["", 0]]);

  const fontOf = (bold?: boolean, color?: string) => {
    const key = `${bold ? "b" : ""}${color ?? ""}`;
    let i = fontIdx.get(key);
    if (i === undefined) {
      i = fonts.length;
      fonts.push(`<font>${bold ? "<b/>" : ""}<sz val="10"/>${color ? `<color rgb="FF${color}"/>` : ""}<name val="Malgun Gothic"/><family val="2"/></font>`);
      fontIdx.set(key, i);
    }
    return i;
  };
  const fillOf = (rgb?: string) => {
    const key = rgb ?? "";
    let i = fillIdx.get(key);
    if (i === undefined) {
      i = fills.length;
      fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`);
      fillIdx.set(key, i);
    }
    return i;
  };

  return {
    index(style) {
      if (!style) return 0;
      const key = JSON.stringify([style.fill, style.bold, style.color, style.date, style.center, style.rule]);
      let i = xfIdx.get(key);
      if (i !== undefined) return i;
      const font = fontOf(style.bold, style.color);
      const fill = fillOf(style.fill);
      const border = style.rule ? 1 : 0;
      const numFmt = style.date ? 164 : 0;
      const align = style.center ? '<alignment horizontal="center" vertical="center"/>' : '<alignment vertical="center"/>';
      i = xfs.length;
      xfs.push(
        `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"` +
          `${numFmt ? ' applyNumberFormat="1"' : ""}${font ? ' applyFont="1"' : ""}${fill ? ' applyFill="1"' : ""}${border ? ' applyBorder="1"' : ""} applyAlignment="1">${align}</xf>`,
      );
      xfIdx.set(key, i);
      return i;
    },
    xml() {
      return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>' +
        `<fonts count="${fonts.length}">${fonts.join("")}</fonts>` +
        `<fills count="${fills.length}">${fills.join("")}</fills>` +
        `<borders count="${borders.length}">${borders.join("")}</borders>` +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>` +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        "</styleSheet>"
      );
    },
  };
}

function cellXml(ref: string, cell: Cell, styleIndex: number): string {
  const s = styleIndex ? ` s="${styleIndex}"` : "";
  const v = cell.v;
  if (v === null || v === undefined) return styleIndex ? `<c r="${ref}"${s}/>` : "";
  if (typeof v === "number") return `<c r="${ref}"${s}><v>${v}</v></c>`;
  if (typeof v === "string") return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xmlText(v)}</t></is></c>`;
  return `<c r="${ref}"${s}><v>${excelSerial(v.date)}</v></c>`;
}

function sheetXml(sheet: WbsSheet, styles: StyleTable): string {
  const cols = sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const rows = sheet.rows
    .map((row, r) => {
      const cells = row.map((cell, c) => cellXml(`${columnName(c)}${r + 1}`, cell, styles.index(cell.s))).join("");
      return `<row r="${r + 1}"${r === 0 ? ' ht="20" customHeight="1"' : ""}>${cells}</row>`;
    })
    .join("");
  const top = `${columnName(sheet.freeze.cols)}${sheet.freeze.rows + 1}`;
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheetViews><sheetView workbookViewId="0" zoomScale="90" zoomScaleNormal="90"><pane xSplit="${sheet.freeze.cols}" ySplit="${sheet.freeze.rows}" topLeftCell="${top}" activePane="bottomRight" state="frozen"/>` +
    `<selection pane="bottomRight" activeCell="${top}" sqref="${top}"/></sheetView></sheetViews>` +
    '<sheetFormatPr defaultRowHeight="16.5"/>' +
    `<cols>${cols}</cols>` +
    `<sheetData>${rows}</sheetData>` +
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>' +
    '<pageSetup orientation="landscape" paperSize="9" fitToHeight="0"/>' +
    "</worksheet>"
  );
}

export function wbsXlsx(doc: CairnDoc, result: ScheduleResult, opts: WbsOptions): Uint8Array {
  const sheet = wbsSheet(doc, result, opts);
  const styles = styleTable();
  const sheetBody = sheetXml(sheet, styles); // 스타일 번호가 여기서 정해진다 — styles.xml 보다 먼저
  const name = "WBS";
  return zip([
    {
      path: "[Content_Types].xml",
      data:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        "</Types>",
    },
    {
      path: "_rels/.rels",
      data:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        "</Relationships>",
    },
    {
      path: "xl/workbook.xml",
      data:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets>` +
        "</workbook>",
    },
    {
      path: "xl/_rels/workbook.xml.rels",
      data:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        "</Relationships>",
    },
    { path: "xl/worksheets/sheet1.xml", data: sheetBody },
    { path: "xl/styles.xml", data: styles.xml() },
  ]);
}

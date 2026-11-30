import { describe, expect, it } from "vitest";
import type { CairnDoc } from "./doc";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { columnName, excelSerial, mondayOf, tint, wbsSheet, wbsXlsx, xmlText, type Cell } from "./xlsx";
import { unzipStored } from "./zip";

const TODAY = "2026-11-30";
const doc = EQUIPMENT_INTRO_DOC;
const result = schedule(doc, { today: TODAY });
const FIXED = 14;

const rowOf = (rows: Cell[][], name: string) => rows.find((r) => r[1].v === `  ${name}`)!;
const filled = (row: Cell[]) => row.slice(FIXED).map((c, i) => (c.s?.fill && c.s.fill !== "F4F4F4" ? i : -1)).filter((i) => i >= 0);

describe("엑셀 WBS — 칸 계산 (이슈 #3)", () => {
  it("열 이름 · 엑셀 날짜 · 월요일 · 옅게", () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(["A", "Z", "AA", "ZZ", "AAA"]);
    expect(excelSerial("1970-01-01")).toBe(25569);
    expect(excelSerial("2026-11-30")).toBe(46356);
    expect(mondayOf("2026-12-03")).toBe("2026-11-30");
    expect(mondayOf("2026-11-30")).toBe("2026-11-30");
    expect(tint("000000", 0.5)).toBe("808080");
    expect(tint("2B5FA8", 1)).toBe("FFFFFF");
  });

  it("XML 이스케이프 — 특수문자, 넣을 수 없는 제어문자는 지운다", () => {
    expect(xmlText(`a<b>&"c"\u0001`)).toBe("a&lt;b&gt;&amp;&quot;c&quot;");
  });

  it("행 = 제목·달·머리 3줄 + 단계 + 활동(표 탭과 같은 순서), 모든 행의 칸 수가 같다", () => {
    const sheet = wbsSheet(doc, result, { today: TODAY });
    const phases = doc.phases.filter((p) => result.order.some((id) => doc.activities.find((a) => a.id === id)?.phaseId === p.id));
    expect(sheet.rows).toHaveLength(3 + phases.length + result.order.length);
    const width = sheet.rows[0].length;
    expect(sheet.rows.every((r) => r.length === width)).toBe(true);
    expect(sheet.widths).toHaveLength(width);
    expect(width).toBe(FIXED + sheet.timelineLength);
    expect(sheet.freeze).toEqual({ cols: 2, rows: 3 });
  });

  it("기간이 13주를 넘으면 주 단위, 월요일부터", () => {
    const sheet = wbsSheet(doc, result, { today: TODAY });
    expect(sheet.unit).toBe("week");
    expect(sheet.timelineStart).toBe(mondayOf(result.projectStart));
  });

  it("막대는 시작~종료가 걸친 칸만 칠한다 — 단계 색", () => {
    const sheet = wbsSheet(doc, result, { today: TODAY });
    const a = doc.activities.find((x) => x.name === "장비 제작")!;
    const s = result.byId[a.id];
    const color = doc.phases.find((p) => p.id === a.phaseId)!.color.slice(1).toUpperCase();
    const row = rowOf(sheet.rows, a.name);
    const cols = filled(row);
    const expected = Array.from({ length: sheet.timelineLength }, (_, i) => i).filter((i) => {
      const mon = new Date(Date.parse(sheet.timelineStart) + i * 7 * 86400000).toISOString().slice(0, 10);
      const sun = new Date(Date.parse(mon) + 6 * 86400000).toISOString().slice(0, 10);
      return mon <= s.ef && sun >= s.es;
    });
    expect(cols).toEqual(expected);
    expect(row[FIXED + cols[0]].s?.fill).toBe(color);
    // 값은 schedule() 그대로
    expect(row[6].v).toEqual({ date: s.es });
    expect(row[7].v).toEqual({ date: s.ef });
  });

  it("마일스톤은 한 칸에 ◆, 칠하지 않는다", () => {
    const sheet = wbsSheet(doc, result, { today: TODAY });
    const m = doc.activities.find((x) => x.kind === "milestone" && result.byId[x.id]);
    if (!m) return;
    const row = rowOf(sheet.rows, m.name);
    expect(row.slice(FIXED).filter((c) => c.v === "◆")).toHaveLength(1);
    expect(filled(row)).toEqual([]);
  });

  it("미정은 옅은 빨강, 오늘 칸 머리는 빨강", () => {
    const sheet = wbsSheet(doc, result, { today: TODAY });
    const u = doc.activities.find((x) => x.adoption === "undecided" && result.byId[x.id] && x.kind !== "milestone")!;
    const row = rowOf(sheet.rows, u.name);
    expect(row[FIXED + filled(row)[0]].s?.fill).toBe("F6D5D3");
    const head = sheet.rows[2].slice(FIXED);
    expect(head.filter((c) => c.s?.fill === "C2362F")).toHaveLength(1);
  });

  it("짧은 프로젝트는 일 단위 — 주말 칸은 회색", () => {
    const first = result.order[0];
    const short: CairnDoc = { ...doc, activities: doc.activities.filter((a) => a.id === first), links: [], gates: doc.gates.filter((g) => g.activityId === first) };
    const r = schedule(short, { today: TODAY });
    const sheet = wbsSheet(short, r, { today: TODAY, unit: "day" });
    expect(sheet.unit).toBe("day");
    expect(sheet.timelineStart).toBe(r.projectStart);
    expect(sheet.timelineLength).toBe(Math.round((Date.parse(r.projectFinish) - Date.parse(r.projectStart)) / 86400000) + 1);
  });
});

describe("엑셀 WBS — 파일", () => {
  it("xlsx 최소 구성 6파트, 시트의 스타일 번호는 전부 styles.xml 안에 있다", () => {
    const files = unzipStored(wbsXlsx(doc, result, { today: TODAY }));
    expect([...files.keys()].sort()).toEqual(
      ["[Content_Types].xml", "_rels/.rels", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml"].sort(),
    );
    const dec = new TextDecoder();
    const sheet = dec.decode(files.get("xl/worksheets/sheet1.xml"));
    const styles = dec.decode(files.get("xl/styles.xml"));
    const xfCount = Number(/<cellXfs count="(\d+)">/.exec(styles)![1]);
    expect((styles.match(/<xf numFmtId="\d+" fontId="\d+" fillId="\d+" borderId="\d+" xfId="0"/g) ?? []).length).toBe(xfCount);
    const used = [...sheet.matchAll(/ s="(\d+)"/g)].map((m) => Number(m[1]));
    expect(Math.max(...used)).toBeLessThan(xfCount);
    expect(sheet).toContain(xmlText(doc.project.name));
    expect(sheet).toContain('state="frozen"');
  });
});
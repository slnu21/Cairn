import { describe, expect, it } from "vitest";
import { CSV_BOM, csvField, scheduleCsv } from "./csv";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { planOrder } from "./planOrder";
import { schedule } from "./schedule";

describe("일정 CSV", () => {
  it("필드 이스케이프 — 쉼표·따옴표·줄바꿈, 수식 막기", () => {
    expect(csvField("a,b")).toBe('"a,b"');
    expect(csvField('그 "업체"')).toBe('"그 ""업체"""');
    expect(csvField("줄\n바꿈")).toBe('"줄\n바꿈"');
    expect(csvField("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvField(-3)).toBe("-3");
    expect(csvField(undefined)).toBe("");
  });

  it("표 탭과 같은 순서·같은 값, BOM + CRLF", () => {
    const result = schedule(EQUIPMENT_INTRO_DOC);
    const csv = scheduleCsv(EQUIPMENT_INTRO_DOC, result);
    expect(csv.startsWith(CSV_BOM)).toBe(true);
    const lines = csv.slice(1).trimEnd().split("\r\n");
    expect(lines[0]).toBe("단계,활동,결정,상태,기간,단위,빠른 착수,빠른 종료,착수 기한,여유일,임계경로,담당자,업체,착수 실적,종료 실적");
    expect(lines).toHaveLength(result.order.length + 1);
    // 행 순서는 위상 정렬이 아니라 단계 → 시작일(`planOrder`) — 표 탭과 같다
    const names = planOrder(EQUIPMENT_INTRO_DOC, result).map((id) => EQUIPMENT_INTRO_DOC.activities.find((x) => x.id === id)!.name);
    expect(lines.slice(1).map((l) => l.split(",")[1])).toEqual(names);
    const first = planOrder(EQUIPMENT_INTRO_DOC, result)[0];
    expect(lines[1]).toContain(result.byId[first].es);
    const c1 = lines.find((l) => l.includes("장비 제작"))!;
    expect(c1).toContain(",달력일,");
    expect(c1).toContain("선정 업체");
  });
});

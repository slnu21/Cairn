import { describe, expect, it } from "vitest";
import { baselineDoc, compareToBaseline } from "./baseline";
import { setAdoption } from "./decisions";
import { validate } from "./doc";
import { addActivity, clearBaseline, removeActivity, renameBaseline, setBaseline, updateActivity } from "./edit";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { blankProject } from "./template";
import type { CairnDoc } from "./doc";

const SAVED_AT = "2026-09-09";
const doc = setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: SAVED_AT, label: "계약 시점" });

/** 기준선을 들고 지금과 견준다. 화면이 하는 일과 같은 순서. */
function diff(current: CairnDoc) {
  return compareToBaseline(current, current.baseline!, schedule(current, { today: SAVED_AT }));
}

describe("기준선 잡기", () => {
  it("잡아도 문서는 여전히 열린다", () => {
    expect(doc.baseline).toBeDefined();
    expect(() => validate(doc)).not.toThrow();
  });

  it("파생값을 담지 않는다 — 얼리는 것은 입력이다", () => {
    const frozen = JSON.stringify(doc.baseline);
    for (const derived of ['"es"', '"ef"', '"ls"', '"lf"', '"totalFloat"', '"critical"']) {
      expect(frozen, `${derived} 가 기준선에 들어갔다`).not.toContain(derived);
    }
  });

  it("해당없음으로 접은 활동은 담지 않는다", () => {
    const na = EQUIPMENT_INTRO_DOC.activities.filter((a) => a.adoption === "na");
    expect(na.length).toBeGreaterThan(0);
    for (const a of na) {
      expect(doc.baseline!.activities.some((b) => b.id === a.id)).toBe(false);
    }
  });

  it("담기지 않은 활동을 가리키는 연결도 함께 뺀다", () => {
    const ids = new Set(doc.baseline!.activities.map((a) => a.id));
    for (const l of doc.baseline!.links) {
      expect(ids.has(l.from) && ids.has(l.to)).toBe(true);
    }
  });

  it("원본을 건드리지 않고, 얼린 뒤 원본을 고쳐도 기준선은 그대로다", () => {
    expect(EQUIPMENT_INTRO_DOC.baseline).toBeUndefined();
    const before = doc.baseline!.activities.find((a) => a.id === "B2")!.duration;
    const later = updateActivity(doc, "B2", { duration: before + 30 });
    expect(later.baseline!.activities.find((a) => a.id === "B2")!.duration).toBe(before);
  });

  it("이름은 고칠 수 있고, 지울 수도 있다", () => {
    expect(renameBaseline(doc, "  착수 승인  ").baseline!.label).toBe("착수 승인");
    expect(renameBaseline(doc, "   ").baseline!.label).toBeUndefined();
    expect(clearBaseline(doc).baseline).toBeUndefined();
    expect(() => clearBaseline(EQUIPMENT_INTRO_DOC)).toThrow(/기준 계획이 없다/);
  });

  it("일정에 들어간 활동이 없으면 거절한다", () => {
    const blank = blankProject({ name: "빈 프로젝트", start: "2026-09-07" });
    expect(() => setBaseline(blank, { savedAt: SAVED_AT })).toThrow(/기준 계획이 없다|활동이 없다/);
  });

  it("기준일이 날짜가 아니면 거절한다", () => {
    expect(() => setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: "2026-9-9" })).toThrow(/날짜/);
  });
});

describe("기준선 다시 계산", () => {
  it("얼린 직후에는 지금과 완전히 같다", () => {
    const d = diff(doc);
    expect(d.finishShift).toBe(0);
    expect(d.baselineFinish).toBe(d.finish);
    expect(d.slipped).toBe(0);
    expect(d.pulled).toBe(0);
    expect(d.added).toBe(0);
    expect(d.removed).toBe(0);
    for (const row of d.rows) {
      expect(row.startShift).toBe(0);
      expect(row.finishShift).toBe(0);
      expect(row.durationShift).toBe(0);
    }
  });

  it("펼친 문서는 일정 계산에만 쓴다 — 단계·템플릿·게이트는 비어 있다", () => {
    const flat = baselineDoc(doc.baseline!);
    expect(flat.phases).toEqual([]);
    expect(flat.template).toEqual([]);
    expect(flat.gates).toEqual([]);
    expect(flat.activities.every((a) => a.adoption === "adopted")).toBe(true);
  });

  it("라벨이 없으면 날짜로 부른다", () => {
    const unlabeled = setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: SAVED_AT });
    expect(diff(unlabeled).label).toBe(SAVED_AT);
    expect(diff(doc).label).toBe("계약 시점");
  });
});

describe("기준선 대비 델타", () => {
  it("임계경로 위 활동을 늘리면 그만큼 종료가 밀린다", () => {
    // B2(견적 요청·접수)는 임계경로 위다. 15 → 25 근무일
    const later = updateActivity(doc, "B2", { duration: 25 });
    const d = diff(later);

    expect(d.finishShift).toBe(10);
    expect(d.rows.find((r) => r.activityId === "B2")!.durationShift).toBe(10);
    expect(d.slipped).toBeGreaterThan(0);
    expect(d.pulled).toBe(0);
  });

  it("당겨진 것은 음수로 잡힌다", () => {
    const earlier = updateActivity(doc, "B2", { duration: 10 });
    const d = diff(earlier);
    expect(d.finishShift).toBe(-5);
    expect(d.rows.find((r) => r.activityId === "B2")!.durationShift).toBe(-5);
    expect(d.pulled).toBeGreaterThan(0);
  });

  it("기준선 뒤에 들어온 활동은 `추가`다", () => {
    const { doc: grown, id } = addActivity(doc, { phaseId: "P1", name: "감사 대응" });
    const d = diff(grown);
    const row = d.rows.find((r) => r.activityId === id)!;
    expect(row.change).toBe("added");
    expect(row.base).toBeUndefined();
    expect(row.current).toBeDefined();
    expect(d.added).toBe(1);
  });

  it("지운 활동은 `빠짐`으로 남는다 — 조용히 사라지지 않는다", () => {
    const d = diff(removeActivity(doc, "C2"));
    const row = d.rows.find((r) => r.activityId === "C2")!;
    expect(row.change).toBe("removed");
    expect(row.base).toBeDefined();
    expect(row.current).toBeUndefined();
    expect(row.finishShift).toBeUndefined();
    expect(d.removed).toBe(1);
  });

  it("해당없음으로 접은 활동도 `빠짐`이다 — 일정에서 빠진 것은 매한가지다", () => {
    const folded = setAdoption(doc, "C2", "na", "옵션에서 제외");
    const d = diff(folded);
    expect(d.rows.find((r) => r.activityId === "C2")!.change).toBe("removed");
  });

  it("기준선 뒤에 채택한 활동은 `추가`로 잡힌다", () => {
    // N1 은 기준선을 잡을 때 해당없음이라 담기지 않았다
    expect(doc.baseline!.activities.some((a) => a.id === "N1")).toBe(false);
    const d = diff(setAdoption(doc, "N1", "adopted"));
    expect(d.rows.find((r) => r.activityId === "N1")!.change).toBe("added");
  });

  it("이름을 바꿔도 같은 활동으로 본다 — 지금 이름으로 부른다", () => {
    const renamed = updateActivity(doc, "B2", { name: "견적 재접수" });
    const row = diff(renamed).rows.find((r) => r.activityId === "B2")!;
    expect(row.change).toBe("kept");
    expect(row.name).toBe("견적 재접수");
  });

  it("밀림은 근무일이다 — 주말이 지연으로 잡히지 않는다", () => {
    // 착수일을 금요일에서 다음 월요일로 밀면 달력으로 3일, 근무일로 1일이다
    const anchor = doc.project.anchor.start;
    expect(new Date(`${anchor}T00:00:00Z`).getUTCDay()).toBe(1); // 2026-07-06 은 월요일
    const later = updateActivity(doc, "A1", {
      constraint: { type: "SNET", date: "2026-07-13" },
    });
    const row = diff(later).rows.find((r) => r.activityId === "A1")!;
    expect(row.startShift).toBe(5); // 7/6 → 7/13 은 근무일 5일
  });
});

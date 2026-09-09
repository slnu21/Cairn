import { describe, expect, it } from "vitest";
import { durationBetween, startOf } from "./calendar";
import { addDays } from "./date";
import { DecisionError } from "./decisions";
import { setActivityKind } from "./edit";
import { calendarOf, validate } from "./doc";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { describeDrag, describeMove, describeResize, previewDrag, previewMove, previewResize } from "./preview";
import { schedule } from "./schedule";

const doc = EQUIPMENT_INTRO_DOC;
const result = schedule(doc);

/** B2(견적 요청·접수)는 임계경로 위에 있고 후행이 줄줄이 달려 있다. */
const CHAIN = "B2";

describe("previewMove — 원본 보호", () => {
  it("원본 문서를 건드리지 않는다", () => {
    const before = JSON.stringify(doc);
    previewMove(doc, result, CHAIN, "2026-10-01");
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("후보 문서는 그대로 저장해도 되는 문서다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-10-01");
    expect(() => validate(p.next)).not.toThrow();
  });

  it("일정에 없는 활동은 옮길 수 없다", () => {
    const na = doc.activities.find((a) => a.adoption === "na")!;
    expect(() => previewMove(doc, result, na.id, "2026-10-01")).toThrow(DecisionError);
    expect(() => previewMove(doc, result, "없음", "2026-10-01")).toThrow(/찾을 수 없다/);
  });
});

describe("previewMove — 뒤로 밀기", () => {
  const later = previewMove(doc, result, CHAIN, "2026-10-01");

  it("끌린 활동이 요청한 날에 앉는다", () => {
    expect(later.effective).toBe("2026-10-01");
    expect(later.blocked).toBe(false);
    expect(later.changed).toBe(true);
  });

  it("후행이 따라 움직인다", () => {
    expect(later.shifted.length).toBeGreaterThan(0);
    expect(later.shifted.every((s) => s.activityId !== CHAIN)).toBe(true);
    expect(later.shifted.every((s) => s.days > 0)).toBe(true);
  });

  it("프로젝트 종료가 밀린다", () => {
    expect(later.finishDelta).toBeGreaterThan(0);
  });

  it("밀린 날수는 근무일 단위다 — 총여유와 같은 단위로 읽혀야 한다", () => {
    const s = later.shifted[0];
    // 주말을 건너뛰므로 달력일 차이보다 작거나 같다
    const calendarDays = Math.round(
      (Date.parse(`${s.to}T00:00:00Z`) - Date.parse(`${s.from}T00:00:00Z`)) / 86400000,
    );
    expect(s.days).toBeLessThanOrEqual(calendarDays);
    expect(s.days).toBeGreaterThan(0);
  });
});

describe("previewMove — 앞으로 당기기", () => {
  it("선행이 막으면 요청보다 뒤에 앉고 그 사실을 말한다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-07-01");
    expect(p.blocked).toBe(true);
    expect(p.effective).not.toBe("2026-07-01");
    expect(p.effective).toBe(result.byId[CHAIN].es);
  });

  it("막혔으면 문서가 달라지지 않는다 — 아무 일도 못 하는 제약을 남기지 않는다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-07-01");
    expect(p.changed).toBe(false);
    expect(p.next.activities.find((a) => a.id === CHAIN)!.constraint).toBeUndefined();
  });

  it("제약이 걸린 활동을 왼쪽 끝까지 끌면 제약이 풀린다", () => {
    const pinned = doc.activities.find((a) => a.constraint)!;
    const p = previewMove(doc, result, pinned.id, "2026-01-01");
    expect(p.next.activities.find((a) => a.id === pinned.id)!.constraint).toBeUndefined();
    expect(p.changed).toBe(true);
    expect(() => validate(p.next)).not.toThrow();
  });

  it("제약을 풀면 그 활동이 당겨진다", () => {
    const pinned = doc.activities.find((a) => a.constraint)!;
    const p = previewMove(doc, result, pinned.id, "2026-01-01");
    expect(p.effective < result.byId[pinned.id].es).toBe(true);
  });
});

describe("previewMove — 제자리", () => {
  it("있던 자리로 다시 놓으면 변화 없음이다", () => {
    const p = previewMove(doc, result, CHAIN, result.byId[CHAIN].es);
    expect(p.changed).toBe(false);
    expect(p.shifted).toHaveLength(0);
    expect(p.finishDelta).toBe(0);
  });
});

describe("previewMove — 경보", () => {
  it("여유를 다 쓰는 자리로 옮기면 임계경로에 오르는 것을 잡는다", () => {
    // 후행이 없는 활동은 프로젝트 종료까지 늦출 수 있다. 종료에 딱 맞게 밀면 여유가 0이 된다.
    const target = result.order.find((id) => result.byId[id].totalFloat > 0)!;
    const a = doc.activities.find((x) => x.id === target)!;
    const es = startOf(calendarOf(doc), result.projectFinish, a.duration, a.basis);

    const p = previewMove(doc, result, target, es);
    expect(p.nextResult.byId[target].totalFloat).toBe(0);
    expect(p.newlyCritical).toContain(target);
  });

  it("여유 안에서 움직이면 아무도 밀리지 않는다 — 그 사실을 보여주는 것도 미리보기의 일이다", () => {
    const target = result.order.find((id) => result.byId[id].totalFloat > 3)!;
    const p = previewMove(doc, result, target, addDays(result.byId[target].es, 1));
    expect(p.changed).toBe(true);
    expect(p.finishDelta).toBe(0);
    expect(p.newlyOverdue).toHaveLength(0);
  });

  it("목표일을 넘기면 newlyOverdue 로 잡는다", () => {
    const withDeadline = { ...doc, activities: doc.activities.map((a) => (a.id === "D4" ? { ...a, deadline: "2026-12-29" as const } : a)) };
    const base = schedule(withDeadline);
    expect(base.byId["D4"].totalFloat).toBeGreaterThanOrEqual(0);
    const p = previewMove(withDeadline, base, CHAIN, "2026-10-01");
    expect(p.newlyOverdue).toContain("D4");
  });
});

describe("describeMove", () => {
  it("밀림·따라 움직임·종료 지연을 한 줄로 말한다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-10-01");
    const text = describeMove(p);
    expect(text).toMatch(/따라 움직인다/);
    expect(text).toMatch(/종료 \d+일 밀림/);
  });

  it("막혔으면 이유를 먼저 말한다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-07-01");
    expect(describeMove(p)).toMatch(/^선행에 막혀/);
  });

  it("변화가 없으면 없다고 말한다", () => {
    const p = previewMove(doc, result, CHAIN, result.byId[CHAIN].es);
    expect(describeMove(p)).toBe("변화 없음");
  });
});

describe("previewMove — 주말과 선행을 구분한다", () => {
  it("주말에 놓으면 다음 근무일로 스냅하고, 그건 '막힌 것'이 아니다", () => {
    // 2026-09-19 는 토요일. 일정은 09-21(월)로 스냅한다.
    const p = previewMove(doc, result, CHAIN, "2026-09-19");
    expect(p.effective).toBe("2026-09-21");
    expect(p.snapped).toBe(true);
    expect(p.blocked).toBe(false);
    expect(describeMove(p)).toMatch(/^근무일이 아니라/);
  });

  it("근무일에 놓았는데도 뒤로 밀리면 그건 선행이 막은 것이다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-07-06");
    expect(p.snapped).toBe(false);
    expect(p.blocked).toBe(true);
  });

  it("근무일에 요청한 대로 앉으면 둘 다 아니다", () => {
    const p = previewMove(doc, result, CHAIN, "2026-10-01");
    expect(p.snapped).toBe(false);
    expect(p.blocked).toBe(false);
  });
});


describe("previewResize", () => {
  it("기간을 늘리면 후행이 따라 밀린다", () => {
    const p = previewResize(doc, result, CHAIN, 25);
    expect(p.from).toBe(doc.activities.find((a) => a.id === CHAIN)!.duration);
    expect(p.to).toBe(25);
    expect(p.changed).toBe(true);
    expect(p.shifted.length).toBeGreaterThan(0);
    expect(p.finishDelta).toBeGreaterThan(0);
    expect(() => validate(p.next)).not.toThrow();
  });

  it("기간을 줄이면 후행이 당겨진다", () => {
    const p = previewResize(doc, result, CHAIN, 5);
    expect(p.finishDelta).toBeLessThan(0);
    expect(p.shifted.every((m) => m.days < 0)).toBe(true);
  });

  it("같은 기간이면 변화 없음이고 원본을 그대로 돌려준다", () => {
    const current = doc.activities.find((a) => a.id === CHAIN)!.duration;
    const p = previewResize(doc, result, CHAIN, current);
    expect(p.changed).toBe(false);
    expect(p.next).toBe(doc);
    expect(p.shifted).toHaveLength(0);
  });

  it("기준(근무일/달력일)은 건드리지 않는다 — 외부 리드타임이 사내 근무일이 되면 안 된다", () => {
    const lead = doc.activities.find((a) => a.basis === "calendardays")!;
    const p = previewResize(doc, result, lead.id, 60);
    expect(p.next.activities.find((a) => a.id === lead.id)!.basis).toBe("calendardays");
  });

  it("음수·소수 기간을 거절한다", () => {
    expect(() => previewResize(doc, result, CHAIN, -1)).toThrow(/0 이상 정수/);
    expect(() => previewResize(doc, result, CHAIN, 1.5)).toThrow(/0 이상 정수/);
  });

  it("마일스톤은 기간을 조절할 수 없다", () => {
    const withMilestone = setActivityKind(doc, "A1", "milestone");
    const base = schedule(withMilestone);
    expect(() => previewResize(withMilestone, base, "A1", 3)).toThrow(/마일스톤/);
  });

  it("원본 문서를 건드리지 않는다", () => {
    const before = JSON.stringify(doc);
    previewResize(doc, result, CHAIN, 30);
    expect(JSON.stringify(doc)).toBe(before);
  });

  it("끈 자리의 날짜를 durationBetween 으로 옮기면 그 날에 끝난다", () => {
    const cal = calendarOf(doc);
    const a = doc.activities.find((x) => x.id === CHAIN)!;
    const es = result.byId[CHAIN].es;
    const target = "2026-10-30";
    const p = previewResize(doc, result, CHAIN, durationBetween(cal, es, target, a.basis));
    expect(p.nextResult.byId[CHAIN].ef).toBe(target);
  });
});

describe("describeResize", () => {
  it("기간 변화와 파급을 한 줄로 말한다", () => {
    const text = describeResize(previewResize(doc, result, CHAIN, 25));
    expect(text).toMatch(/^기간 \d+ → 25일/);
    expect(text).toMatch(/따라 움직인다/);
  });

  it("0으로 줄이면 그 뜻을 말해 준다", () => {
    expect(describeResize(previewResize(doc, result, CHAIN, 0))).toMatch(/^기간 0 — 하루에 끝난다/);
  });

  it("변화가 없으면 없다고 말한다", () => {
    const current = doc.activities.find((a) => a.id === CHAIN)!.duration;
    expect(describeResize(previewResize(doc, result, CHAIN, current))).toBe("변화 없음");
  });
});

describe("previewDrag — 화면 둘이 같이 쓰는 입구", () => {
  it("move 는 착수일을 옮긴다", () => {
    const p = previewDrag(doc, result, { activityId: CHAIN, mode: "move", anchor: result.byId[CHAIN].es, dayDelta: 14 });
    expect(p.mode).toBe("move");
    if (p.mode === "move") expect(p.requested).toBe(addDays(result.byId[CHAIN].es, 14));
  });

  it("resize 는 끈 자리의 날짜를 기간으로 바꾼다", () => {
    const a = doc.activities.find((x) => x.id === CHAIN)!;
    const ef = result.byId[CHAIN].ef;
    const p = previewDrag(doc, result, { activityId: CHAIN, mode: "resize", anchor: ef, dayDelta: 7 });
    expect(p.mode).toBe("resize");
    if (p.mode === "resize") {
      expect(p.from).toBe(a.duration);
      // 달력 7일을 늘렸으니 근무일 기준이면 7일보다 적게 는다
      expect(p.to).toBeGreaterThan(a.duration);
      expect(p.to - a.duration).toBeLessThanOrEqual(7);
    }
  });

  it("resize 를 왼쪽 끝까지 끌면 기간이 0이 된다", () => {
    const p = previewDrag(doc, result, { activityId: CHAIN, mode: "resize", anchor: result.byId[CHAIN].ef, dayDelta: -365 });
    if (p.mode === "resize") expect(p.to).toBe(0);
  });

  it("describeDrag 가 종류를 가려서 말한다", () => {
    const move = previewDrag(doc, result, { activityId: CHAIN, mode: "move", anchor: result.byId[CHAIN].es, dayDelta: 20 });
    const resize = previewDrag(doc, result, { activityId: CHAIN, mode: "resize", anchor: result.byId[CHAIN].ef, dayDelta: 20 });
    expect(describeDrag(move)).toMatch(/따라 움직인다/);
    expect(describeDrag(resize)).toMatch(/^기간 \d+ → \d+일/);
  });
});

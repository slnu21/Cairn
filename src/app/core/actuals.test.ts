/**
 * 실적(v6) — 계획을 덮는 두 날짜. 규칙은 `docs/design/decisions/0001-actuals.md`.
 */
import { describe, expect, it } from "vitest";
import { attention } from "./attention";
import { coverage } from "./coverage";
import { durationBetween } from "./calendar";
import { calendarOf, migrate, SCHEMA_VERSION, validate } from "./doc";
import { setActivityKind, setBaseline, updateActivity } from "./edit";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { previewDrag } from "./preview";
import { schedule } from "./schedule";
import { measuredActivities, toProjectTemplate } from "./template";
import { compareToBaseline } from "./baseline";

const doc = EQUIPMENT_INTRO_DOC;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

// B2 견적 요청·접수: 계획 2026-09-07 착수, 15 근무일, 후행 B3(기술 검토·업체 선정)
const PLAN = schedule(doc);

describe("착수 실적", () => {
  it("착수 실적이 있으면 ES 는 그 날이고 선행·제약을 보지 않는다", () => {
    const late = updateActivity(doc, "B2", { actualStart: "2026-09-14" });
    const s = schedule(late);
    expect(s.byId["B2"].es).toBe("2026-09-14");
    expect(s.byId["B2"].started).toBe(true);
    expect(s.byId["B2"].finished).toBe(false);
    // 후행이 밀린다
    expect(s.byId["B3"].es > PLAN.byId["B3"].es).toBe(true);
    // 선행보다 앞에 시작했다고 적어도 그대로 받는다 — 사실이다
    const early = updateActivity(doc, "B2", { actualStart: "2026-08-20" });
    expect(schedule(early).byId["B2"].es).toBe("2026-08-20");
  });

  it("착수 실적을 적으면 예정이던 상태가 진행으로 따라간다 — 반대는 하지 않는다", () => {
    const a = updateActivity(doc, "B3", { actualStart: "2026-10-01" });
    expect(a.activities.find((x) => x.id === "B3")?.status).toBe("doing");
    const b = updateActivity(doc, "B3", { status: "doing" });
    expect(b.activities.find((x) => x.id === "B3")?.actualStart).toBeUndefined();
  });

  it("주말에 시작했다고 적어도 스냅하지 않는다 — 실적은 사실이다", () => {
    const s = schedule(updateActivity(doc, "B2", { actualStart: "2026-09-12" })); // 토요일
    expect(s.byId["B2"].es).toBe("2026-09-12");
  });
});

describe("종료 실적", () => {
  it("종료 실적이 있으면 EF 는 그 날이고 후행은 거기서 출발한다", () => {
    const done = updateActivity(doc, "B2", { actualStart: "2026-09-07", actualFinish: "2026-10-06" });
    const s = schedule(done);
    expect(s.byId["B2"].ef).toBe("2026-10-06");
    expect(s.byId["B2"].finished).toBe(true);
    expect(s.byId["B3"].es > "2026-10-06").toBe(true);
    expect(done.activities.find((a) => a.id === "B2")?.status).toBe("done");
  });

  it("끝난 활동은 임계경로에 오르지 않는다 — 더 늦을 수 없다", () => {
    const done = updateActivity(doc, "B2", { actualStart: "2026-09-07", actualFinish: "2026-09-29" });
    const s = schedule(done);
    expect(PLAN.byId["B2"].critical).toBe(true);
    expect(s.byId["B2"].critical).toBe(false);
    expect(s.criticalPath).not.toContain("B2");
  });

  it("착수 실적 없이 종료 실적만 적는 것은 거절한다", () => {
    expect(() => updateActivity(doc, "B2", { actualFinish: "2026-09-29" })).toThrow(/착수 실적부터/);
    expect(() => updateActivity(doc, "B2", { actualStart: "2026-09-10", actualFinish: "2026-09-09" })).toThrow(/앞이다/);
    expect(() => updateActivity(doc, "B2", { actualStart: "어제" })).toThrow(/날짜가 아니다/);
  });

  it("완료로 바꿔도 종료 실적을 추측해 넣지 않는다", () => {
    const d = updateActivity(doc, "B2", { status: "done" });
    const a = d.activities.find((x) => x.id === "B2")!;
    expect(a.actualFinish).toBeUndefined();
    expect(schedule(d).byId["B2"].ef).toBe(PLAN.byId["B2"].ef);
  });

  it("마일스톤의 실적은 하루 — 착수 실적이 곧 종료 실적", () => {
    // 기존 게이트 A6 사양서 작성은 task 다. 마일스톤을 하나 만든다
    const ms = setActivityKind(updateActivity(doc, "A4", { duration: 0 }), "A4", "milestone");
    const dated = updateActivity(ms, "A4", { actualStart: "2026-08-03" });
    const a = dated.activities.find((x) => x.id === "A4")!;
    expect(a.actualFinish).toBe("2026-08-03");
    expect(a.status).toBe("done");
    expect(() => validate(dated)).not.toThrow();
  });

  it("실적을 지우면 계획으로 돌아간다", () => {
    const done = updateActivity(doc, "B2", { actualStart: "2026-09-07", actualFinish: "2026-10-06" });
    const back = updateActivity(done, "B2", { actualStart: null, actualFinish: null });
    const a = back.activities.find((x) => x.id === "B2")!;
    expect("actualStart" in a).toBe(false);
    expect(schedule(back).byId["B2"].ef).toBe(PLAN.byId["B2"].ef);
  });
});

describe("실적과 다른 계산", () => {
  it("시작한 활동에는 착수 기한 경보가 없고, 리드타임 경보에도 오르지 않는다", () => {
    // C1 장비 제작(달력일 42일)을 시작한 것으로
    const started = updateActivity(doc, "C1", { actualStart: "2026-10-14" });
    const today = "2026-11-02";
    const s = schedule(started, { today });
    expect(s.alerts.some((a) => a.kind !== "cycle" && a.activityId === "C1")).toBe(false);
    const items = attention({ doc: started, result: s, coverage: coverage(started), today });
    expect(items.some((i) => i.activityId === "C1" && i.kind === "long-lead")).toBe(false);
    // 시작하지 않았으면 리드타임 경보가 있다
    const plain = attention({ doc, result: schedule(doc, { today }), coverage: coverage(doc), today });
    expect(plain.some((i) => i.activityId === "C1")).toBe(true);
  });

  it("기준 계획 대비 밀림은 실적을 반영한다 — 기준은 계획, 지금은 사실", () => {
    const frozen = setBaseline(doc, { savedAt: "2026-09-01" });
    const late = updateActivity(frozen, "B2", { actualStart: "2026-09-07", actualFinish: "2026-10-13" });
    const diff = compareToBaseline(late, late.baseline!, schedule(late));
    expect(diff.finishShift).toBeGreaterThan(0);
    // 기준 계획에는 실적이 담기지 않는다
    expect(late.baseline!.activities.every((a) => !("actualStart" in a))).toBe(true);
  });

  it("시작한 활동을 끌면 착수 실적이 움직이고, 끝난 활동의 끝을 끌면 종료 실적이 움직인다", () => {
    const started = updateActivity(doc, "B2", { actualStart: "2026-09-14" });
    const r = schedule(started);
    const move = previewDrag(started, r, { activityId: "B2", mode: "move", anchor: "2026-09-14", dayDelta: 2 });
    expect(move.changed).toBe(true);
    expect(move.next.activities.find((a) => a.id === "B2")?.actualStart).toBe("2026-09-16");
    expect(move.next.activities.find((a) => a.id === "B2")?.constraint).toBeUndefined();

    const done = updateActivity(doc, "B2", { actualStart: "2026-09-07", actualFinish: "2026-09-29" });
    const rd = schedule(done);
    const resize = previewDrag(done, rd, { activityId: "B2", mode: "resize", anchor: "2026-09-29", dayDelta: 3 });
    const after = resize.next.activities.find((a) => a.id === "B2")!;
    expect(after.actualFinish! > "2026-09-29").toBe(true);
    expect(after.duration).toBe(15); // 계획 기간은 그대로
  });

  it("템플릿으로 뽑을 때 실적 소요를 쓰면 표준이 경험으로 바뀐다", () => {
    const done = updateActivity(doc, "B2", { actualStart: "2026-09-07", actualFinish: "2026-10-06" });
    // 예시 캘린더는 추석 이틀(9/24·25)을 쉰다 — 근무일로 세면 22 가 아니라 20
    const measured = durationBetween(calendarOf(done), "2026-09-07", "2026-10-06", "workdays");
    expect(measured).toBe(20);
    expect(measuredActivities(done)).toBe(1);
    const meta = { id: "t", name: "t", version: 1, description: "" };
    const plan = toProjectTemplate(done, meta);
    const actual = toProjectTemplate(done, meta, { durations: "actual" });
    expect(plan.items.find((i) => i.id === "rfq")?.duration).toBe(15);
    expect(actual.items.find((i) => i.id === "rfq")?.duration).toBe(measured);
    // 실적 없는 활동은 계획값 그대로
    expect(actual.items.find((i) => i.id === "spec")?.duration).toBe(plan.items.find((i) => i.id === "spec")?.duration);
  });
});

describe("스키마 v6", () => {
  it("v5 문서는 그대로 열리고 v6 이 된다", () => {
    const v5 = { ...clone(doc), schemaVersion: 5 };
    const opened = migrate(v5);
    expect(opened.schemaVersion).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBe(6);
  });

  it("검증: 잘못된 실적 날짜·순서·마일스톤 이틀 실적을 잡는다", () => {
    const d = clone(doc) as Record<string, any>;
    d.activities[0].actualStart = "2026-13-01";
    d.activities[1].actualStart = "2026-09-10";
    d.activities[1].actualFinish = "2026-09-09";
    expect(() => validate(d)).toThrow(/착수 실적이 날짜가 아니다|앞이다/);
  });
});

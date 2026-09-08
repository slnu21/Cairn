import { describe, expect, it } from "vitest";
import type { Activity, CairnDoc, Link, LinkType } from "./doc";
import { schedule } from "./schedule";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";

// ── 합성 문서 만들기 ───────────────────────────────────────────────────────
const act = (id: string, duration: number, extra: Partial<Activity> = {}): Activity => ({
  id,
  phaseId: "P",
  name: id,
  kind: "task",
  adoption: "adopted",
  status: "todo",
  duration,
  basis: "workdays",
  ...extra,
});

const link = (from: string, to: string, type: LinkType = "FS", lag = 0): Link => ({
  id: `${from}-${to}`,
  from,
  to,
  type,
  lag,
});

const tiny = (activities: Activity[], links: Link[], start = "2026-09-07"): CairnDoc => ({
  schemaVersion: 2,
  template: [],
  project: { name: "테스트", anchor: { start }, calendarId: "c" },
  phases: [{ id: "P", name: "P", order: 1, color: "#2B5FA8" }],
  activities,
  links,
  gates: [],
  calendars: [{ id: "c", weekMask: "1111100", holidays: [] }],
});

// ── 설비 도입 픽스처 ───────────────────────────────────────────────────────
describe("설비 도입 프로젝트", () => {
  const r = schedule(EQUIPMENT_INTRO_DOC);

  it("선행이 없는 활동은 프로젝트 시작일에 붙는다", () => {
    expect(r.byId.A1.es).toBe("2026-07-06");
    expect(r.byId.A1.ef).toBe("2026-07-10");
  });

  it("FS는 선행이 끝난 다음 근무일에 시작한다 — 주말을 건너뛴다", () => {
    expect(r.byId.A2.es).toBe("2026-07-13"); // 7/10(금) 다음 근무일
    expect(r.byId.A2.ef).toBe("2026-07-24");
  });

  it("SS + 간격은 선행의 착수일을 기준으로 잰다", () => {
    // A2가 7/13에 시작하고 간격 5근무일 → A3는 7/20
    expect(r.byId.A3.es).toBe("2026-07-20");
    expect(r.byId.A3.ef).toBe("2026-08-07");
  });

  it("FS + 간격은 선행 종료 다음 근무일에서 더 민다", () => {
    expect(r.byId.A4.es).toBe("2026-07-27");
    expect(r.byId.A4.ef).toBe("2026-08-05");
  });

  it("선행이 여럿이면 가장 늦은 쪽을 따른다", () => {
    // A3는 8/7, A4는 8/5에 끝난다 → 늦은 A3 기준
    expect(r.byId.A5.es).toBe("2026-08-10");
    expect(r.byId.A5.ef).toBe("2026-08-21");
  });

  it("휴일이 기간을 민다", () => {
    // 견적 접수 15근무일, 9/7 착수. 9/24·9/25가 휴일이라 9/25가 아니라 9/29에 끝난다
    expect(r.byId.B2.es).toBe("2026-09-07");
    expect(r.byId.B2.ef).toBe("2026-09-29");
  });

  it("달력일 기준 활동은 주말·휴일을 세지 않고 흐른다", () => {
    // 제작 42일(달력). 착수는 근무일이지만 진행은 달력일이다
    expect(r.byId.C1.es).toBe("2026-10-14");
    expect(r.byId.C1.ef).toBe("2026-11-24");
  });

  it("프로젝트 종료일은 가장 늦은 종료다", () => {
    expect(r.projectStart).toBe("2026-07-06");
    expect(r.projectFinish).toBe("2027-01-22");
  });

  it("총여유는 근무일로 잰다", () => {
    expect(r.byId.A4.totalFloat).toBe(2); // 기술 조사
    expect(r.byId.C2.totalFloat).toBe(9); // 부대공사 설계
    expect(r.byId.C3.totalFloat).toBe(9); // 부대공사 시공
    expect(r.byId.D3.totalFloat).toBe(2); // 검사 성능 검증
    expect(r.byId.B2.totalFloat).toBe(0); // 견적 접수 — 임계
  });

  it("여유가 있는 활동은 임계경로에서 빠진다", () => {
    expect(r.byId.B2.critical).toBe(true);
    expect(r.byId.C2.critical).toBe(false);
    for (const id of ["A1", "A2", "A3", "A5", "B1", "B2", "B3", "B4", "C1", "C4", "D1", "D2", "D4", "E1", "E2", "E3"]) {
      expect(r.criticalPath).toContain(id);
    }
    for (const id of ["A4", "C2", "C3", "D3"]) {
      expect(r.criticalPath).not.toContain(id);
    }
  });

  it("해당없음으로 결정한 항목은 일정에서 빠진다", () => {
    for (const id of ["N1", "N2", "N3", "N4"]) expect(r.byId[id]).toBeUndefined();
  });

  it("미결정 항목은 아직 빠질지 모르므로 일정에 남긴다", () => {
    expect(r.byId.X1.es).toBe("2026-11-09"); // SNET 제약을 따른다
    expect(r.byId.X2.es).toBe("2026-10-26");
    expect(r.byId.X3.es).toBe("2026-12-21");
  });

  it("사이클이 없다", () => {
    expect(r.cycles).toEqual([]);
  });

  it("시작일을 바꾸면 전체가 따라 움직인다 — 파생값을 저장하지 않는 이유다", () => {
    const later = {
      ...EQUIPMENT_INTRO_DOC,
      project: { ...EQUIPMENT_INTRO_DOC.project, anchor: { start: "2026-07-13" } },
    };
    const shifted = schedule(later);
    expect(shifted.byId.A1.es).toBe("2026-07-13"); // 한 주 뒤
    expect(shifted.byId.A1.ef).toBe("2026-07-17");
    expect(shifted.projectFinish).not.toBe(r.projectFinish);
    // 여유 구조는 그대로다 — 전체가 통째로 밀렸을 뿐이다
    expect(shifted.byId.C2.totalFloat).toBe(r.byId.C2.totalFloat);
    expect(shifted.criticalPath).toEqual(r.criticalPath);
  });

  it("시작일이 주말이면 다음 근무일로 스냅한다", () => {
    const weekend = {
      ...EQUIPMENT_INTRO_DOC,
      project: { ...EQUIPMENT_INTRO_DOC.project, anchor: { start: "2026-07-11" } }, // 토
    };
    expect(schedule(weekend).projectStart).toBe("2026-07-13"); // 월
  });
});

// ── 관계 유형 ──────────────────────────────────────────────────────────────
describe("FF / SF는 종료를 제약한다", () => {
  it("FF가 종료를 밀면 착수도 되짚어 다시 잡는다", () => {
    // A: 9/7~9/11. B는 3일짜리라 그냥 두면 9/7~9/9에 끝나지만 FF 때문에 9/11까지 가야 한다
    const r = schedule(tiny([act("A", 5), act("B", 3)], [link("A", "B", "FF", 0)]));
    expect(r.byId.A.ef).toBe("2026-09-11");
    expect(r.byId.B.es).toBe("2026-09-09");
    expect(r.byId.B.ef).toBe("2026-09-11");
  });

  it("SF는 선행의 착수일을 기준으로 후행의 종료를 민다", () => {
    const r = schedule(tiny([act("A", 5), act("B", 3)], [link("A", "B", "SF", 5)]));
    expect(r.byId.B.ef).toBe("2026-09-14");
    expect(r.byId.B.es).toBe("2026-09-10");
  });

  it("음수 간격은 후행을 앞당긴다", () => {
    // FS 간격 -1이면 선행이 끝나는 날 같이 시작할 수 있다
    const r = schedule(tiny([act("A", 5), act("B", 3)], [link("A", "B", "FS", -1)]));
    expect(r.byId.A.ef).toBe("2026-09-11");
    expect(r.byId.B.es).toBe("2026-09-11");
  });
});

// ── 순환 의존 ──────────────────────────────────────────────────────────────
describe("순환 의존", () => {
  // A → B → C → A 로 서로를 기다린다. D는 사이클 밖이라 정상적으로 잡혀야 한다.
  const r = schedule(
    tiny(
      [act("A", 2), act("B", 2), act("C", 2), act("D", 2)],
      [link("A", "B"), link("B", "C"), link("C", "A")],
    ),
  );

  it("사이클에 걸린 활동을 찾아낸다", () => {
    expect(r.cycles).toHaveLength(1);
    expect([...r.cycles[0]].sort()).toEqual(["A", "B", "C"]);
  });

  it("사이클은 순서를 정할 수 없으므로 일정에서 뺀다", () => {
    expect(r.order).toEqual(["D"]);
    expect(r.byId.A).toBeUndefined();
  });

  it("경보로 알린다", () => {
    expect(r.alerts).toContainEqual({ kind: "cycle", activityIds: expect.any(Array) });
  });
});

// ── 목표일 ─────────────────────────────────────────────────────────────────
describe("deadline", () => {
  it("목표일을 못 맞추면 총여유가 음수가 되고 앞으로 번진다", () => {
    const r = schedule(
      tiny([act("A", 5), act("B", 5, { deadline: "2026-09-16" })], [link("A", "B")]),
    );
    expect(r.byId.B.ef).toBe("2026-09-18"); // 실제로는 9/18에 끝난다
    expect(r.byId.B.totalFloat).toBe(-2); // 목표보다 2 근무일 늦다
    expect(r.byId.A.totalFloat).toBe(-2); // 선행에도 그대로 번진다
  });

  it("목표일이 계획보다 늦어도 여유를 만들어주지는 않는다", () => {
    // 총여유는 프로젝트 종료 기준으로 잰다(표준 CPM). deadline은 조이기만 하고 늘리지 않는다.
    // 늘려주면 목표일이 넉넉한 순간 임계경로가 통째로 사라져서
    // "이게 밀리면 다 밀린다"는 신호가 죽는다.
    const r = schedule(
      tiny([act("A", 5), act("B", 5, { deadline: "2026-09-25" })], [link("A", "B")]),
    );
    expect(r.byId.B.totalFloat).toBe(0);
    expect(r.byId.B.critical).toBe(true);
  });
});

// ── 경보 ───────────────────────────────────────────────────────────────────
describe("경보", () => {
  it("최종 착수일이 지났으면 지연으로 본다", () => {
    const r = schedule(tiny([act("A", 5)], []), { today: "2026-09-14" });
    expect(r.alerts).toContainEqual({ kind: "late", activityId: "A", days: 5 });
  });

  it("최종 착수일이 곧 오면 임박으로 본다", () => {
    const r = schedule(tiny([act("A", 5)], []), { today: "2026-09-04" });
    expect(r.alerts).toContainEqual({ kind: "start-soon", activityId: "A", days: 1 });
  });

  it("이미 끝난 활동은 알리지 않는다", () => {
    const r = schedule(tiny([act("A", 5, { status: "done" })], []), { today: "2026-09-14" });
    expect(r.alerts).toEqual([]);
  });

  it("오늘을 주지 않으면 경보를 내지 않는다", () => {
    const r = schedule(tiny([act("A", 5)], []));
    expect(r.alerts).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { attention } from "./attention";
import { coverage } from "./coverage";
import {
  buildDashboard,
  dashboardRow,
  dashboardTotals,
  sortDashboard,
  type DashboardEntry,
  type DashboardRow,
} from "./dashboard";
import { setAdoption } from "./decisions";
import { migrate, type CairnDoc } from "./doc";
import { addActivity, setBaseline, updateActivity } from "./edit";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { blankProject } from "./template";

const SRC = { path: "C:\\proj\\a.cairn", fileName: "a.cairn" };
/** 견적 접수(B2)가 하루 늦은 날 — `attention.test.ts` 와 같은 날짜. */
const LATE_DAY = "2026-09-08";
const parse = (text: string) => migrate(JSON.parse(text));
const text = (doc: CairnDoc) => JSON.stringify(doc);

describe("행 하나 — 파일을 열었을 때 화면이 보이는 숫자와 같다", () => {
  const row = dashboardRow(EQUIPMENT_INTRO_DOC, SRC, LATE_DAY);
  const result = schedule(EQUIPMENT_INTRO_DOC, { today: LATE_DAY });
  const items = attention({ doc: EQUIPMENT_INTRO_DOC, result, coverage: coverage(EQUIPMENT_INTRO_DOC), today: LATE_DAY });

  it("종료 예정은 schedule 의 projectFinish 그대로다", () => {
    expect(row.finish).toBe(result.projectFinish);
  });

  it("지연·미정·게이트는 오늘 화면과 같은 규칙으로 센다", () => {
    expect(row.late).toBe(result.alerts.filter((a) => a.kind === "late").length);
    expect(row.late).toBe(1);
    expect(row.undecided).toBe(coverage(EQUIPMENT_INTRO_DOC).undecided);
    expect(row.undecided).toBe(3);
    expect(row.gatesUnmet).toBe(items.filter((i) => i.kind === "gate").length);
  });

  it("지금 봐야 할 것이 있으면 urgent — 오늘 탭의 빨간 점과 같은 기준", () => {
    expect(row.urgent).toBe(items.some((i) => i.severity === 3));
    expect(row.urgent).toBe(true);
    expect(dashboardRow(EQUIPMENT_INTRO_DOC, SRC, "2026-07-06").urgent).toBe(false);
  });

  it("이름·코드·담당자·파일 정보를 들고 있다", () => {
    expect(row.name).toBe("A라인 비전검사기 도입");
    expect(row.code).toBe("EQ-2026-014");
    expect(row.owner).toBe("PM");
    expect(row.path).toBe(SRC.path);
    expect(row.fileName).toBe("a.cairn");
  });

  it("진척은 해당없음을 빼고 센다", () => {
    const active = EQUIPMENT_INTRO_DOC.activities.filter((a) => a.adoption !== "na");
    expect(row.total).toBe(active.length);
    expect(row.done).toBe(active.filter((a) => a.status === "done").length);
    expect(row.total).toBeLessThan(EQUIPMENT_INTRO_DOC.activities.length);
  });

  it("기준 계획이 없으면 기준 대비도 없다", () => {
    expect(row.baselineShift).toBeUndefined();
    expect(row.baselineLabel).toBeUndefined();
  });
});

describe("다음 착수 기한", () => {
  it("아직 손대지 않은 활동 중 가장 이른 착수 기한이다", () => {
    const row = dashboardRow(EQUIPMENT_INTRO_DOC, SRC, LATE_DAY);
    const result = schedule(EQUIPMENT_INTRO_DOC, { today: LATE_DAY });
    const candidates = EQUIPMENT_INTRO_DOC.activities
      .filter((a) => a.adoption !== "na" && a.status !== "done" && !a.actualStart && result.byId[a.id])
      .map((a) => result.byId[a.id].ls)
      .sort();
    expect(row.nextStart?.date).toBe(candidates[0]);
    expect(row.nextStart?.activityName).toMatch(/\S/);
  });

  it("기한을 넘겼으면 남은 날이 음수다", () => {
    const row = dashboardRow(EQUIPMENT_INTRO_DOC, SRC, LATE_DAY);
    // B2 는 진행 중(실적 없음)이라 후보다. 하루 늦었으니 -1
    expect(row.nextStart?.activityId).toBe("B2");
    expect(row.nextStart?.daysLeft).toBe(-1);
  });

  it("착수 실적이 있는 활동은 후보가 아니다 — 이미 시작했다", () => {
    const started = updateActivity(EQUIPMENT_INTRO_DOC, "B2", { actualStart: "2026-09-01" });
    const row = dashboardRow(started, SRC, LATE_DAY);
    expect(row.nextStart?.activityId).not.toBe("B2");
    expect(row.late).toBe(0);
  });

  it("전부 끝났으면 없다", () => {
    let doc = blankProject({ name: "끝난 프로젝트", start: "2026-01-05" });
    const added = addActivity(doc, { phaseId: "P1", name: "유일한 일" });
    doc = updateActivity(added.doc, added.id, { actualStart: "2026-01-05", actualFinish: "2026-01-09" });
    const row = dashboardRow(doc, SRC, "2026-03-02");
    expect(row.nextStart).toBeUndefined();
    expect(row.done).toBe(1);
    expect(row.total).toBe(1);
    expect(row.finish).toBe("2026-01-09");
  });

  it("해당없음으로 접은 활동은 후보가 아니다", () => {
    const doc = EQUIPMENT_INTRO_DOC;
    const before = dashboardRow(doc, SRC, LATE_DAY).nextStart!;
    const folded = setAdoption(doc, before.activityId, "na", "이번엔 뺀다");
    expect(dashboardRow(folded, SRC, LATE_DAY).nextStart?.activityId).not.toBe(before.activityId);
  });
});

describe("실적과 기준 계획", () => {
  it("착수 실적이 늦으면 종료 예정이 밀린다 — 실적은 계획을 덮는다(ADR 0001)", () => {
    const plan = dashboardRow(EQUIPMENT_INTRO_DOC, SRC, LATE_DAY);
    const slipped = updateActivity(EQUIPMENT_INTRO_DOC, "B2", { actualStart: "2026-09-14" });
    const row = dashboardRow(slipped, SRC, LATE_DAY);
    expect(row.finish > plan.finish).toBe(true);
  });

  it("기준 계획이 있으면 종료 밀림(근무일)과 이름을 든다", () => {
    const based = setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: "2026-09-01", label: "계약 시점" });
    expect(dashboardRow(based, SRC, LATE_DAY).baselineShift).toBe(0);
    const slipped = updateActivity(based, "B2", { actualStart: "2026-09-14" });
    const row = dashboardRow(slipped, SRC, LATE_DAY);
    expect(row.baselineShift).toBeGreaterThan(0);
    expect(row.baselineLabel).toBe("계약 시점");
  });
});

describe("파일 목록 → 현황판", () => {
  it("깨진 파일 하나가 나머지를 막지 않는다 — 실패도 한 줄이다", () => {
    const entries = buildDashboard(
      [
        { path: "1", fileName: "a.cairn", text: text(EQUIPMENT_INTRO_DOC) },
        { path: "2", fileName: "b.cairn", text: "{ 이건 JSON 이 아니다" },
        { path: "3", fileName: "c.cairn", error: "읽지 못했다: 권한 없음" },
        { path: "4", fileName: "d.cairn", text: JSON.stringify({ schemaVersion: 99 }) },
      ],
      { today: LATE_DAY, parse },
    );
    expect(entries.map((e) => e.kind)).toEqual(["row", "error", "error", "error"]);
    expect(entries[1]).toMatchObject({ path: "2", fileName: "b.cairn" });
    expect((entries[2] as { message: string }).message).toBe("읽지 못했다: 권한 없음");
    expect((entries[3] as { message: string }).message).toMatch(/v99/);
  });

  it("입력 순서를 지킨다", () => {
    const docs = ["가", "나", "다"].map((n) => ({ ...EQUIPMENT_INTRO_DOC, project: { ...EQUIPMENT_INTRO_DOC.project, name: n } }));
    const entries = buildDashboard(
      docs.map((d, i) => ({ path: String(i), fileName: `${i}.cairn`, text: text(d) })),
      { today: LATE_DAY, parse },
    );
    expect(entries.map((e) => (e.kind === "row" ? e.row.name : "?"))).toEqual(["가", "나", "다"]);
  });

  it("합계", () => {
    const entries = buildDashboard(
      [
        { path: "1", fileName: "a.cairn", text: text(EQUIPMENT_INTRO_DOC) },
        { path: "2", fileName: "b.cairn", text: text(EQUIPMENT_INTRO_DOC) },
        { path: "3", fileName: "c.cairn", error: "없다" },
      ],
      { today: LATE_DAY, parse },
    );
    const totals = dashboardTotals(entries);
    // 9/8 에는 업체 선정 게이트(B4)가 창 안에 들어와 있고 필수 조건 3개가 남아 있다 — 프로젝트마다 1
    expect(totals).toEqual({ projects: 2, errors: 1, undecided: 6, late: 2, gatesUnmet: 2, urgent: 2 });
  });
});

describe("정렬", () => {
  const row = (name: string, patch: Partial<DashboardRow>): DashboardEntry => ({
    kind: "row",
    row: {
      path: name,
      fileName: `${name}.cairn`,
      name,
      finish: "2026-12-31",
      undecided: 0,
      late: 0,
      gatesUnmet: 0,
      urgent: false,
      done: 0,
      total: 1,
      ...patch,
    },
  });
  const broken: DashboardEntry = { kind: "error", path: "x", fileName: "x.cairn", message: "깨짐" };
  const entries: DashboardEntry[] = [
    row("조용한", { finish: "2026-10-01", nextStart: { activityId: "a", activityName: "a", date: "2026-09-20", daysLeft: 9 } }),
    broken,
    row("미정만", { undecided: 4, finish: "2026-11-01", baselineShift: 3 }),
    row("지연", { late: 2, finish: "2027-01-15", baselineShift: -1, nextStart: { activityId: "b", activityName: "b", date: "2026-09-01", daysLeft: -4 } }),
    row("게이트", { gatesUnmet: 1, finish: "2026-09-30", baselineShift: 0 }),
  ];
  const names = (sorted: DashboardEntry[]) => sorted.map((e) => (e.kind === "row" ? e.row.name : `!${e.fileName}`));

  it("기본은 급한 순 — 지연 → 게이트 → 미정 → 착수 기한이 가까운 것", () => {
    expect(names(sortDashboard(entries, "urgency"))).toEqual(["지연", "게이트", "미정만", "조용한", "!x.cairn"]);
  });

  it("오류 행은 어느 열·방향이든 맨 뒤다", () => {
    for (const key of ["urgency", "name", "finish", "undecided", "late", "gatesUnmet", "baselineShift", "nextStart"] as const) {
      for (const dir of ["asc", "desc"] as const) {
        const sorted = names(sortDashboard(entries, key, dir));
        expect(sorted[sorted.length - 1], `${key} ${dir}`).toBe("!x.cairn");
      }
    }
  });

  it("종료 예정은 앞선 것부터, 뒤집으면 늦은 것부터", () => {
    expect(names(sortDashboard(entries, "finish"))).toEqual(["게이트", "조용한", "미정만", "지연", "!x.cairn"]);
    expect(names(sortDashboard(entries, "finish", "desc"))).toEqual(["지연", "미정만", "조용한", "게이트", "!x.cairn"]);
  });

  it("값이 없는 행(기준 계획 없음)은 방향과 무관하게 뒤로 간다 — 앞에 오면 0 으로 읽힌다", () => {
    expect(names(sortDashboard(entries, "baselineShift"))).toEqual(["미정만", "게이트", "지연", "조용한", "!x.cairn"]);
    expect(names(sortDashboard(entries, "baselineShift", "asc"))).toEqual(["지연", "게이트", "미정만", "조용한", "!x.cairn"]);
    expect(names(sortDashboard(entries, "nextStart"))).toEqual(["지연", "조용한", "게이트", "미정만", "!x.cairn"]);
    expect(names(sortDashboard(entries, "nextStart", "desc")).slice(0, 2)).toEqual(["조용한", "지연"]);
  });

  it("이름순은 한국어 정렬이고 같은 값은 이름으로 고정된다", () => {
    expect(names(sortDashboard(entries, "name"))).toEqual(["게이트", "미정만", "조용한", "지연", "!x.cairn"]);
    // 지연·게이트·미정이 전부 0 인 두 행은 이름순
    const tied = [row("나", {}), row("가", {})];
    expect(names(sortDashboard(tied, "late"))).toEqual(["가", "나"]);
  });

  it("원본을 건드리지 않는다", () => {
    const before = names(entries);
    sortDashboard(entries, "late");
    expect(names(entries)).toEqual(before);
  });
});

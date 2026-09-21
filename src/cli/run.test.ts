import { describe, expect, it } from "vitest";

import { parseDoc, serializeDoc } from "../app/io/serialize";
import { EQUIPMENT_INTRO_DOC } from "../app/core/fixtures/equipmentIntro";
import { BUILT_IN_TEMPLATES } from "../app/core/templates";
import { run, templatesMarkdown, type CliIo } from "./run";

/** 메모리 파일시스템. 쓴 횟수를 세어 "규칙 위반은 쓰지 않는다"를 확인한다. */
function memIo(files: Record<string, string> = {}, today = "2026-10-12"): CliIo & { files: Record<string, string>; writes: number } {
  const io = {
    files: { ...files },
    writes: 0,
    today,
    read(path: string) {
      if (!(path in io.files)) throw new Error(`읽을 수 없다: ${path}`);
      return io.files[path];
    },
    write(path: string, text: string) {
      io.files[path] = text;
      io.writes++;
    },
    exists: (path: string) => path in io.files,
  };
  return io;
}

const FIXTURE = serializeDoc(EQUIPMENT_INTRO_DOC);
const withFixture = () => memIo({ "p.cairn": FIXTURE });
const docOf = (io: ReturnType<typeof memIo>, path = "p.cairn") => parseDoc(io.files[path]);

describe("run — 사용법", () => {
  it("인자가 없거나 help 면 도움말", () => {
    expect(run([], memIo()).out).toMatch(/cairn templates/);
    expect(run(["help"], memIo()).code).toBe(0);
  });

  it("모르는 명령은 exit 1 + 도움말", () => {
    const r = run(["frobnicate"], memIo());
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/모르는 명령/);
  });

  it("--today 는 YYYY-MM-DD 만 받는다", () => {
    const r = run(["show", "p.cairn", "--today", "10/12"], withFixture());
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/YYYY-MM-DD/);
  });
});

describe("templates", () => {
  it("내장 다섯 개를 표로", () => {
    const r = run(["templates"], memIo());
    expect(r.code).toBe(0);
    for (const t of BUILT_IN_TEMPLATES) expect(r.out).toContain(t.id);
  });

  it("--json 은 메타 배열", () => {
    const list = JSON.parse(run(["templates", "--json"], memIo()).out);
    expect(list).toHaveLength(BUILT_IN_TEMPLATES.length);
    expect(list[0]).toMatchObject({ id: "equipment-intro", items: expect.any(Number) });
  });

  it("id 를 주면 항목 상세, --json 이면 템플릿 원본", () => {
    expect(run(["templates", "poc"], memIo()).out).toMatch(/success-criteria.*게이트|3개 조건/);
    const t = JSON.parse(run(["templates", "poc", "--json"], memIo()).out);
    expect(t.id).toBe("poc");
    expect(t.items.length).toBeGreaterThan(10);
  });

  it("없는 id 는 exit 1", () => {
    expect(run(["templates", "nope"], memIo()).code).toBe(1);
  });

  it("--md 는 참고 문서 — 모든 템플릿·항목 id 가 들어 있다", () => {
    const md = run(["templates", "--md"], memIo()).out;
    expect(md).toBe(templatesMarkdown(BUILT_IN_TEMPLATES));
    for (const t of BUILT_IN_TEMPLATES) {
      expect(md).toContain(`## \`${t.id}\``);
      for (const i of t.items) expect(md).toContain(`\`${i.id}\``);
    }
  });
});

describe("new", () => {
  it("템플릿에서 만들어 파일에 쓴다 — 필수는 적용, 나머지는 미정으로 시작", () => {
    const io = memIo();
    const r = run(["new", "--template", "poc", "--name", "PoC", "--start", "2026-10-05", "--code", "P-1", "--out", "n.cairn"], io);
    expect(r.code, r.err).toBe(0);
    const doc = docOf(io, "n.cairn");
    expect(doc.project).toMatchObject({ name: "PoC", code: "P-1", anchor: { start: "2026-10-05" } });
    expect(doc.activities.filter((a) => a.adoption === "undecided").length).toBeGreaterThan(0);
    expect(doc.activities.every((a) => a.adoption !== "na")).toBe(true);
    expect(r.out).toMatch(/미정 \d+/);
  });

  it("--out 이 없으면 표준 출력으로 문서를 준다", () => {
    const io = memIo();
    const r = run(["new", "--template", "poc", "--name", "PoC", "--start", "2026-10-05"], io);
    expect(io.writes).toBe(0);
    expect(parseDoc(r.out).project.name).toBe("PoC");
  });

  it("있는 파일은 --force 없이 덮어쓰지 않는다", () => {
    const io = memIo({ "n.cairn": "x" });
    const r = run(["new", "--template", "poc", "--name", "PoC", "--start", "2026-10-05", "--out", "n.cairn"], io);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/--force/);
    expect(io.files["n.cairn"]).toBe("x");
    expect(run(["new", "--template", "poc", "--name", "PoC", "--start", "2026-10-05", "--out", "n.cairn", "--force"], io).code).toBe(0);
  });

  it("캘린더는 앱과 같은 기본값 — 한국 공휴일이 들어 있고 --no-holidays 로 뺀다", () => {
    const io = memIo();
    run(["new", "--template", "poc", "--name", "X", "--start", "2026-10-05", "--out", "h.cairn"], io);
    run(["new", "--template", "poc", "--name", "X", "--start", "2026-10-05", "--out", "n.cairn", "--no-holidays"], io);
    expect(docOf(io, "h.cairn").calendars[0].holidays.length).toBeGreaterThan(10);
    expect(docOf(io, "n.cairn").calendars[0].holidays).toEqual([]);
  });

  it("--blank 는 단계 하나뿐인 빈 프로젝트", () => {
    const io = memIo();
    run(["new", "--blank", "--name", "빈", "--start", "2026-10-05", "--out", "b.cairn"], io);
    const doc = docOf(io, "b.cairn");
    expect(doc.template).toEqual([]);
    expect(doc.phases).toHaveLength(1);
  });

  it(".cairnt 파일을 템플릿으로 받는다", () => {
    const io = memIo({ "my.cairnt": JSON.stringify(BUILT_IN_TEMPLATES[3]) });
    const r = run(["new", "--template", "my.cairnt", "--name", "X", "--start", "2026-10-05", "--out", "x.cairn"], io);
    expect(r.code, r.err).toBe(0);
    expect(docOf(io, "x.cairn").project.templateRef?.id).toBe("poc");
  });

  it("이름·착수일이 없으면 만들지 않는다", () => {
    expect(run(["new", "--template", "poc", "--start", "2026-10-05"], memIo()).err).toMatch(/--name/);
    expect(run(["new", "--template", "poc", "--name", "X"], memIo()).err).toMatch(/--start/);
    expect(run(["new", "--name", "X", "--start", "2026-10-05"], memIo()).err).toMatch(/--template/);
  });
});

describe("validate", () => {
  it("멀쩡한 문서는 OK 와 요약", () => {
    const r = run(["validate", "p.cairn"], withFixture());
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^OK — .*활동 \d+/);
  });

  it("사유 없는 해당없음은 문제 목록과 exit 1 — 이 앱의 요지", () => {
    const broken = JSON.parse(FIXTURE);
    delete broken.activities.find((a: { adoption: string }) => a.adoption === "na").naReason;
    const io = memIo({ "p.cairn": JSON.stringify(broken) });
    const r = run(["validate", "p.cairn"], io);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/사유/);
    const j = run(["validate", "p.cairn", "--json"], io);
    expect(JSON.parse(j.out)).toMatchObject({ ok: false, problems: [expect.stringMatching(/사유/)] });
  });

  it("JSON 이 아니면 그렇다고 말한다", () => {
    const r = run(["validate", "p.cairn"], memIo({ "p.cairn": "{ 반쯤" }));
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/JSON/);
  });

  it("없는 파일", () => {
    expect(run(["validate", "없다.cairn"], memIo()).err).toMatch(/읽을 수 없다/);
  });
});

describe("show / schedule / coverage / today", () => {
  it("show 는 머리·활동 표·점검 요약을 한 번에", () => {
    const r = run(["show", "p.cairn"], withFixture());
    expect(r.code).toBe(0);
    expect(r.out).toContain(EQUIPMENT_INTRO_DOC.project.name);
    expect(r.out).toMatch(/표준 항목 \d+: 적용 \d+ · 해당없음 \d+ · 미정 \d+/);
    for (const a of EQUIPMENT_INTRO_DOC.activities) expect(r.out).toContain(a.id);
  });

  it("show --json 은 활동에 일정을 붙여 준다 — 파생값은 파일이 아니라 출력에만", () => {
    const j = JSON.parse(run(["show", "p.cairn", "--json", "--today", "2026-10-12"], withFixture()).out);
    expect(j.today).toBe("2026-10-12");
    const scheduled = j.activities.find((a: { adoption: string }) => a.adoption !== "na");
    expect(scheduled).toMatchObject({ es: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), totalFloat: expect.any(Number) });
    // 해당없음은 일정에서 빠진다
    const na = j.activities.find((a: { adoption: string }) => a.adoption === "na");
    expect(na.es).toBeUndefined();
    expect(j.coverage.total).toBe(EQUIPMENT_INTRO_DOC.template.length);
  });

  it("schedule 은 임계경로를 말한다", () => {
    const r = run(["schedule", "p.cairn"], withFixture());
    expect(r.out).toMatch(/임계경로: .+ → /);
    const j = JSON.parse(run(["schedule", "p.cairn", "--json"], withFixture()).out);
    expect(j.criticalPath.length).toBeGreaterThan(0);
    expect(j.activities[0]).toMatchObject({ id: expect.any(String), es: expect.any(String) });
  });

  it("coverage 는 미정을 위에 따로 뽑는다", () => {
    const r = run(["coverage", "p.cairn"], withFixture());
    if (EQUIPMENT_INTRO_DOC.activities.some((a) => a.adoption === "undecided")) {
      expect(r.out).toMatch(/미정 — 결정이 필요하다:/);
    }
    const j = JSON.parse(run(["coverage", "p.cairn", "--json"], withFixture()).out);
    expect(j.adopted + j.na + j.undecided).toBe(j.total);
  });

  it("today 는 기준일에 따라 달라진다", () => {
    const early = run(["today", "p.cairn", "--today", EQUIPMENT_INTRO_DOC.project.anchor.start], withFixture());
    const late = run(["today", "p.cairn", "--today", "2030-01-01"], withFixture());
    expect(early.code).toBe(0);
    expect(late.out).toMatch(/late|지연/);
    const j = JSON.parse(run(["today", "p.cairn", "--json", "--today", "2030-01-01"], withFixture()).out);
    expect(j.items.some((i: { kind: string }) => i.kind === "late")).toBe(true);
  });
});

describe("set", () => {
  const adoptedId = () => EQUIPMENT_INTRO_DOC.activities.find((a) => a.adoption === "adopted" && a.kind === "task")!.id;

  it("--na 에 사유가 없으면 쓰지 않는다 — 규칙은 core 가 강제한다", () => {
    const io = withFixture();
    const r = run(["set", "p.cairn", adoptedId(), "--na"], io);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/--na 에 값이 필요하다/);
    expect(io.writes).toBe(0);
    const r2 = run(["set", "p.cairn", adoptedId(), "--na", "   "], io);
    expect(r2.code).toBe(1);
    expect(r2.err).toMatch(/사유/);
    expect(io.writes).toBe(0);
  });

  it("--na 사유 → 해당없음으로 저장, 다시 --adopt 하면 사유가 지워진다", () => {
    const io = withFixture();
    const id = adoptedId();
    expect(run(["set", "p.cairn", id, "--na", "국내 조달"], io).code).toBe(0);
    expect(docOf(io).activities.find((a) => a.id === id)).toMatchObject({ adoption: "na", naReason: "국내 조달" });
    run(["set", "p.cairn", id, "--adopt"], io);
    const back = docOf(io).activities.find((a) => a.id === id)!;
    expect(back.adoption).toBe("adopted");
    expect(back.naReason).toBeUndefined();
  });

  it("이미 그런 결정은 다시 쓰지 않는다 — .bak 이 헛돌지 않게", () => {
    const io = withFixture();
    const r = run(["set", "p.cairn", adoptedId(), "--adopt"], io);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/이미 그렇다/);
    expect(io.writes).toBe(0);
  });

  it("표준 항목 id 로도 찾는다", () => {
    const io = withFixture();
    const a = EQUIPMENT_INTRO_DOC.activities.find((x) => x.templateItemId && x.adoption === "undecided")!;
    const r = run(["set", "p.cairn", a.templateItemId!, "--adopt"], io);
    expect(r.code, r.err).toBe(0);
    expect(docOf(io).activities.find((x) => x.id === a.id)!.adoption).toBe("adopted");
  });

  it("활동이 아직 없는 표준 항목은 결정과 함께 만든다 — 결정 없이 다른 값만 고치려 하면 거절", () => {
    const doc = JSON.parse(FIXTURE);
    doc.template.push({ id: "new-item", phaseId: doc.phases[0].id, name: "표준 개정으로 들어온 항목", requirement: "recommended" });
    const io = memIo({ "p.cairn": JSON.stringify(doc) });
    const refused = run(["set", "p.cairn", "new-item", "--duration", "3"], io);
    expect(refused.code).toBe(1);
    expect(refused.err).toMatch(/--adopt 또는 --na/);
    expect(io.writes).toBe(0);
    const r = run(["set", "p.cairn", "new-item", "--na", "이번엔 해당 없음"], io);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/활동 생성/);
    const made = docOf(io).activities.find((a) => a.templateItemId === "new-item")!;
    expect(made).toMatchObject({ adoption: "na", naReason: "이번엔 해당 없음" });
  });

  it("상태·기간·단위·기한·실적을 한 번에 고친다", () => {
    const io = withFixture();
    const id = adoptedId();
    const r = run(
      ["set", "p.cairn", id, "--status", "doing", "--duration", "7", "--basis", "calendardays", "--deadline", "2026-12-31", "--actual-start", "2026-10-06", "--owner", "김PM"],
      io,
    );
    expect(r.code, r.err).toBe(0);
    expect(docOf(io).activities.find((a) => a.id === id)).toMatchObject({
      status: "doing",
      duration: 7,
      basis: "calendardays",
      deadline: "2026-12-31",
      actualStart: "2026-10-06",
      owner: "김PM",
    });
    run(["set", "p.cairn", id, "--no-deadline", "--no-actual-start"], io);
    const cleared = docOf(io).activities.find((a) => a.id === id)!;
    expect(cleared.deadline).toBeUndefined();
    expect(cleared.actualStart).toBeUndefined();
  });

  it("잘못된 열거값·정수·날짜는 쓰지 않는다", () => {
    const io = withFixture();
    expect(run(["set", "p.cairn", adoptedId(), "--status", "finished"], io).err).toMatch(/todo\|doing\|blocked\|done/);
    expect(run(["set", "p.cairn", adoptedId(), "--duration", "5일"], io).err).toMatch(/정수/);
    expect(run(["set", "p.cairn", adoptedId(), "--deadline", "내년"], io).err).toMatch(/YYYY-MM-DD/);
    expect(io.writes).toBe(0);
  });

  it("산출물 체크 — 이름이 곧 식별자", () => {
    const withDeliverable = EQUIPMENT_INTRO_DOC.activities.find((a) => a.deliverables?.length);
    if (!withDeliverable) return;
    const io = withFixture();
    const name = withDeliverable.deliverables![0].name;
    expect(run(["set", "p.cairn", withDeliverable.id, "--check", name], io).code).toBe(0);
    expect(docOf(io).activities.find((a) => a.id === withDeliverable.id)!.deliverables![0].done).toBe(true);
    expect(run(["set", "p.cairn", withDeliverable.id, "--check", "없는 산출물"], io).code).toBe(1);
  });

  it("없는 id 와 빈 옵션", () => {
    const io = withFixture();
    expect(run(["set", "p.cairn", "ZZ", "--adopt"], io).err).toMatch(/활동도 표준 항목도 아니다/);
    expect(run(["set", "p.cairn", adoptedId()], io).err).toMatch(/바꿀 것이 없다/);
    expect(io.writes).toBe(0);
  });
});

describe("add / link / gate", () => {
  it("add 는 새 id 를 돌려주고 --after 로 잇는다", () => {
    const io = withFixture();
    const phase = EQUIPMENT_INTRO_DOC.phases[0].id;
    const after = EQUIPMENT_INTRO_DOC.activities[0].id;
    const r = run(["add", "p.cairn", "--phase", phase, "--name", "현장 실측", "--duration", "2", "--after", after], io);
    expect(r.code, r.err).toBe(0);
    const doc = docOf(io);
    const added = doc.activities.find((a) => a.name === "현장 실측")!;
    expect(added).toMatchObject({ phaseId: phase, duration: 2, adoption: "adopted" });
    expect(doc.links.some((l) => l.from === after && l.to === added.id)).toBe(true);
    expect(r.out).toContain(added.id);
  });

  it("add 는 없는 단계를 거절한다", () => {
    const io = withFixture();
    expect(run(["add", "p.cairn", "--phase", "P99", "--name", "x"], io).code).toBe(1);
    expect(io.writes).toBe(0);
  });

  it("link 는 순환을 만들지 않는다", () => {
    const io = withFixture();
    const l = EQUIPMENT_INTRO_DOC.links[0];
    const r = run(["link", "p.cairn", l.to, l.from], io);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/순환/);
    expect(io.writes).toBe(0);
  });

  it("link 는 유형·간격을 받는다", () => {
    const io = withFixture();
    const ids = EQUIPMENT_INTRO_DOC.activities.map((a) => a.id);
    // 연결이 없는 두 활동을 고른다(순환 없이 이을 수 있는 쌍)
    const linked = new Set(EQUIPMENT_INTRO_DOC.links.map((l) => `${l.from}>${l.to}`));
    const pair = ids.flatMap((a) => ids.map((b) => [a, b])).find(([a, b]) => a !== b && !linked.has(`${a}>${b}`) && !linked.has(`${b}>${a}`))!;
    const r = run(["link", "p.cairn", pair[0], pair[1], "--type", "SS", "--lag", "2"], io);
    if (r.code === 0) {
      const link = docOf(io).links.find((l) => l.from === pair[0] && l.to === pair[1])!;
      expect(link).toMatchObject({ type: "SS", lag: 2 });
    } else {
      expect(r.err).toMatch(/순환/);
    }
  });

  it("gate 는 조건 문장으로 체크한다", () => {
    const io = withFixture();
    const gate = EQUIPMENT_INTRO_DOC.gates.find((g) => g.criteria.some((c) => !c.done))!;
    const text = gate.criteria.find((c) => !c.done)!.text;
    const r = run(["gate", "p.cairn", gate.activityId, "--done", text], io);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/충족 \(\d+\/\d+\)/);
    expect(docOf(io).gates.find((g) => g.activityId === gate.activityId)!.criteria.find((c) => c.text === text)!.done).toBe(true);
    run(["gate", "p.cairn", gate.activityId, "--undone", text], io);
    expect(docOf(io).gates.find((g) => g.activityId === gate.activityId)!.criteria.find((c) => c.text === text)!.done).toBe(false);
    expect(run(["gate", "p.cairn", gate.activityId, "--done", "없는 조건"], io).code).toBe(1);
    expect(run(["gate", "p.cairn", gate.activityId], io).err).toMatch(/--done/);
  });
});

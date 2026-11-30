/**
 * `cairn` CLI — 사람이 아니라 **에이전트와 스크립트가 쓰는 입구.**
 *
 * 앱과 같은 `core` 를 그대로 부른다. 문서를 바꾸는 명령은 전부 `core/decisions`·`core/edit` 를 지나므로
 * "해당없음엔 사유 필수"·"순환 연결 거절"·"게이트와 조건은 짝" 같은 규칙이 화면 밖에서도 그대로다 —
 * 에이전트가 JSON 을 손으로 고칠 때 깨뜨리기 쉬운 것들이다.
 *
 * 이 파일은 파일시스템도 프로세스도 모른다. 읽기·쓰기·오늘 날짜는 `CliIo` 로 받고 결과는 문자열로 돌려준다 —
 * 그래서 테스트가 메모리 안에서 돈다. Node 와 닿는 곳은 `main.ts` 하나다.
 */

import { KR_FIVE_DAY } from "../app/core/calendar";
import { KR_HOLIDAY_YEARS, krHolidayDates } from "../app/core/holidays/kr";
import { isPlainDate, type PlainDate } from "../app/core/date";
import { attention } from "../app/core/attention";
import { coverage, undecidedRows } from "../app/core/coverage";
import { setAdoption, setGateCriterion, instantiateTemplateItem, DecisionError } from "../app/core/decisions";
import { DocError, type Activity, type ActivityStatus, type Adoption, type CairnDoc, type LinkType } from "../app/core/doc";
import { addActivity, addLink, updateActivity, updateDeliverable, type ActivityPatch } from "../app/core/edit";
import { ADOPTION_LABEL, BASIS_LABEL, KIND_LABEL, REQUIREMENT_LABEL, STATUS_LABEL, TERM } from "../app/core/labels";
import { planOrder } from "../app/core/planOrder";
import { schedule, type ScheduleResult } from "../app/core/schedule";
import { blankProject, instantiateProject, type ProjectTemplate } from "../app/core/template";
import { BUILT_IN_TEMPLATES, findBuiltInTemplate } from "../app/core/templates";
import type { DurationBasis } from "../app/core/calendar";
import { parseDoc, parseTemplate, serializeDoc } from "../app/io/serialize";

export interface CliIo {
  read(path: string): string;
  write(path: string, text: string): void;
  exists(path: string): boolean;
  today: PlainDate;
}

export interface CliResult {
  /** 0 성공 · 1 실패(사용법·검증·규칙 위반 — 이유는 `err`). */
  code: number;
  out: string;
  err: string;
}

// ── 인자 ─────────────────────────────────────────────────────────────────────

interface Args {
  positional: string[];
  options: Record<string, string | true>;
}

/** `--key value` · `--key=value` · `--flag`. 값이 `--` 로 시작하면 플래그로 본다. 의존성 없이 이만큼이면 된다. */
function parseArgs(argv: readonly string[]): Args {
  const positional: string[] = [];
  const options: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }
    const eq = token.indexOf("=");
    if (eq > 0) {
      options[token.slice(2, eq)] = token.slice(eq + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith("--")) {
      options[key] = next;
      i++;
    } else {
      options[key] = true;
    }
  }
  return { positional, options };
}

class UsageError extends Error {}

function str(args: Args, key: string): string | undefined {
  const v = args.options[key];
  if (v === true) throw new UsageError(`--${key} 에 값이 필요하다`);
  return v;
}

function flag(args: Args, key: string): boolean {
  return args.options[key] !== undefined;
}

function int(args: Args, key: string): number | undefined {
  const v = str(args, key);
  if (v === undefined) return undefined;
  if (!/^-?\d+$/.test(v)) throw new UsageError(`--${key} 는 정수여야 한다: ${v}`);
  return Number(v);
}

function date(args: Args, key: string): PlainDate | undefined {
  const v = str(args, key);
  if (v === undefined) return undefined;
  if (!isPlainDate(v)) throw new UsageError(`--${key} 는 YYYY-MM-DD 여야 한다: ${v}`);
  return v;
}

function oneOf<T extends string>(args: Args, key: string, allowed: readonly T[]): T | undefined {
  const v = str(args, key);
  if (v === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(v)) {
    throw new UsageError(`--${key} 는 ${allowed.join("|")} 중 하나여야 한다: ${v}`);
  }
  return v as T;
}

// ── 표 ───────────────────────────────────────────────────────────────────────

/** 한글·한자는 두 칸을 차지한다. 이걸 안 세면 표가 한글 줄에서만 어긋난다. */
function width(s: string): number {
  let w = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    w += c >= 0x1100 && (c <= 0x115f || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6)) ? 2 : 1;
  }
  return w;
}

function pad(s: string, w: number): string {
  return s + " ".repeat(Math.max(0, w - width(s)));
}

function table(header: string[], rows: string[][]): string {
  const widths = header.map((h, i) => Math.max(width(h), ...rows.map((r) => width(r[i] ?? ""))));
  const line = (cells: string[]) => cells.map((c, i) => pad(c ?? "", widths[i])).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

// ── 문서 읽기·쓰기 ────────────────────────────────────────────────────────────

function readDoc(io: CliIo, path: string): CairnDoc {
  return parseDoc(io.read(path));
}

function writeDoc(io: CliIo, path: string, doc: CairnDoc): void {
  io.write(path, serializeDoc(doc));
}

function requireFile(args: Args, index: number, what = "<파일.cairn>"): string {
  const p = args.positional[index];
  if (!p) throw new UsageError(`${what} 이(가) 필요하다`);
  return p;
}

function phaseName(doc: CairnDoc, id: string): string {
  return doc.phases.find((p) => p.id === id)?.name ?? id;
}

function activityOf(doc: CairnDoc, id: string): Activity {
  const a = doc.activities.find((x) => x.id === id);
  if (!a) throw new DecisionError(`활동을 찾을 수 없다: ${id}`);
  return a;
}

// ── 명령 ─────────────────────────────────────────────────────────────────────

const HELP = `cairn — Cairn(.cairn) 프로젝트 파일을 화면 없이 만들고 고친다

  cairn templates [id] [--json|--md]        내장 템플릿 목록 / 항목 상세
  cairn new --template <id|파일.cairnt> --name <이름> --start YYYY-MM-DD
            [--code C] [--owner PM] [--out 파일.cairn] [--force] [--no-holidays]
  cairn new --blank --name <이름> --start YYYY-MM-DD [...]
  cairn validate <파일>   [--json]           스키마·참조·규칙 검사 (문제 있으면 exit 1)
  cairn show <파일>       [--json]           머리·단계·활동(일정 포함)·점검 요약
  cairn schedule <파일>   [--json]           ES/EF/LS/LF/여유/임계경로
  cairn coverage <파일>   [--json]           표준 항목 대비 적용/해당없음/미정
  cairn today <파일>      [--json]           지금 봐야 할 것 (지연·임박·미정·게이트)
  cairn set <파일> <활동id|표준항목id> [--adopt | --na "사유" | --undecided]
            [--name N] [--status todo|doing|blocked|done] [--duration N] [--basis workdays|calendardays]
            [--owner O] [--party P] [--notes T] [--deadline D | --no-deadline] [--snet D | --no-snet]
            [--actual-start D | --no-actual-start] [--actual-finish D | --no-actual-finish]
            [--check "산출물" | --uncheck "산출물"]
  cairn add <파일> --phase <단계id> --name <이름> [--duration N] [--basis B] [--owner O] [--party P] [--after <활동id>]
  cairn link <파일> <선행id> <후행id> [--type FS|SS|FF|SF] [--lag N]
  cairn gate <파일> <활동id> --done "조건 문장" | --undone "조건 문장"

  공통: --today YYYY-MM-DD (일정 판정 기준일 바꾸기) · --json (기계용 출력)
  고치는 명령은 같은 파일에 되쓴다(.bak1~3 롤링). 규칙 위반은 쓰지 않고 exit 1.
`;

function cmdTemplates(args: Args): string {
  const id = args.positional[1];
  if (flag(args, "md")) return templatesMarkdown(BUILT_IN_TEMPLATES);
  if (!id) {
    if (flag(args, "json")) {
      return JSON.stringify(
        BUILT_IN_TEMPLATES.map((t) => ({ id: t.id, name: t.name, version: t.version, items: t.items.length, description: t.description })),
        null,
        2,
      );
    }
    return table(
      ["id", "이름", "버전", "항목", "설명"],
      BUILT_IN_TEMPLATES.map((t) => [t.id, t.name, String(t.version), String(t.items.length), t.description]),
    );
  }
  const t = findBuiltInTemplate(id);
  if (!t) throw new UsageError(`내장 템플릿이 아니다: ${id} (cairn templates 로 목록 확인)`);
  if (flag(args, "json")) return JSON.stringify(t, null, 2);
  return templateDetail(t);
}

function templateDetail(t: ProjectTemplate): string {
  const lines = [`${t.name} (${t.id} v${t.version})`, t.description, "", "단계:"];
  for (const p of [...t.phases].sort((a, b) => a.order - b.order)) lines.push(`  ${p.id}  ${p.name}`);
  lines.push("", "항목:");
  lines.push(
    table(
      ["id", "단계", "이름", "요건", "기간", "단위", "게이트", "조건"],
      t.items.map((i) => [
        i.id,
        i.phaseId,
        i.name,
        REQUIREMENT_LABEL[i.requirement],
        String(i.duration),
        BASIS_LABEL[i.basis ?? "workdays"],
        i.gate?.length ? `${i.gate.length}개 조건` : "",
        i.condition ?? "",
      ]),
    ),
  );
  if (t.links.length > 0) {
    lines.push("", "연결:");
    lines.push(t.links.map((l) => `  ${l.from} → ${l.to}${l.type && l.type !== "FS" ? ` (${l.type})` : ""}${l.lag ? ` lag ${l.lag}` : ""}`).join("\n"));
  }
  return lines.join("\n");
}

/** 에이전트 참고 문서용 마크다운. `agent/cairn/reference/templates.md` 가 이것과 같아야 한다(테스트가 본다). */
export function templatesMarkdown(templates: readonly ProjectTemplate[]): string {
  const out: string[] = [
    "# 내장 템플릿 Built-in templates",
    "",
    "`cairn templates --md` 가 만든다. 손으로 고치지 말 것 — 원본은 `src/app/core/templates/`.",
    "Generated by `cairn templates --md`; do not edit by hand.",
    "",
    "| id | 이름 name | 버전 | 항목 items |",
    "|---|---|---|---|",
    ...templates.map((t) => `| \`${t.id}\` | ${t.name} | ${t.version} | ${t.items.length} |`),
  ];
  for (const t of templates) {
    out.push("", `## \`${t.id}\` — ${t.name} (v${t.version})`, "", t.description, "", "**단계 phases**", "");
    for (const p of [...t.phases].sort((a, b) => a.order - b.order)) out.push(`- \`${p.id}\` ${p.name}`);
    out.push("", "**항목 items** — 기간은 착수일을 1일째로 세는 포함 기간. 단위가 비면 근무일.", "");
    out.push("| id | 단계 | 이름 | 요건 | 기간 | 단위 | 게이트 조건 | 해당 조건 |", "|---|---|---|---|---|---|---|---|");
    for (const i of t.items) {
      out.push(
        `| \`${i.id}\` | ${i.phaseId} | ${i.name} | ${REQUIREMENT_LABEL[i.requirement]} \`${i.requirement}\` | ${i.duration} | ${i.basis === "calendardays" ? "달력일 `calendardays`" : ""} | ${(i.gate ?? []).join("<br>")} | ${i.condition ?? ""} |`,
      );
    }
    // 표준이 들고 다니는 지식 — 에이전트가 초안을 쓸 때 "왜 챙기는지"를 근거로 쓴다
    const known = t.items.filter((i) => i.guidance || i.deliverables?.length);
    if (known.length > 0) {
      out.push("", "**요령·산출물 guidance · deliverables**", "");
      for (const i of known) {
        const made = i.deliverables?.length ? ` _산출물: ${i.deliverables.join(" · ")}_` : "";
        out.push(`- \`${i.id}\` **${i.name}** — ${i.guidance ?? ""}${made}`);
      }
    }
    if (t.links.length > 0) {
      out.push("", "**연결 links** (기본 FS, lag 0)", "");
      out.push(t.links.map((l) => `\`${l.from}\`→\`${l.to}\`${l.type && l.type !== "FS" ? `(${l.type})` : ""}${l.lag ? `+${l.lag}` : ""}`).join(" · "));
    }
  }
  return `${out.join("\n")}\n`;
}

function cmdNew(args: Args, io: CliIo): string {
  const name = str(args, "name");
  const start = date(args, "start");
  if (!name?.trim()) throw new UsageError("--name 이 필요하다");
  if (!start) throw new UsageError("--start YYYY-MM-DD 가 필요하다");
  // 앱의 새 프로젝트 대화상자와 같은 기본값 — 한국 공휴일(대체공휴일 포함)을 넣고 시작한다
  const calendar = flag(args, "no-holidays")
    ? KR_FIVE_DAY
    : { ...KR_FIVE_DAY, holidays: krHolidayDates(KR_HOLIDAY_YEARS, KR_FIVE_DAY.weekMask) };
  const options = { name: name.trim(), start, code: str(args, "code"), owner: str(args, "owner"), calendar };

  let doc: CairnDoc;
  if (flag(args, "blank")) {
    doc = blankProject(options);
  } else {
    const ref = str(args, "template");
    if (!ref) throw new UsageError("--template <id|파일.cairnt> 또는 --blank 가 필요하다");
    const template = ref.endsWith(".cairnt") ? parseTemplate(io.read(ref)) : findBuiltInTemplate(ref);
    if (!template) throw new UsageError(`내장 템플릿이 아니다: ${ref} (cairn templates 로 목록 확인)`);
    doc = instantiateProject(template, options);
  }
  // 만든 것을 곧바로 검증한다 — 템플릿 파일이 이상하면 여기서 걸린다
  const text = serializeDoc(doc);
  parseDoc(text);

  const out = str(args, "out");
  if (!out) return text;
  if (io.exists(out) && !flag(args, "force")) throw new UsageError(`이미 있다: ${out} (덮어쓰려면 --force)`);
  io.write(out, text);
  const cov = coverage(doc);
  return `${out} 을(를) 만들었다 — 활동 ${doc.activities.length}, ${ADOPTION_LABEL.undecided} ${cov.undecided}\n`;
}

function cmdValidate(args: Args, io: CliIo): CliResult {
  const path = requireFile(args, 1);
  const json = flag(args, "json");
  try {
    const doc = readDoc(io, path);
    const cov = coverage(doc);
    const summary = { ok: true, name: doc.project.name, activities: doc.activities.length, links: doc.links.length, undecided: cov.undecided };
    return {
      code: 0,
      out: json
        ? `${JSON.stringify(summary, null, 2)}\n`
        : `OK — ${doc.project.name}: 활동 ${summary.activities}, 연결 ${summary.links}, ${ADOPTION_LABEL.undecided} ${summary.undecided}\n`,
      err: "",
    };
  } catch (e) {
    const problems = e instanceof DocError ? e.problems : [(e as Error).message];
    // 스키마 문제는 목록으로, 파일을 못 읽은 것(없음·JSON 아님)은 한 줄로 — 같은 머리말을 두 번 붙이지 않는다
    const text = e instanceof DocError ? `문서를 읽을 수 없다:\n${problems.map((p) => `- ${p}`).join("\n")}\n` : `${problems[0]}\n`;
    return {
      code: 1,
      out: json ? `${JSON.stringify({ ok: false, problems }, null, 2)}\n` : "",
      err: json ? "" : text,
    };
  }
}

interface ActivityRow {
  id: string;
  phaseId: string;
  name: string;
  kind: Activity["kind"];
  adoption: Adoption;
  naReason?: string;
  status: ActivityStatus;
  duration: number;
  basis: DurationBasis;
  templateItemId?: string;
  owner?: string;
  party?: string;
  deadline?: PlainDate;
  constraint?: PlainDate;
  actualStart?: PlainDate;
  actualFinish?: PlainDate;
  es?: PlainDate;
  ef?: PlainDate;
  ls?: PlainDate;
  lf?: PlainDate;
  totalFloat?: number;
  critical?: boolean;
}

function activityRows(doc: CairnDoc, result: ScheduleResult): ActivityRow[] {
  return doc.activities.map((a) => {
    const s = result.byId[a.id];
    const row: ActivityRow = {
      id: a.id,
      phaseId: a.phaseId,
      name: a.name,
      kind: a.kind,
      adoption: a.adoption,
      status: a.status,
      duration: a.duration,
      basis: a.basis,
    };
    if (a.naReason) row.naReason = a.naReason;
    if (a.templateItemId) row.templateItemId = a.templateItemId;
    if (a.owner) row.owner = a.owner;
    if (a.party) row.party = a.party;
    if (a.deadline) row.deadline = a.deadline;
    if (a.constraint) row.constraint = a.constraint.date;
    if (a.actualStart) row.actualStart = a.actualStart;
    if (a.actualFinish) row.actualFinish = a.actualFinish;
    if (s) Object.assign(row, { es: s.es, ef: s.ef, ls: s.ls, lf: s.lf, totalFloat: s.totalFloat, critical: s.critical });
    return row;
  });
}

function fmtFloat(row: ActivityRow): string {
  if (row.totalFloat === undefined) return "";
  return row.critical ? `${row.totalFloat} ★` : String(row.totalFloat);
}

function activityTable(doc: CairnDoc, rows: ActivityRow[]): string {
  return table(
    ["id", "단계", "이름", "결정", "상태", "기간", "ES", "EF", TERM.float, TERM.deadline, "종류"],
    rows.map((r) => [
      r.id,
      phaseName(doc, r.phaseId),
      r.name,
      r.adoption === "na" ? `${ADOPTION_LABEL.na}(${r.naReason})` : ADOPTION_LABEL[r.adoption],
      STATUS_LABEL[r.status],
      r.kind === "milestone" ? "0" : `${r.duration}${r.basis === "calendardays" ? "달" : ""}`,
      r.es ?? "",
      r.ef ?? "",
      fmtFloat(r),
      r.deadline ?? "",
      r.kind === "task" ? "" : KIND_LABEL[r.kind],
    ]),
  );
}

function alertsText(doc: CairnDoc, result: ScheduleResult): string[] {
  const name = (id: string) => doc.activities.find((a) => a.id === id)?.name ?? id;
  return result.alerts.map((a) => {
    if (a.kind === "cycle") return `순환 의존 — 일정에서 빠짐: ${a.activityIds.map(name).join(" → ")}`;
    if (a.kind === "late") return `지연 ${a.days}일 — ${name(a.activityId)} (${TERM.latestStart}이 지났다)`;
    return `임박 ${a.days}일 — ${name(a.activityId)}`;
  });
}

function cmdShow(args: Args, io: CliIo, today: PlainDate): string {
  const doc = readDoc(io, requireFile(args, 1));
  const result = schedule(doc, { today });
  const cov = coverage(doc);
  const rows = activityRows(doc, result);
  if (flag(args, "json")) {
    return `${JSON.stringify(
      {
        schemaVersion: doc.schemaVersion,
        project: doc.project,
        today,
        projectStart: result.projectStart,
        projectFinish: result.projectFinish,
        phases: doc.phases,
        activities: rows,
        links: doc.links,
        gates: doc.gates,
        coverage: { adopted: cov.adopted, na: cov.na, undecided: cov.undecided, total: cov.total, rows: cov.rows },
        criticalPath: result.criticalPath,
        alerts: result.alerts,
        baseline: doc.baseline ? { savedAt: doc.baseline.savedAt, label: doc.baseline.label } : null,
      },
      null,
      2,
    )}\n`;
  }
  const head = [
    `${doc.project.name}${doc.project.code ? ` [${doc.project.code}]` : ""}${doc.project.owner ? ` · ${TERM.owner} ${doc.project.owner}` : ""}`,
    `${TERM.start} ${doc.project.anchor.start} → 종료 예정 ${result.projectFinish} (오늘 ${today})`,
    `${TERM.templateItem} ${cov.total}: ${ADOPTION_LABEL.adopted} ${cov.adopted} · ${ADOPTION_LABEL.na} ${cov.na} · ${ADOPTION_LABEL.undecided} ${cov.undecided}`,
  ];
  const alerts = alertsText(doc, result);
  return [
    ...head,
    "",
    "단계: " + doc.phases.map((p) => `${p.id} ${p.name}`).join(" · "),
    "",
    activityTable(doc, rows),
    ...(alerts.length ? ["", ...alerts] : []),
    "",
  ].join("\n");
}

function cmdSchedule(args: Args, io: CliIo, today: PlainDate): string {
  const doc = readDoc(io, requireFile(args, 1));
  const result = schedule(doc, { today });
  const byId = new Map(doc.activities.map((a) => [a.id, a]));
  if (flag(args, "json")) {
    return `${JSON.stringify(
      {
        today,
        projectStart: result.projectStart,
        projectFinish: result.projectFinish,
        activities: result.order.map((id) => ({ id, name: byId.get(id)?.name, ...result.byId[id] })),
        criticalPath: result.criticalPath,
        cycles: result.cycles,
        alerts: result.alerts,
      },
      null,
      2,
    )}\n`;
  }
  // 사람이 읽는 표는 단계 → 시작일 순(`core/planOrder`). --json 은 계산 순서(위상) 그대로
  const rows = planOrder(doc, result).map((id) => {
    const a = byId.get(id)!;
    const s = result.byId[id];
    return [id, a.name, s.es, s.ef, s.ls, s.lf, s.critical ? `${s.totalFloat} ★` : String(s.totalFloat), s.finished ? "실적" : s.started ? "착수" : ""];
  });
  const alerts = alertsText(doc, result);
  return [
    `${TERM.start} ${result.projectStart} → 종료 예정 ${result.projectFinish} (오늘 ${today}, ★ = ${TERM.criticalPath})`,
    "",
    table(["id", "이름", "ES", "EF", "LS", "LF", TERM.float, ""], rows),
    "",
    `${TERM.criticalPath}: ${result.criticalPath.map((id) => byId.get(id)?.name ?? id).join(" → ") || "(없음)"}`,
    ...(alerts.length ? ["", ...alerts] : []),
    "",
  ].join("\n");
}

function cmdCoverage(args: Args, io: CliIo): string {
  const doc = readDoc(io, requireFile(args, 1));
  const cov = coverage(doc);
  if (flag(args, "json")) return `${JSON.stringify(cov, null, 2)}\n`;
  const undecided = undecidedRows(cov);
  const lines = [
    `${TERM.templateItem} ${cov.total}: ${ADOPTION_LABEL.adopted} ${cov.adopted} · ${ADOPTION_LABEL.na} ${cov.na} · ${ADOPTION_LABEL.undecided} ${cov.undecided}`,
  ];
  if (undecided.length > 0) {
    lines.push("", `${ADOPTION_LABEL.undecided} — 결정이 필요하다:`);
    for (const r of undecided) {
      lines.push(`  ${r.templateItemId}  ${r.name} (${REQUIREMENT_LABEL[r.requirement]}${r.instantiated ? "" : ", 활동 없음"})`);
    }
  }
  lines.push(
    "",
    table(
      ["표준항목", "단계", "이름", "요건", "결정", "활동", "사유"],
      cov.rows.map((r) => [
        r.templateItemId,
        phaseName(doc, r.phaseId),
        r.name,
        REQUIREMENT_LABEL[r.requirement],
        ADOPTION_LABEL[r.state],
        r.activityId ?? "",
        r.naReason ?? "",
      ]),
    ),
  );
  if (cov.extraActivityIds.length > 0) {
    lines.push("", `프로젝트 고유 활동(표준 밖): ${cov.extraActivityIds.join(", ")}`);
  }
  lines.push("");
  return lines.join("\n");
}

function cmdToday(args: Args, io: CliIo, today: PlainDate): string {
  const doc = readDoc(io, requireFile(args, 1));
  const result = schedule(doc, { today });
  const items = attention({ doc, result, coverage: coverage(doc), today });
  if (flag(args, "json")) return `${JSON.stringify({ today, items }, null, 2)}\n`;
  if (items.length === 0) return `오늘 ${today} — 지금 봐야 할 것이 없다\n`;
  return [
    `오늘 ${today} — ${items.length}건`,
    "",
    table(
      ["!", "종류", "제목", "내용", "값"],
      items.map((i) => ["!".repeat(i.severity), i.kind, i.title, i.detail, `${i.value} ${i.valueLabel}`.trim()]),
    ),
    "",
  ].join("\n");
}

const STATUSES: readonly ActivityStatus[] = ["todo", "doing", "blocked", "done"];
const BASES: readonly DurationBasis[] = ["workdays", "calendardays"];
const LINK_TYPES: readonly LinkType[] = ["FS", "SS", "FF", "SF"];

/**
 * `<id>` 는 활동 id 이거나 표준 항목 id 다. 표준 항목인데 활동이 아직 없으면(표준 개정으로 들어온 항목) 결정과 함께
 * 만든다 — 앱의 점검 화면이 하는 것과 같은 일(`instantiateTemplateItem`).
 */
function resolveActivity(doc: CairnDoc, id: string, decision: { adoption?: Adoption; naReason?: string }): { doc: CairnDoc; id: string } {
  if (doc.activities.some((a) => a.id === id)) return { doc, id };
  const byTemplate = doc.activities.find((a) => a.templateItemId === id);
  if (byTemplate) return { doc, id: byTemplate.id };
  const item = doc.template.find((t) => t.id === id);
  if (!item) throw new DecisionError(`활동도 ${TERM.templateItem}도 아니다: ${id}`);
  if (!decision.adoption) {
    throw new UsageError(`${TERM.templateItem} '${id}' 에는 아직 활동이 없다 — --adopt 또는 --na "사유" 로 결정하며 만든다`);
  }
  const next = instantiateTemplateItem(doc, item, { adoption: decision.adoption, naReason: decision.naReason });
  return { doc: next, id: next.activities[next.activities.length - 1].id };
}

function cmdSet(args: Args, io: CliIo): string {
  const path = requireFile(args, 1);
  const target = args.positional[2];
  if (!target) throw new UsageError("<활동id|표준항목id> 가 필요하다");
  let doc = readDoc(io, path);

  const naReason = str(args, "na");
  const decision: { adoption?: Adoption; naReason?: string } = {};
  const picks = [flag(args, "adopt"), naReason !== undefined, flag(args, "undecided")].filter(Boolean).length;
  if (picks > 1) throw new UsageError("--adopt · --na · --undecided 는 하나만");
  if (flag(args, "adopt")) decision.adoption = "adopted";
  if (flag(args, "undecided")) decision.adoption = "undecided";
  if (naReason !== undefined) {
    decision.adoption = "na";
    decision.naReason = naReason;
  }

  const original = doc;
  const resolved = resolveActivity(doc, target, decision);
  const created = resolved.doc !== doc;
  doc = resolved.doc;
  const id = resolved.id;
  const changed: string[] = [];
  if (decision.adoption) {
    const label = decision.adoption === "na" ? `${ADOPTION_LABEL.na}(${decision.naReason})` : ADOPTION_LABEL[decision.adoption];
    if (created) {
      changed.push(`활동 생성 · ${label}`);
    } else {
      const current = activityOf(doc, id);
      if (current.adoption !== decision.adoption || (decision.adoption === "na" && current.naReason !== decision.naReason?.trim())) {
        doc = setAdoption(doc, id, decision.adoption, decision.naReason);
      }
      // 이미 그렇더라도 "요청한 결정이 적용돼 있다"고 답한다 — 같은 명령을 두 번 돌려도 결과가 같다
      changed.push(label);
    }
  }

  const patch: ActivityPatch = {};
  const name = str(args, "name");
  if (name !== undefined) {
    patch.name = name;
    changed.push(`이름: ${name}`);
  }
  const status = oneOf(args, "status", STATUSES);
  if (status) {
    patch.status = status;
    changed.push(`상태: ${STATUS_LABEL[status]}`);
  }
  const duration = int(args, "duration");
  if (duration !== undefined) {
    patch.duration = duration;
    changed.push(`기간: ${duration}`);
  }
  const basis = oneOf(args, "basis", BASES);
  if (basis) {
    patch.basis = basis;
    changed.push(`단위: ${BASIS_LABEL[basis]}`);
  }
  for (const key of ["owner", "party", "notes"] as const) {
    const v = str(args, key);
    if (v !== undefined) {
      patch[key] = v;
      changed.push(`${key}: ${v}`);
    }
  }
  // 날짜 칸은 "적기"와 "지우기"가 다른 옵션이다 — `null` 이 지우기(core/edit.ActivityPatch 규칙)
  const dated: ReadonlyArray<[keyof ActivityPatch, string, string]> = [
    ["deadline", "deadline", TERM.deadline],
    ["actualStart", "actual-start", "착수 실적"],
    ["actualFinish", "actual-finish", "종료 실적"],
  ];
  for (const [field, option, label] of dated) {
    const value = date(args, option);
    if (value) {
      (patch as Record<string, unknown>)[field] = value;
      changed.push(`${label}: ${value}`);
    }
    if (flag(args, `no-${option}`)) {
      (patch as Record<string, unknown>)[field] = null;
      changed.push(`${label} 지움`);
    }
  }
  const snet = date(args, "snet");
  if (snet) {
    patch.constraint = { type: "SNET", date: snet };
    changed.push(`${TERM.constraint}: ${snet}`);
  }
  if (flag(args, "no-snet")) {
    patch.constraint = null;
    changed.push(`${TERM.constraint} 지움`);
  }
  if (Object.keys(patch).length > 0) doc = updateActivity(doc, id, patch);

  const check = str(args, "check");
  if (check !== undefined) {
    doc = updateDeliverable(doc, id, check, { done: true });
    changed.push(`산출물 완료: ${check}`);
  }
  const uncheck = str(args, "uncheck");
  if (uncheck !== undefined) {
    doc = updateDeliverable(doc, id, uncheck, { done: false });
    changed.push(`산출물 미완료: ${uncheck}`);
  }

  if (changed.length === 0) throw new UsageError("바꿀 것이 없다 — cairn help 로 옵션 확인");
  // 실제로 달라진 것이 없으면 쓰지 않는다 — 쓸 때마다 .bak 이 한 세대 밀린다
  if (doc !== original) writeDoc(io, path, doc);
  const a = activityOf(doc, id);
  return `${id} ${a.name} — ${changed.join(", ")}${doc === original ? " (이미 그렇다)" : ""}\n`;
}

function cmdAdd(args: Args, io: CliIo): string {
  const path = requireFile(args, 1);
  const phaseId = str(args, "phase");
  const name = str(args, "name");
  if (!phaseId) throw new UsageError("--phase <단계id> 가 필요하다");
  if (!name) throw new UsageError("--name 이 필요하다");
  const doc = readDoc(io, path);
  const { doc: next, id } = addActivity(doc, {
    phaseId,
    name,
    duration: int(args, "duration"),
    basis: oneOf(args, "basis", BASES),
    owner: str(args, "owner"),
    party: str(args, "party"),
    after: str(args, "after"),
  });
  writeDoc(io, path, next);
  return `${id} ${name.trim()} 을(를) ${phaseName(next, phaseId)} 에 추가했다${args.options.after ? ` (${args.options.after} 뒤에)` : ""}\n`;
}

function cmdLink(args: Args, io: CliIo): string {
  const path = requireFile(args, 1);
  const [, , from, to] = args.positional;
  if (!from || !to) throw new UsageError("<선행id> <후행id> 가 필요하다");
  const doc = readDoc(io, path);
  const next = addLink(doc, { from, to, type: oneOf(args, "type", LINK_TYPES), lag: int(args, "lag") });
  writeDoc(io, path, next);
  const link = next.links[next.links.length - 1];
  return `${link.id}: ${activityOf(next, from).name} → ${activityOf(next, to).name} (${link.type}${link.lag ? `, lag ${link.lag}` : ""})\n`;
}

function cmdGate(args: Args, io: CliIo): string {
  const path = requireFile(args, 1);
  const id = args.positional[2];
  if (!id) throw new UsageError("<활동id> 가 필요하다");
  const done = str(args, "done");
  const undone = str(args, "undone");
  if ((done === undefined) === (undone === undefined)) throw new UsageError('--done "조건" 또는 --undone "조건" 중 하나');
  const doc = readDoc(io, path);
  const next = setGateCriterion(doc, id, (done ?? undone)!, done !== undefined);
  writeDoc(io, path, next);
  const gate = next.gates.find((g) => g.activityId === id)!;
  const met = gate.criteria.filter((c) => c.done).length;
  return `${id} ${activityOf(next, id).name} — "${done ?? undone}" ${done !== undefined ? "충족" : "미충족"} (${met}/${gate.criteria.length})\n`;
}

// ── 진입 ─────────────────────────────────────────────────────────────────────

export function run(argv: readonly string[], io: CliIo): CliResult {
  const args = parseArgs(argv);
  const command = args.positional[0];
  const ok = (out: string): CliResult => ({ code: 0, out, err: "" });
  try {
    const todayOverride = date(args, "today");
    const today = todayOverride ?? io.today;
    switch (command) {
      case undefined:
      case "help":
      case "--help":
        return ok(HELP);
      case "templates": {
        const text = cmdTemplates(args);
        return ok(text.endsWith("\n") ? text : `${text}\n`);
      }
      case "new":
        return ok(cmdNew(args, io));
      case "validate":
        return cmdValidate(args, io);
      case "show":
        return ok(cmdShow(args, io, today));
      case "schedule":
        return ok(cmdSchedule(args, io, today));
      case "coverage":
        return ok(cmdCoverage(args, io));
      case "today":
        return ok(cmdToday(args, io, today));
      case "set":
        return ok(cmdSet(args, io));
      case "add":
        return ok(cmdAdd(args, io));
      case "link":
        return ok(cmdLink(args, io));
      case "gate":
        return ok(cmdGate(args, io));
      default:
        throw new UsageError(`모르는 명령이다: ${command}\n\n${HELP}`);
    }
  } catch (e) {
    if (e instanceof DocError) {
      return { code: 1, out: "", err: `문서를 읽을 수 없다:\n${e.problems.map((p) => `- ${p}`).join("\n")}\n` };
    }
    const message = e instanceof Error ? e.message : String(e);
    return { code: 1, out: "", err: `${message}\n` };
  }
}

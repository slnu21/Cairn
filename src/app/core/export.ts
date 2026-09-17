/**
 * 내보내기 — 문서를 **한 장짜리 HTML** 로 만든다.
 *
 * 완결형 단일 파일이다. 바깥을 하나도 참조하지 않는다(스타일 인라인, 글꼴은 시스템,
 * 이미지는 없거나 인라인 SVG). 메일에 붙여 보내도, 인터넷이 없는 현장에서 열어도 똑같이
 * 보인다 — `.cairn` 을 파일 하나로 두는 것과 같은 이유다.
 *
 * **파생값은 저장하지 않으므로 이 문서는 만든 시점의 계산 결과다.** 그 사실을 꼬리에 적는다.
 * 적지 않으면 두 달 뒤에 이 종이를 들고 와서 "일정이 다르다"고 말하게 된다.
 *
 * 인쇄(PDF)도 이 HTML 하나로 낸다. 브라우저·WebView2 의 인쇄가 곧 PDF 출력이라
 * PDF 라이브러리를 따로 들이지 않는다.
 */

import { attention, type AttentionItem } from "./attention";
import { compareToBaseline, type BaselineDiff } from "./baseline";
import type { CoverageResult, CoverageRow } from "./coverage";
import { gateStatus } from "./decisions";
import type { CairnDoc, Phase } from "./doc";
import type { PlainDate } from "./date";
import {
  ADOPTION_LABEL,
  BASIS_LABEL,
  KIND_LABEL,
  REQUIREMENT_LABEL,
  STATUS_LABEL,
  TERM,
} from "./labels";
import type { ScheduleResult } from "./schedule";

export interface SummaryInput {
  doc: CairnDoc;
  result: ScheduleResult;
  coverage: CoverageResult;
  today: PlainDate;
  /**
   * 흐름 지도 SVG. 주면 **`지금 봐야 할 것` 다음, 표들 앞**에 끼워 넣는다.
   *
   * 이 자리는 종이가 정했다 — 인쇄에서 지도는 가로 한 장을 혼자 쓰므로(`@page map`),
   * 지도가 머리 바로 뒤에 있으면 첫 장이 제목과 수치만으로 끝나 버린다. 지금 봐야 할 것을
   * 먼저 두면 첫 장이 차고, 지도는 그다음 장에서 가로로 펼쳐진다.
   *
   * **문자열 그대로 들어가므로 우리가 직렬화한 것만 준다** — 바깥에서 온 마크업을 넣지 않는다.
   */
  svg?: string;
  /** 꼬리에 적을 원본 파일 이름. */
  sourceName?: string;
}

const CHANGE_LABEL = { kept: "밀림", added: "추가", removed: "빠짐" } as const;

/** 밀림은 부호를 살려 보여 준다. 0 은 이 표에 오지 않는다. */
function shift(days: number): string {
  return days > 0 ? `+${days}일` : `${days}일`;
}

/**
 * `&` 를 먼저 바꿔야 한다. 나중에 바꾸면 앞서 넣은 실체참조의 `&` 를 두 번 이스케이프한다.
 * 프로젝트·활동 이름은 사용자가 적는 값이라 `<` 하나로 문서가 깨질 수 있다.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * 스타일. **주석을 이 문자열 안에 쓰지 않는다** — 내보낸 문서에 그대로 실려 나가고,
 * 백틱 하나가 템플릿 리터럴을 끊는다(실제로 끊었다). 근거는 여기 위에 적는다.
 *
 * 인쇄(`@media print` + `@page`)에서 정한 것 세 가지 —
 *
 * 1. **본문 폭을 문서가 스스로 지킨다**(`body { max-width: 182mm }`). `@page` 여백이 14mm 라
 *    세로 A4 의 본문은 210-28 = 182mm 다. 인쇄 틀(`view/export/print` 의 iframe)이 그보다
 *    넓게 배치되면 넘친 만큼 오른쪽이 잘린다 — 2026-09-13 에 그렇게 잘렸다. 틀의 폭과 종이의
 *    폭 중 어느 쪽이 배치에 쓰이는지는 엔진의 몫이므로 **양쪽에서 막는다.**
 * 2. **지도는 가로 한 장을 혼자 쓴다**(`@page map` + `page: map`). 세로 본문 폭에 넣으면
 *    1760px 지도가 축척 0.39 로 줄어 글자가 4px 가 된다 — 읽을 수 없는 것을 실으면 종이만
 *    버린다. 가로 본문(269mm)에서 0.58 이고, 그래도 **작업용 차트가 아니라 계획의 모양과
 *    오늘의 위치를 보는 개요**다. 이름은 활동 표가 들고 있다(지도의 이름은 칸에 맞춰 잘린다).
 * 3. **수치는 줄당 4칸 고정.** 자동 줄바꿈에 맡기면 8칸이 7+1 로 감겨 마지막 칸만 외로 떨어진다.
 */
const STYLE = `
:root { color-scheme: light }
* { box-sizing: border-box }
body {
  margin: 0; padding: 22px 26px 30px;
  font: 12px/1.55 "Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  color: #111A23; background: #fff;
}
h1 { font-size: 19px; margin: 0 0 3px; letter-spacing: -0.02em }
h2 { font-size: 13.5px; margin: 22px 0 7px; letter-spacing: -0.015em; border-bottom: 1px solid #D4DAE1; padding-bottom: 5px }
p { margin: 0 0 8px }
.meta { color: #4C5A67; font-size: 11.5px }
.bad { color: #B3402F }
.muted { color: #7F8D9B }
.figures { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 4px }
.figures div {
  border: 1px solid #D4DAE1; border-radius: 6px; padding: 8px 13px;
  background: #F6F8FA; min-width: 96px;
}
.figures b { display: block; font-size: 17px; letter-spacing: -0.02em }
.figures span { color: #4C5A67; font-size: 11px }
table { border-collapse: collapse; width: 100%; font-size: 11.5px }
th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #EFF2F5; vertical-align: top }
th { background: #F6F8FA; border-bottom: 1px solid #D4DAE1; color: #4C5A67; font-weight: 600 }
tr.phase td { background: #F6F8FA; font-weight: 600; padding: 5px 8px }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 6px; vertical-align: baseline }
.num { text-align: right; white-space: nowrap }
.tag { display: inline-block; border: 1px solid #D4DAE1; border-radius: 20px; padding: 0 7px; font-size: 10.5px }
.tag.crit { border-color: #E8C9C4; background: #FCF3F1; color: #B3402F }
.tag.undecided { border-color: #E8C9C4; background: #FCF3F1; color: #B3402F; font-weight: 600 }
.tag.na { color: #7F8D9B; background: #F6F8FA }
.tag.adopted { border-color: #BEDCC9; background: #F1F8F4; color: #2E7D51 }
figure.map { margin: 14px 0 0; border: 1px solid #D4DAE1; border-radius: 6px; padding: 8px; overflow: hidden }
figure.map svg { width: 100%; height: auto; display: block }
footer { margin-top: 26px; padding-top: 9px; border-top: 1px solid #D4DAE1; color: #7F8D9B; font-size: 10.5px }
@media print {
  body { padding: 0; max-width: 182mm }
  h2 { break-after: avoid }
  tr { break-inside: avoid }
  .figures div { background: #F6F8FA !important; -webkit-print-color-adjust: exact; print-color-adjust: exact }
  .figures { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px }
  .figures div { min-width: 0 }
  figure.map { page: map; break-before: page; break-after: page; break-inside: avoid }
  figure.map { margin: 0; padding: 0; border: 0; border-radius: 0; width: 269mm; max-width: none }
}
@page { size: A4; margin: 14mm }
@page map { size: A4 landscape; margin: 14mm }
`;

function figures(input: SummaryInput, diff: BaselineDiff | null): string {
  const { doc, result, coverage } = input;
  const late = result.alerts.filter((a) => a.kind === "late").length;
  const unmetGates = doc.gates.filter((g) => !gateStatus(doc, g.activityId)?.passable).length;
  const cells: Array<[string, string, boolean]> = [
    [doc.project.anchor.start, "시작", false],
    [result.projectFinish, "종료", false],
    [String(doc.activities.length), "활동", false],
    [String(result.criticalPath.length), TERM.criticalPath, result.criticalPath.length > 0],
    [String(coverage.undecided), ADOPTION_LABEL.undecided, coverage.undecided > 0],
    [String(late), "지연", late > 0],
    [String(unmetGates), "게이트 미충족", unmetGates > 0],
  ];
  if (diff) cells.push([shift(diff.finishShift), "기준 대비", diff.finishShift > 0]);
  return `<section class="figures">${cells
    .map(
      ([value, label, bad]) =>
        `<div><b${bad ? ' class="bad"' : ""}>${escapeHtml(value)}</b><span>${label}</span></div>`,
    )
    .join("")}</section>`;
}

/**
 * 기준선 대비. **움직이지 않은 줄은 싣지 않는다** — 스물일곱 줄의 `0일` 은 읽는 사람에게
 * 아무것도 말해 주지 않고, 정작 밀린 두 줄을 덮는다.
 */
function baselineSection(diff: BaselineDiff | null): string {
  if (!diff) return "";

  const moved = diff.rows
    .filter((r) => r.change !== "kept" || (r.finishShift ?? 0) !== 0)
    .sort((a, b) => Math.abs(b.finishShift ?? 0) - Math.abs(a.finishShift ?? 0));

  const head = `<h2>${TERM.baseline} 대비</h2>
<p class="muted">${TERM.baseline} <b style="color:#111A23">${escapeHtml(diff.label)}</b>(${escapeHtml(diff.savedAt)}) 대비입니다. 종료 ${escapeHtml(diff.baselineFinish)} → <b style="color:#111A23">${escapeHtml(diff.finish)}</b> · <b class="${diff.finishShift > 0 ? "bad" : ""}">${shift(diff.finishShift)}</b>. 밀림은 근무일 기준이며, ${TERM.baseline}은 그때의 <b style="color:#111A23">입력</b>을 얼려 두고 지금과 같은 방식으로 다시 계산한 것입니다.</p>`;

  if (moved.length === 0) {
    return `${head}<p class="muted">${TERM.baseline}과 달라진 활동이 없습니다.</p>`;
  }

  const rows = moved
    .map(
      (r) => `<tr>
<td>${escapeHtml(r.name)}</td>
<td>${CHANGE_LABEL[r.change]}</td>
<td class="num">${escapeHtml(r.base?.es ?? "—")}</td>
<td class="num">${escapeHtml(r.base?.ef ?? "—")}</td>
<td class="num">${escapeHtml(r.current?.es ?? "—")}</td>
<td class="num">${escapeHtml(r.current?.ef ?? "—")}</td>
<td class="num${(r.finishShift ?? 0) > 0 ? " bad" : ""}">${r.finishShift === undefined ? "—" : shift(r.finishShift)}</td>
</tr>`,
    )
    .join("");

  return `${head}
<table><thead><tr>
<th>활동</th><th>구분</th><th class="num">기준 착수</th><th class="num">기준 종료</th><th class="num">지금 착수</th><th class="num">지금 종료</th><th class="num">밀림</th>
</tr></thead><tbody>${rows}</tbody></table>`;
}

function attentionSection(items: readonly AttentionItem[]): string {
  if (items.length === 0) {
    return `<h2>지금 봐야 할 것</h2><p class="muted">지금 걸리는 것이 없습니다.</p>`;
  }
  const rows = items
    .map(
      (item) => `<tr>
<td>${escapeHtml(item.title)}</td>
<td>${escapeHtml(item.detail)}</td>
<td class="num">${escapeHtml(item.value)} ${escapeHtml(item.valueLabel)}</td>
<td class="num">${escapeHtml(item.at)}</td>
</tr>`,
    )
    .join("");
  return `<h2>지금 봐야 할 것</h2>
<table><thead><tr><th>무엇</th><th>왜</th><th class="num">값</th><th class="num">날짜</th></tr></thead>
<tbody>${rows}</tbody></table>`;
}

function activitySection(input: SummaryInput, phases: readonly Phase[]): string {
  const { doc, result } = input;
  // 해당없음 활동은 일정에서 빠져 있다(`schedule` 이 걸러낸다). 여기서 빈 날짜로 줄을
  // 채우는 대신 점검 표에 사유와 함께 두는 편이 읽는 사람에게 정직하다.
  const listed = doc.activities.filter((a) => a.adoption !== "na");
  const body = phases
    .map((phase) => {
      const rows = listed.filter((a) => a.phaseId === phase.id);
      if (rows.length === 0) return "";
      const head = `<tr class="phase"><td colspan="7"><span class="dot" style="background:${escapeHtml(phase.color)}"></span>${escapeHtml(phase.name)}</td></tr>`;
      return (
        head +
        rows
          .map((a) => {
            const s = result.byId[a.id];
            const who = [a.owner, a.party].filter(Boolean).join(" · ");
            const kind = a.kind === "task" ? "" : ` <span class="tag">${KIND_LABEL[a.kind]}</span>`;
            const crit = s?.critical ? ' <span class="tag crit">임계</span>' : "";
            const undecided = a.adoption === "undecided" ? ` <span class="tag undecided">${ADOPTION_LABEL.undecided}</span>` : "";
            return `<tr>
<td>${escapeHtml(a.name)}${kind}${crit}${undecided}</td>
<td class="muted">${escapeHtml(who)}</td>
<td class="num">${a.duration}${a.basis === "calendardays" ? ` ${BASIS_LABEL.calendardays}` : "일"}</td>
<td class="num">${escapeHtml(s?.es ?? "—")}</td>
<td class="num">${escapeHtml(s?.ef ?? "—")}</td>
<td class="num${s && s.totalFloat < 0 ? " bad" : ""}">${s ? s.totalFloat + "일" : "—"}</td>
<td>${STATUS_LABEL[a.status]}</td>
</tr>`;
          })
          .join("")
      );
    })
    .join("");

  if (!body) return `<h2>활동</h2><p class="muted">아직 활동이 없습니다.</p>`;
  return `<h2>활동</h2>
<table><thead><tr>
<th>활동</th><th>${TERM.owner} · ${TERM.party}</th><th class="num">기간</th><th class="num">착수</th><th class="num">종료</th><th class="num">${TERM.float}</th><th>상태</th>
</tr></thead><tbody>${body}</tbody></table>
<p class="muted">${TERM.float}은 근무일 기준입니다. ${ADOPTION_LABEL.na}으로 정한 활동은 일정에서 빠져 아래 점검 표에만 나옵니다.</p>`;
}

function coverageSection(rows: readonly CoverageRow[], phases: readonly Phase[]): string {
  if (rows.length === 0) {
    return `<h2>점검 — ${TERM.templateItem} 대비</h2><p class="muted">이 프로젝트에는 ${TERM.templateItem}이 없습니다.</p>`;
  }
  const phaseName = new Map(phases.map((p) => [p.id, p.name]));
  // 미결정을 맨 위로 올린다. 이 표를 만드는 이유가 그것이다.
  const order = { undecided: 0, na: 1, adopted: 2 } as const;
  const sorted = [...rows].sort((a, b) => order[a.state] - order[b.state]);
  const body = sorted
    .map(
      (r) => `<tr>
<td>${escapeHtml(r.name)}</td>
<td class="muted">${escapeHtml(phaseName.get(r.phaseId) ?? r.phaseId)}</td>
<td>${REQUIREMENT_LABEL[r.requirement]}</td>
<td><span class="tag ${r.state}">${ADOPTION_LABEL[r.state]}</span></td>
<td>${escapeHtml(r.naReason ?? "")}</td>
</tr>`,
    )
    .join("");
  return `<h2>점검 — ${TERM.templateItem} 대비</h2>
<p class="muted">${TERM.templateItem}은 ${ADOPTION_LABEL.adopted} 또는 ${ADOPTION_LABEL.na}(사유 필수) 중 하나로 결정해야 합니다. 결정하지 않은 항목은 ${ADOPTION_LABEL.undecided}으로 남습니다.</p>
<table><thead><tr><th>${TERM.templateItem}</th><th>단계</th><th>요구 수준</th><th>결정</th><th>사유</th></tr></thead>
<tbody>${body}</tbody></table>`;
}

function gateSection(doc: CairnDoc): string {
  if (doc.gates.length === 0) return "";
  const nameById = new Map(doc.activities.map((a) => [a.id, a.name]));
  const body = doc.gates
    .map((gate) => {
      const status = gateStatus(doc, gate.activityId);
      const unmet = status?.unmet ?? [];
      return `<tr>
<td>${escapeHtml(nameById.get(gate.activityId) ?? gate.activityId)}</td>
<td class="num${status?.passable ? "" : " bad"}">${status?.met ?? 0}/${status?.total ?? 0}</td>
<td>${unmet.length === 0 ? '<span class="muted">모두 충족</span>' : unmet.map((t) => escapeHtml(t)).join("<br>")}</td>
</tr>`;
    })
    .join("");
  return `<h2>게이트</h2>
<p class="muted">조건을 다 채우지 않아도 진행을 막지는 않습니다. 미충족 상태가 남을 뿐입니다.</p>
<table><thead><tr><th>게이트</th><th class="num">충족</th><th>남은 조건</th></tr></thead>
<tbody>${body}</tbody></table>`;
}

/**
 * 요약 한 장을 만든다. 돌려주는 문자열이 곧 완결된 `.html` 파일이다.
 *
 * 나오는 값은 전부 인자에서 온다 — `Date.now()` 같은 것을 안에서 읽지 않으므로
 * 같은 입력이면 같은 문자열이 나오고, 그래서 테스트할 수 있다.
 */
export function summaryHtml(input: SummaryInput): string {
  const { doc, result, coverage, today } = input;
  const phases = [...doc.phases].sort((a, b) => a.order - b.order);
  const items = attention({ doc, result, coverage, today });
  const diff = doc.baseline ? compareToBaseline(doc, doc.baseline, result) : null;

  const head = [
    doc.project.code,
    doc.project.owner ? `${TERM.owner} ${doc.project.owner}` : "",
    `기준일 ${today}`,
    doc.project.templateRef
      ? `템플릿 ${doc.project.templateRef.id} v${doc.project.templateRef.version}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(doc.project.name)} — 요약</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escapeHtml(doc.project.name)}</h1>
<p class="meta">${escapeHtml(head)}</p>
${figures(input, diff)}
${attentionSection(items)}
${input.svg ? `<figure class="map">${input.svg}</figure>` : ""}
${baselineSection(diff)}
${activitySection(input, phases)}
${coverageSection(coverage.rows, phases)}
${gateSection(doc)}
<footer>
Cairn 요약 · ${escapeHtml(today)}${input.sourceName ? ` · ${escapeHtml(input.sourceName)}` : ""}<br>
착수·종료·${TERM.float}·${TERM.criticalPath}은 저장된 값이 아니라 <b>이 문서를 만든 시점에 계산한 값</b>입니다.
문서가 바뀌면 달라집니다.
</footer>
</body>
</html>
`;
}

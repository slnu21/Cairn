import { ADOPTION_LABEL, STATUS_LABEL, TERM } from "./labels";
import { describe, expect, it } from "vitest";
import { coverage } from "./coverage";
import { addGateCriterion, setAdoption } from "./decisions";
import { addActivity, removeActivity, setBaseline, updateActivity, updateProject } from "./edit";
import { escapeHtml, summaryHtml, type SummaryInput } from "./export";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";
import { blankProject } from "./template";
import type { CairnDoc } from "./doc";

const TODAY = "2026-09-09";

function input(doc: CairnDoc, extra: Partial<SummaryInput> = {}): SummaryInput {
  return {
    doc,
    result: schedule(doc, { today: TODAY }),
    coverage: coverage(doc),
    today: TODAY,
    ...extra,
  };
}

const html = summaryHtml(input(EQUIPMENT_INTRO_DOC));

/** 흐름 지도를 직렬화하면 실제로 이런 것이 들어온다 — 이름공간과 조각 참조를 함께 본다. */
const MAP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 200">' +
  '<defs><marker id="arrow"><path d="M0 0"/></marker></defs>' +
  '<path d="M0 0 L9 9" marker-end="url(#arrow)"/></svg>';

/**
 * "가져오는 것이 없다"를 본다. `xmlns` 의 w3.org 는 **이름공간의 이름이지 주소가 아니다** —
 * 브라우저가 그리로 가지 않으므로 빼고 센다. 이걸 구분하지 않으면 지도를 담은 순간
 * 검사가 거짓으로 실패한다(실제로 그렇게 걸렸다).
 */
function fetchable(document: string): string {
  return document.replace(/\sxmlns(:\w+)?="[^"]*"/g, "");
}

describe("escapeHtml", () => {
  it("`&` 를 두 번 이스케이프하지 않는다", () => {
    expect(escapeHtml("a<b>&\"c\"")).toBe("a&lt;b&gt;&amp;&quot;c&quot;");
  });

  it("바꿀 것이 없으면 그대로 둔다", () => {
    expect(escapeHtml("설비·장비 도입 (A라인)")).toBe("설비·장비 도입 (A라인)");
  });
});

describe("요약 HTML — 완결형 단일 파일", () => {
  it("한 장짜리 완결 문서다", () => {
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html.trimEnd().endsWith("</html>")).toBe(true);
    expect(html).toContain("<style>");
  });

  it("바깥에서 가져오는 것이 없다 — 오프라인에서 똑같이 보여야 한다", () => {
    // 지도까지 담은 쪽이 가장 빡빡한 경우다
    const withMap = fetchable(summaryHtml(input(EQUIPMENT_INTRO_DOC, { svg: MAP_SVG })));
    expect(withMap).not.toMatch(/https?:\/\//);
    expect(withMap).not.toMatch(/<link\b/i);
    expect(withMap).not.toMatch(/<script\b/i);
    expect(withMap).not.toMatch(/@import/i);
    expect(withMap).not.toMatch(/\bsrc\s*=/i);
    // `url()` 과 `href` 는 이 문서 안의 조각(`#...`)만 가리켜야 한다
    expect(withMap).not.toMatch(/url\(\s*['"]?(?!#)/i);
    expect(withMap).not.toMatch(/\bhref\s*=\s*['"]?(?!#)/i);
  });

  it("조각 참조는 남겨 둔다 — 화살촉이 사라지면 지도가 아니다", () => {
    const withMap = summaryHtml(input(EQUIPMENT_INTRO_DOC, { svg: MAP_SVG }));
    expect(withMap).toContain("url(#arrow)");
  });

  it("같은 입력이면 같은 문서가 나온다 — 안에서 시각을 읽지 않는다", () => {
    expect(summaryHtml(input(EQUIPMENT_INTRO_DOC))).toBe(html);
  });

  it("인쇄(PDF)를 위한 규칙을 들고 있다", () => {
    expect(html).toContain("@media print");
    expect(html).toContain("@page");
  });

  it("본문은 세로 A4 의 본문 폭을 스스로 지킨다 — 인쇄 틀이 넓어도 안 잘리게", () => {
    // `@page` 여백 14mm → 210-28 = 182mm. 이 한 줄이 없으면 넓은 틀에서 오른쪽이 잘린다
    expect(html).toMatch(/@media print[\s\S]*max-width:\s*182mm/);
    expect(html).toContain("@page { size: A4; margin: 14mm }");
  });

  it("지도는 가로 한 장을 혼자 쓴다", () => {
    const withMap = summaryHtml(input(EQUIPMENT_INTRO_DOC, { svg: MAP_SVG }));
    expect(withMap).toContain("@page map { size: A4 landscape; margin: 14mm }");
    expect(withMap).toMatch(/figure\.map\s*{[^}]*page:\s*map/);
    // 가로 장에서는 지도만 본문 폭 제한을 벗어나 제 폭(297-28=269mm)을 받는다
    expect(withMap).toMatch(/figure\.map\s*{[^}]*width:\s*269mm/);
  });

  it("지도는 `지금 봐야 할 것` 다음에 온다 — 첫 장이 제목만으로 끝나지 않게", () => {
    const withMap = summaryHtml(input(EQUIPMENT_INTRO_DOC, { svg: MAP_SVG }));
    // 지도가 머리 바로 뒤면 가로 장 앞에서 끊겨 첫 장이 제목+수치만으로 남는다
    expect(withMap.indexOf("지금 봐야 할 것")).toBeLessThan(withMap.indexOf('<figure class="map">'));
    // 표들보다는 앞이다 — 요약은 그림 먼저, 세부는 뒤
    expect(withMap.indexOf('<figure class="map">')).toBeLessThan(withMap.indexOf("<h2>활동</h2>"));
  });
});

describe("요약 HTML — 내용", () => {
  it("프로젝트 머리와 요약 수치가 들어간다", () => {
    expect(html).toContain(EQUIPMENT_INTRO_DOC.project.name);
    expect(html).toContain(EQUIPMENT_INTRO_DOC.project.anchor.start);
    expect(html).toContain("종료");
    expect(html).toContain(TERM.criticalPath);
    expect(html).toContain(`기준일 ${TODAY}`);
  });

  it("미결정 항목이 이름과 함께 남는다 — 이 앱의 요지가 종이에서도 살아야 한다", () => {
    const undecided = coverage(EQUIPMENT_INTRO_DOC).rows.filter((r) => r.state === "undecided");
    expect(undecided.length).toBeGreaterThan(0);
    expect(html).toContain(ADOPTION_LABEL.undecided);
    for (const row of undecided) expect(html).toContain(row.name);
  });

  it("해당없음은 사유까지 적는다 — 사유 없는 제외를 막는 것이 요지다", () => {
    const na = EQUIPMENT_INTRO_DOC.activities.find((a) => a.adoption === "na")!;
    expect(html).toContain(ADOPTION_LABEL.na);
    expect(html).toContain(na.naReason!);
  });

  it("상태는 화면과 같은 사전으로 부른다 — 화면은 `대기`, 종이는 `예정`이던 때가 있었다", () => {
    const activityTable = html.slice(html.indexOf("<h2>활동</h2>"), html.indexOf("<h2>점검"));
    const seen = new Set(EQUIPMENT_INTRO_DOC.activities.filter((a) => a.adoption !== "na").map((a) => a.status));
    expect(seen.size).toBeGreaterThan(1);
    for (const status of seen) expect(activityTable).toContain(`<td>${STATUS_LABEL[status]}</td>`);
    // 옛 사전의 말은 남아 있으면 안 된다
    expect(activityTable).not.toContain("<td>대기</td>");
    expect(activityTable).not.toContain("<td>막힘</td>");
  });

  it("해당없음 활동은 활동 표에서 빠진다 — 일정에 없는 것을 있는 척하지 않는다", () => {
    const na = EQUIPMENT_INTRO_DOC.activities.find((a) => a.adoption === "na")!;
    const activityTable = html.slice(html.indexOf("<h2>활동</h2>"), html.indexOf("<h2>점검"));
    expect(activityTable).not.toContain(na.name);
  });

  it("게이트의 남은 조건 문장이 들어간다", () => {
    const gate = EQUIPMENT_INTRO_DOC.gates.find((g) => g.criteria.some((c) => !c.done))!;
    const unmet = gate.criteria.find((c) => !c.done)!;
    expect(html).toContain("게이트");
    expect(html).toContain(unmet.text);
  });

  it("파생값이 계산 결과라는 것을 꼬리에 밝힌다", () => {
    expect(html).toContain("계산한 값");
  });
});

describe("요약 HTML — 흐름 지도", () => {
  it("주면 그대로 끼워 넣는다", () => {
    const withMap = summaryHtml(input(EQUIPMENT_INTRO_DOC, { svg: "<svg><g/></svg>" }));
    expect(withMap).toContain('<figure class="map"><svg><g/></svg></figure>');
  });

  it("안 주면 자리도 만들지 않는다", () => {
    expect(html).not.toContain('<figure class="map">');
  });
});

describe("요약 HTML — 이름을 믿지 않는다", () => {
  it("이름에 든 마크업을 이스케이프한다", () => {
    const doc = updateProject(EQUIPMENT_INTRO_DOC, { name: '<img>"A&B"' });
    const out = summaryHtml(input(doc));
    expect(out).not.toContain('<img>"A&B"');
    expect(out).toContain("&lt;img&gt;&quot;A&amp;B&quot;");
    // 제목에도 같은 이름이 들어가므로 거기서 새지 않아야 한다
    expect(out).toContain("<title>&lt;img&gt;&quot;A&amp;B&quot; — 요약</title>");
  });

  it("해당없음 사유에 든 마크업도 이스케이프한다", () => {
    const doc = setAdoption(EQUIPMENT_INTRO_DOC, "X1", "na", "<b>대상 아님</b>");
    const out = summaryHtml(input(doc));
    expect(out).not.toContain("<b>대상 아님</b>");
    expect(out).toContain("&lt;b&gt;대상 아님&lt;/b&gt;");
  });

  it("게이트 조건에 든 마크업도 이스케이프한다", () => {
    const doc = addGateCriterion(EQUIPMENT_INTRO_DOC, "A5", "<hr> 승인");
    const out = summaryHtml(input(doc));
    expect(out).not.toContain("<hr> 승인");
    expect(out).toContain("&lt;hr&gt; 승인");
  });
});

describe("요약 HTML — 빈 프로젝트", () => {
  const blank = blankProject({ name: "빈 프로젝트", start: "2026-09-07" });
  const out = summaryHtml(input(blank));

  it("활동도 템플릿도 없어도 문서가 나온다", () => {
    expect(out.startsWith("<!doctype html>")).toBe(true);
    expect(out).toContain("아직 활동이 없습니다");
    expect(out).toContain(`${TERM.templateItem}이 없습니다`);
  });

  it("게이트가 없으면 게이트 절을 만들지 않는다", () => {
    expect(out).not.toContain("<h2>게이트</h2>");
  });
});

describe("요약 HTML — 기준선 대비", () => {
  const based = setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: TODAY, label: "계약 시점" });

  it("기준선이 없으면 절도 없다", () => {
    expect(html).not.toContain(`<h2>${TERM.baseline} 대비</h2>`);
    expect(html).not.toContain("기준 대비");
  });

  it("기준선이 있으면 요약 수치와 절이 함께 붙는다", () => {
    const out = summaryHtml(input(based));
    expect(out).toContain(`<h2>${TERM.baseline} 대비</h2>`);
    expect(out).toContain("기준 대비");
    expect(out).toContain("계약 시점");
  });

  it("막 잡은 기준선은 달라진 것이 없다고 말한다", () => {
    const out = summaryHtml(input(based));
    expect(out).toContain(`${TERM.baseline}과 달라진 활동이 없습니다`);
  });

  it("움직인 줄만 싣는다 — 0일짜리 스물몇 줄이 밀린 줄을 덮으면 안 된다", () => {
    const later = updateActivity(based, "B2", { duration: 25 });
    const out = summaryHtml(input(later));
    const section = out.slice(out.indexOf(`<h2>${TERM.baseline} 대비</h2>`), out.indexOf("<h2>활동</h2>"));

    expect(section).toContain("+10일");
    expect(section).toContain("견적 요청·접수");
    // 움직이지 않은 선행 활동은 표에 없다
    expect(section).not.toContain("현장 현황 조사");
    expect(section).not.toContain(">0일<");
  });

  it("추가·빠짐도 구분해 싣는다", () => {
    const grown = addActivity(based, { phaseId: "P1", name: "감사 대응" }).doc;
    const out = summaryHtml(input(removeActivity(grown, "C2")));
    const section = out.slice(out.indexOf(`<h2>${TERM.baseline} 대비</h2>`), out.indexOf("<h2>활동</h2>"));
    expect(section).toContain("감사 대응");
    expect(section).toContain("추가");
    expect(section).toContain("부대공사 설계");
    expect(section).toContain("빠짐");
  });

  it("기준선 이름에 든 마크업도 이스케이프한다", () => {
    const nasty = setBaseline(EQUIPMENT_INTRO_DOC, { savedAt: TODAY, label: "<b>계약</b>" });
    const out = summaryHtml(input(nasty));
    expect(out).not.toContain("<b>계약</b>");
    expect(out).toContain("&lt;b&gt;계약&lt;/b&gt;");
  });
});

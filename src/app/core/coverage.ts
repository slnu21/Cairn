/**
 * 템플릿 대비 커버리지. 이 앱의 존재 이유가 여기 있다.
 *
 * 템플릿 항목은 **채택**하거나 **해당없음(사유 필수)**으로 명시해야 하고,
 * 둘 중 아무것도 아니면 `undecided`로 남는다. 프로젝트에 활동조차 만들지 않은 항목도
 * 마찬가지로 `undecided`다 — 조용히 사라지는 경로를 두지 않는 것이 요점이다.
 */

import type { CairnDoc, TemplateItem, TemplateRequirement } from "./doc";

// 템플릿 항목의 정의는 문서 스키마에 있다(v2부터 문서가 들고 다닌다).
// 예전 import 경로를 쓰는 곳이 있으므로 여기서도 내보낸다.
export type { TemplateItem, TemplateRequirement };

export type CoverageState = "adopted" | "na" | "undecided";

export interface CoverageRow {
  templateItemId: string;
  name: string;
  phaseId: string;
  requirement: TemplateRequirement;
  state: CoverageState;
  /** 프로젝트에 활동으로 들어와 있는가. false면 템플릿에만 있고 아직 손대지 않은 항목. */
  instantiated: boolean;
  activityId?: string;
  naReason?: string;
}

export interface CoverageResult {
  rows: CoverageRow[];
  adopted: number;
  na: number;
  undecided: number;
  total: number;
  /** 템플릿에 없는데 프로젝트에서 추가한 활동. 템플릿과의 편차. */
  extraActivityIds: string[];
}

/** 기준은 문서가 들고 있는 템플릿이다 — 앱이 아는 템플릿이 아니라. */
export function coverage(doc: CairnDoc): CoverageResult {
  const template = doc.template;
  const byTemplateItem = new Map<string, (typeof doc.activities)[number]>();
  for (const a of doc.activities) {
    if (a.templateItemId && !byTemplateItem.has(a.templateItemId)) {
      byTemplateItem.set(a.templateItemId, a);
    }
  }

  const rows: CoverageRow[] = template.map((item) => {
    const activity = byTemplateItem.get(item.id);
    if (!activity) {
      return {
        templateItemId: item.id,
        name: item.name,
        phaseId: item.phaseId,
        requirement: item.requirement,
        state: "undecided",
        instantiated: false,
      };
    }
    return {
      templateItemId: item.id,
      name: item.name,
      phaseId: item.phaseId,
      requirement: item.requirement,
      state: activity.adoption,
      instantiated: true,
      activityId: activity.id,
      naReason: activity.naReason,
    };
  });

  const templateIds = new Set(template.map((t) => t.id));
  const extraActivityIds = doc.activities
    .filter((a) => !a.templateItemId || !templateIds.has(a.templateItemId))
    .map((a) => a.id);

  return {
    rows,
    adopted: rows.filter((r) => r.state === "adopted").length,
    na: rows.filter((r) => r.state === "na").length,
    undecided: rows.filter((r) => r.state === "undecided").length,
    total: rows.length,
    extraActivityIds,
  };
}

/** 결정하지 않은 항목만. 상단 표시줄이 읽는 값. */
export function undecidedRows(result: CoverageResult): CoverageRow[] {
  return result.rows.filter((r) => r.state === "undecided");
}

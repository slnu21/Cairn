/**
 * 내장 템플릿의 지식 — 표준 항목마다 **언제 해당하는지(조건)·챙기는 요령·나와야 할 산출물**.
 *
 * 항목 목록(뼈대·소요·연결)과 따로 둔다. 지식은 실무 검토를 받으며 자주 고치는 부분이라
 * 템플릿 하나 = 지식 파일 하나로 놓고 읽기 쉬운 표처럼 쓴다. 템플릿 파일이 `withKnowledge` 로 합친다.
 *
 * 문체: 요령은 한두 문장, "-다". **왜** 챙기는지(놓치면 무엇이 밀리는지)를 먼저 쓴다.
 */

import type { ProjectTemplate } from "../template";

export interface ItemKnowledge {
  /** 조건부 항목이 언제 해당하는지. 조건부 항목에는 반드시 있다(`template.test`). */
  condition?: string;
  guidance: string;
  deliverables?: string[];
}

export type TemplateKnowledge = Record<string, ItemKnowledge>;

/** 항목 id 로 지식을 붙인다. 없는 id 를 적으면 오타라 빌드 시험에서 잡힌다. */
export function withKnowledge(template: ProjectTemplate, knowledge: TemplateKnowledge): ProjectTemplate {
  return {
    ...template,
    items: template.items.map((item) => {
      const k = knowledge[item.id];
      return k ? { ...item, ...k } : item;
    }),
  };
}

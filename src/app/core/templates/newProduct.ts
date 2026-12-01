import type { ProjectTemplate } from "../template";
import { NEW_PRODUCT_KNOWLEDGE } from "./newProduct.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 신제품 개발 — 설계 반복이 있고, 금형·인증 같은 외부 리드타임이 끼는 형태.
 *
 * 이 템플릿의 요지: **금형과 인증은 달력일로 흐른다.** 설계가 하루 늦으면
 * 금형 착수가 하루 늦고, 그건 그대로 양산 일정이 된다.
 *
 * v3(2026-12-01) — 25 → 13 항목. 일반적인 스테이지-게이트(기획 → 설계 → 시작품·검증 → 양산 준비)
 * 의 뼈대와 게이트 셋만 남겼다. 시장 조사·특허·DFM·PV 는 요령으로 들어갔다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `newProduct.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "new-product",
  name: "신제품 개발",
  version: 3,
  description: "기획 · 설계 · 시작품·검증 · 양산 준비. 단계 사이마다 확정 게이트가 있고, 금형·인증 리드타임이 일정에 바로 걸리는 형태.",
  phases: [
    { id: "P1", name: "기획", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "설계", order: 2, color: "#B5761E" },
    { id: "P3", name: "시작품·검증", order: 3, color: "#3E9E63" },
    { id: "P4", name: "양산 준비", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "concept", phaseId: "P1", name: "제품 기획·요구사항 정의", requirement: "required", duration: 15, owner: "기획" },
    { id: "target-cost", phaseId: "P1", name: "목표 원가·판가 설정", requirement: "required", duration: 5 },
    { id: "concept-gate", phaseId: "P1", name: "기획 확정", requirement: "required", duration: 2, gate: ["컨셉·요구사항 승인", "목표 원가 합의", "개발 예산 확보"] },

    { id: "design", phaseId: "P2", name: "설계", requirement: "required", duration: 30, owner: "개발" },
    { id: "bom", phaseId: "P2", name: "BOM·부품 확정", requirement: "required", duration: 5 },
    { id: "design-gate", phaseId: "P2", name: "설계 확정", requirement: "required", duration: 2, gate: ["도면 승인", "BOM 확정", "원가 목표 확인"] },

    { id: "mold", phaseId: "P3", name: "금형 제작", requirement: "conditional", duration: 45, basis: "calendardays", party: "금형 업체" },
    { id: "prototype", phaseId: "P3", name: "시작품 제작", requirement: "required", duration: 15 },
    { id: "dv-test", phaseId: "P3", name: "설계 검증 시험(DV)", requirement: "required", duration: 15, owner: "품질" },
    { id: "cert-test", phaseId: "P3", name: "인증 시험", requirement: "conditional", duration: 30, basis: "calendardays", party: "시험소" },

    { id: "process-design", phaseId: "P4", name: "공정·작업표준 준비", requirement: "required", duration: 15, owner: "생산기술" },
    { id: "pilot", phaseId: "P4", name: "파일럿 생산", requirement: "required", duration: 10, owner: "생산" },
    {
      id: "mp-gate",
      phaseId: "P4",
      name: "양산 이행 승인",
      requirement: "required",
      duration: 2,
      gate: ["DV·인증 합격", "파일럿 수율 확인", "작업표준 배포"],
    },
  ],
  links: [
    { from: "concept", to: "target-cost" },
    { from: "target-cost", to: "concept-gate" },
    { from: "concept-gate", to: "design" },
    { from: "design", to: "bom" },
    { from: "bom", to: "design-gate" },
    { from: "design-gate", to: "mold" },
    { from: "design-gate", to: "prototype" },
    { from: "design-gate", to: "process-design" },
    { from: "prototype", to: "dv-test" },
    { from: "dv-test", to: "cert-test" },
    { from: "dv-test", to: "pilot" },
    { from: "mold", to: "pilot" },
    { from: "process-design", to: "pilot" },
    { from: "pilot", to: "mp-gate" },
    { from: "cert-test", to: "mp-gate" },
  ],
};

export const NEW_PRODUCT_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, NEW_PRODUCT_KNOWLEDGE);

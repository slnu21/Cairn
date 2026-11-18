import type { ProjectTemplate } from "../template";
import { NEW_PRODUCT_KNOWLEDGE } from "./newProduct.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 신제품 개발 — 설계 반복이 있고, 금형·부품 같은 외부 리드타임이 끼는 형태.
 *
 * 이 템플릿의 요지: **금형과 부품 조달은 달력일로 흐른다.** 설계가 하루 늦으면
 * 금형 착수가 하루 늦고, 그건 그대로 양산 일정이 된다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `newProduct.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "new-product",
  name: "신제품 개발",
  version: 2,
  description:
    "기획 · 선행검토 · 설계 · 시작품 · 검증 · 양산. 금형·부품 조달 리드타임이 설계 일정에 바로 걸리는 형태.",
  phases: [
    { id: "P1", name: "기획", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "선행검토", order: 2, color: "#B5761E" },
    { id: "P3", name: "설계", order: 3, color: "#3E9E63" },
    { id: "P4", name: "시작품·검증", order: 4, color: "#8E2547" },
    { id: "P5", name: "양산 준비", order: 5, color: "#6B4FB0" },
  ],
  items: [
    { id: "concept", phaseId: "P1", name: "제품 기획·컨셉 정의", requirement: "required", duration: 10 },
    { id: "market", phaseId: "P1", name: "시장·경쟁 조사", requirement: "recommended", duration: 10 },
    { id: "target-cost", phaseId: "P1", name: "목표 원가·판가 설정", requirement: "required", duration: 5 },
    { id: "prd", phaseId: "P1", name: "제품 요구사항 정의", requirement: "required", duration: 10 },
    {
      id: "concept-gate",
      phaseId: "P1",
      name: "기획 확정",
      requirement: "required",
      duration: 2,
      gate: ["컨셉 승인", "목표 원가 합의", "개발 예산 확보"],
    },

    { id: "tech-feasibility", phaseId: "P2", name: "기술 타당성 검토", requirement: "required", duration: 10 },
    { id: "patent", phaseId: "P2", name: "선행 특허 조사", requirement: "recommended", duration: 8 },
    { id: "regulation", phaseId: "P2", name: "규제·인증 요건 조사", requirement: "required", duration: 8, notes: "인증 리드타임이 길다. 여기서 놓치면 양산 직전에 막힌다" },
    { id: "make-buy", phaseId: "P2", name: "내외제 판단", requirement: "recommended", duration: 5 },

    { id: "basic-design", phaseId: "P3", name: "기본 설계", requirement: "required", duration: 20 },
    { id: "detail-design", phaseId: "P3", name: "상세 설계", requirement: "required", duration: 25 },
    { id: "dfm", phaseId: "P3", name: "제조성 검토(DFM)", requirement: "recommended", duration: 8 },
    { id: "bom", phaseId: "P3", name: "BOM 확정", requirement: "required", duration: 5 },
    {
      id: "design-gate",
      phaseId: "P3",
      name: "설계 확정",
      requirement: "required",
      duration: 2,
      gate: ["도면 승인", "BOM 확정", "원가 목표 달성", "제조성 검토 반영"],
    },

    { id: "mold", phaseId: "P4", name: "금형 제작", requirement: "conditional", duration: 45, basis: "calendardays", party: "금형사" },
    { id: "part-sourcing", phaseId: "P4", name: "시작 부품 조달", requirement: "required", duration: 30, basis: "calendardays" },
    { id: "prototype", phaseId: "P4", name: "시작품 제작", requirement: "required", duration: 10 },
    { id: "dv-test", phaseId: "P4", name: "설계 검증 시험(DV)", requirement: "required", duration: 15 },
    { id: "cert-test", phaseId: "P4", name: "인증 시험", requirement: "conditional", duration: 30, basis: "calendardays", party: "인증기관" },
    { id: "design-change", phaseId: "P4", name: "설계 변경 반영", requirement: "required", duration: 10 },

    { id: "pv-test", phaseId: "P5", name: "양산 검증 시험(PV)", requirement: "required", duration: 10 },
    { id: "process-design", phaseId: "P5", name: "공정 설계·작업표준", requirement: "required", duration: 10 },
    { id: "equipment", phaseId: "P5", name: "양산 설비·치공구 준비", requirement: "required", duration: 20 },
    { id: "pilot", phaseId: "P5", name: "파일럿 생산", requirement: "required", duration: 5 },
    {
      id: "mp-gate",
      phaseId: "P5",
      name: "양산 이행 승인",
      requirement: "required",
      duration: 2,
      gate: ["PV 합격", "인증 취득", "공정 능력 확보", "작업표준 배포", "초도 물량 확보"],
    },
  ],
  links: [
    { from: "concept", to: "market", type: "SS", lag: 0 },
    { from: "market", to: "concept-gate" },
    { from: "concept", to: "target-cost" },
    { from: "concept", to: "prd" },
    { from: "prd", to: "concept-gate" },
    { from: "target-cost", to: "concept-gate" },
    { from: "concept-gate", to: "tech-feasibility" },
    { from: "concept-gate", to: "patent" },
    { from: "patent", to: "design-gate" },
    { from: "concept-gate", to: "regulation" },
    { from: "tech-feasibility", to: "make-buy" },
    { from: "make-buy", to: "bom" },
    { from: "tech-feasibility", to: "basic-design" },
    { from: "basic-design", to: "detail-design" },
    { from: "detail-design", to: "dfm", type: "SS", lag: 10 },
    { from: "detail-design", to: "bom" },
    { from: "bom", to: "design-gate" },
    { from: "dfm", to: "design-gate" },
    { from: "design-gate", to: "mold" },
    { from: "design-gate", to: "part-sourcing" },
    { from: "mold", to: "prototype" },
    { from: "part-sourcing", to: "prototype" },
    { from: "prototype", to: "dv-test" },
    { from: "regulation", to: "cert-test", type: "FS", lag: 0 },
    { from: "prototype", to: "cert-test" },
    { from: "dv-test", to: "design-change" },
    { from: "design-change", to: "pv-test" },
    { from: "design-gate", to: "process-design" },
    { from: "design-gate", to: "equipment" },
    { from: "process-design", to: "pilot" },
    { from: "equipment", to: "pilot" },
    { from: "pv-test", to: "mp-gate" },
    { from: "pilot", to: "mp-gate" },
    { from: "cert-test", to: "mp-gate" },
  ],
};

export const NEW_PRODUCT_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, NEW_PRODUCT_KNOWLEDGE);

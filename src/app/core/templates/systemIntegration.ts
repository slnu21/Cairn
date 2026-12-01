import type { ProjectTemplate } from "../template";
import { SI_KNOWLEDGE } from "./systemIntegration.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 시스템 구축(SI) — 산출물 승인 흐름이 있는 형태.
 *
 * 이 템플릿의 요지: **요구사항·설계를 확정하고 넘어간다.** 확정되지 않은 채 개발로 넘어가면
 * 그 비용은 시험 단계에서 몇 배로 돌아온다.
 *
 * v3(2026-12-01) — 29 → 11 항목. 일반적인 구축 절차(분석·설계 → 개발 → 시험 → 이행·안정화)의
 * 뼈대만 남겼다. 아키텍처·DB·화면·인터페이스 설계는 '설계' 하나로, 시험 계획·결함 조치는 시험
 * 항목의 요령으로 들어갔다. 더 나눠야 하면 프로젝트에서 활동을 더한다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `systemIntegration.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "system-integration",
  name: "시스템 구축(SI)",
  version: 3,
  description: "분석·설계 · 개발 · 시험 · 이행/안정화. 요구사항과 설계를 확정하고 넘어가는 형태.",
  phases: [
    { id: "P1", name: "분석·설계", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "개발", order: 2, color: "#B5761E" },
    { id: "P3", name: "시험", order: 3, color: "#3E9E63" },
    { id: "P4", name: "이행·안정화", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "req-def", phaseId: "P1", name: "요구사항 정의", requirement: "required", duration: 15, owner: "PM" },
    { id: "design", phaseId: "P1", name: "설계(화면·데이터·연계)", requirement: "required", duration: 20, gate: ["요구사항 확정", "설계서 승인"] },

    { id: "env-dev", phaseId: "P2", name: "개발 환경 구축", requirement: "required", duration: 5 },
    { id: "dev", phaseId: "P2", name: "개발", requirement: "required", duration: 30 },
    { id: "interface", phaseId: "P2", name: "외부 시스템 연계", requirement: "conditional", duration: 15 },
    { id: "migration-dev", phaseId: "P2", name: "데이터 이행 준비", requirement: "conditional", duration: 10 },

    { id: "sit", phaseId: "P3", name: "통합 시험", requirement: "required", duration: 10 },
    { id: "uat", phaseId: "P3", name: "사용자 인수 시험(UAT)", requirement: "required", duration: 5, gate: ["치명 결함 0건", "사용자 확인 서명"] },

    { id: "training", phaseId: "P4", name: "사용자 교육·매뉴얼", requirement: "required", duration: 5 },
    { id: "cutover", phaseId: "P4", name: "오픈(이행)", requirement: "required", duration: 2, owner: "PM", gate: ["이행 리허설 완료", "롤백 계획 준비"] },
    { id: "stabilize", phaseId: "P4", name: "안정화 지원", requirement: "required", duration: 15 },
  ],
  links: [
    { from: "req-def", to: "design" },
    { from: "req-def", to: "env-dev" },
    { from: "design", to: "dev" },
    { from: "env-dev", to: "dev" },
    { from: "design", to: "interface" },
    { from: "design", to: "migration-dev" },
    { from: "dev", to: "sit" },
    { from: "interface", to: "sit" },
    { from: "sit", to: "uat" },
    { from: "sit", to: "training" },
    { from: "uat", to: "cutover" },
    { from: "training", to: "cutover" },
    { from: "migration-dev", to: "cutover" },
    { from: "cutover", to: "stabilize" },
  ],
};

export const SI_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, SI_KNOWLEDGE);

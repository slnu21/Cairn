import type { ProjectTemplate } from "../template";
import { SI_KNOWLEDGE } from "./systemIntegration.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 시스템 구축(SI) — 산출물 승인 흐름이 촘촘한 형태.
 *
 * 이 템플릿의 요지: **각 단계의 끝에 승인 게이트가 있다.** 요구사항이 확정되지 않은 채
 * 설계로 넘어가면 그 비용은 시험 단계에서 몇 배로 돌아온다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `systemIntegration.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "system-integration",
  name: "시스템 구축(SI)",
  version: 2,
  description:
    "요구분석 · 설계 · 개발 · 시험 · 이행/안정화. 단계마다 산출물 승인 게이트가 걸리는 형태.",
  phases: [
    { id: "P1", name: "요구분석", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "설계", order: 2, color: "#B5761E" },
    { id: "P3", name: "개발", order: 3, color: "#3E9E63" },
    { id: "P4", name: "시험", order: 4, color: "#8E2547" },
    { id: "P5", name: "이행·안정화", order: 5, color: "#6B4FB0" },
  ],
  items: [
    { id: "kickoff", phaseId: "P1", name: "착수·범위 정의", requirement: "required", duration: 5, owner: "PM" },
    { id: "as-is", phaseId: "P1", name: "현행 업무·시스템 분석", requirement: "required", duration: 15 },
    { id: "req-def", phaseId: "P1", name: "요구사항 정의", requirement: "required", duration: 15 },
    { id: "nfr", phaseId: "P1", name: "비기능 요구사항 정의", requirement: "recommended", duration: 5, notes: "성능·보안·가용성. 나중에 정하면 아키텍처를 다시 짠다" },
    { id: "risk-list", phaseId: "P1", name: "리스크 목록 작성", requirement: "recommended", duration: 3 },
    {
      id: "req-baseline",
      phaseId: "P1",
      name: "요구사항 확정",
      requirement: "required",
      duration: 3,
      gate: ["요구사항 명세 승인", "범위 합의", "일정·자원 확정"],
    },

    { id: "arch", phaseId: "P2", name: "아키텍처 설계", requirement: "required", duration: 10 },
    { id: "db-design", phaseId: "P2", name: "데이터 모델 설계", requirement: "required", duration: 10 },
    { id: "ui-design", phaseId: "P2", name: "화면 설계", requirement: "required", duration: 15 },
    { id: "if-design", phaseId: "P2", name: "인터페이스 설계", requirement: "required", duration: 8, notes: "연계 대상 시스템 담당자 합의가 필요해 대개 여기서 밀린다" },
    { id: "sec-design", phaseId: "P2", name: "보안 설계", requirement: "conditional", duration: 5 },
    {
      id: "design-review",
      phaseId: "P2",
      name: "설계 검토·확정",
      requirement: "required",
      duration: 3,
      gate: ["설계서 승인", "인터페이스 합의", "보안 검토 의견"],
    },

    { id: "env-dev", phaseId: "P3", name: "개발 환경 구축", requirement: "required", duration: 5 },
    { id: "dev", phaseId: "P3", name: "응용 개발", requirement: "required", duration: 40 },
    { id: "migration-dev", phaseId: "P3", name: "데이터 이행 프로그램 개발", requirement: "conditional", duration: 10 },
    { id: "unit-test", phaseId: "P3", name: "단위 시험", requirement: "required", duration: 10 },
    { id: "code-review", phaseId: "P3", name: "코드 검토", requirement: "recommended", duration: 5 },

    { id: "test-plan", phaseId: "P4", name: "시험 계획 수립", requirement: "required", duration: 5 },
    { id: "sit", phaseId: "P4", name: "통합 시험", requirement: "required", duration: 15 },
    { id: "perf-test", phaseId: "P4", name: "성능 시험", requirement: "conditional", duration: 5 },
    { id: "uat", phaseId: "P4", name: "사용자 인수 시험", requirement: "required", duration: 10 },
    { id: "defect-fix", phaseId: "P4", name: "결함 조치", requirement: "required", duration: 10 },
    {
      id: "test-signoff",
      phaseId: "P4",
      name: "시험 완료 승인",
      requirement: "required",
      duration: 2,
      gate: ["치명 결함 0건", "UAT 서명", "성능 목표 달성"],
    },

    { id: "env-prod", phaseId: "P5", name: "운영 환경 구축", requirement: "required", duration: 5 },
    { id: "data-migration", phaseId: "P5", name: "데이터 이행", requirement: "conditional", duration: 5 },
    { id: "training", phaseId: "P5", name: "사용자 교육", requirement: "required", duration: 5 },
    {
      id: "cutover",
      phaseId: "P5",
      name: "이행·오픈",
      requirement: "required",
      duration: 3,
      gate: ["이행 리허설 완료", "롤백 계획 승인", "운영 인수인계 완료"],
    },
    { id: "stabilize", phaseId: "P5", name: "안정화 지원", requirement: "required", duration: 20 },
    { id: "ops-handover", phaseId: "P5", name: "운영 인수인계 문서", requirement: "required", duration: 5 },
  ],
  links: [
    { from: "kickoff", to: "as-is" },
    { from: "as-is", to: "req-def", type: "SS", lag: 5 },
    { from: "req-def", to: "nfr", type: "SS", lag: 5 },
    { from: "kickoff", to: "risk-list", lag: 5 },
    { from: "risk-list", to: "req-baseline" },
    { from: "req-def", to: "req-baseline" },
    { from: "nfr", to: "req-baseline" },
    { from: "req-baseline", to: "arch" },
    { from: "arch", to: "db-design" },
    { from: "arch", to: "ui-design" },
    { from: "arch", to: "if-design" },
    { from: "arch", to: "sec-design" },
    { from: "sec-design", to: "design-review" },
    { from: "db-design", to: "design-review" },
    { from: "ui-design", to: "design-review" },
    { from: "if-design", to: "design-review" },
    { from: "design-review", to: "env-dev" },
    { from: "env-dev", to: "dev" },
    { from: "design-review", to: "migration-dev" },
    { from: "dev", to: "unit-test", type: "SS", lag: 20 },
    { from: "dev", to: "code-review", type: "SS", lag: 15 },
    { from: "code-review", to: "sit" },
    { from: "unit-test", to: "test-plan", type: "SS", lag: 0 },
    { from: "unit-test", to: "sit" },
    { from: "test-plan", to: "sit" },
    { from: "sit", to: "perf-test" },
    { from: "sit", to: "uat" },
    { from: "uat", to: "defect-fix" },
    { from: "defect-fix", to: "test-signoff" },
    { from: "perf-test", to: "test-signoff" },
    { from: "test-signoff", to: "cutover" },
    { from: "sit", to: "env-prod" },
    { from: "env-prod", to: "cutover" },
    { from: "migration-dev", to: "data-migration" },
    { from: "data-migration", to: "cutover" },
    { from: "uat", to: "training" },
    { from: "training", to: "cutover" },
    { from: "cutover", to: "stabilize" },
    { from: "cutover", to: "ops-handover" },
  ],
};

export const SI_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, SI_KNOWLEDGE);

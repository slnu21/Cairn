import type { ProjectTemplate } from "../template";
import { POC_KNOWLEDGE } from "./poc.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 기술 검증(PoC) — 짧고, 끝이 분명해야 하는 형태.
 *
 * 이 템플릿의 요지: **성공 기준을 먼저 못 박는다.** 기준 없이 시작한 PoC 는
 * "해 보니 되더라"로 끝나고, 그건 확산 판단에 아무 쓸모가 없다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `poc.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "poc",
  name: "기술 검증(PoC)",
  version: 2,
  description:
    "가설과 성공 기준을 먼저 못 박고, 확산 여부 판단으로 끝나는 짧은 형태. 4~8주 규모.",
  phases: [
    { id: "P1", name: "가설·기준", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "준비", order: 2, color: "#B5761E" },
    { id: "P3", name: "실행", order: 3, color: "#3E9E63" },
    { id: "P4", name: "평가·판단", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "problem", phaseId: "P1", name: "풀려는 문제 정의", requirement: "required", duration: 3 },
    { id: "hypothesis", phaseId: "P1", name: "가설 수립", requirement: "required", duration: 2 },
    {
      id: "success-criteria",
      phaseId: "P1",
      name: "성공 기준 정의",
      requirement: "required",
      duration: 3,
      notes: "숫자로 적는다. '괜찮으면'은 기준이 아니다",
      gate: ["측정 가능한 기준으로 서술", "판단 주체 합의", "실패 시 처리 합의"],
    },
    { id: "scope", phaseId: "P1", name: "범위·제외 범위 명시", requirement: "required", duration: 2 },
    { id: "budget", phaseId: "P1", name: "예산·기간 상한 설정", requirement: "recommended", duration: 1, notes: "상한이 없으면 PoC 가 끝나지 않는다" },

    { id: "data", phaseId: "P2", name: "데이터·샘플 확보", requirement: "required", duration: 10 },
    { id: "env", phaseId: "P2", name: "실험 환경 구축", requirement: "required", duration: 5 },
    { id: "vendor-poc", phaseId: "P2", name: "외부 솔루션·업체 섭외", requirement: "conditional", duration: 15, basis: "calendardays" },
    { id: "baseline", phaseId: "P2", name: "기준선(현행) 측정", requirement: "required", duration: 3, notes: "비교 대상이 없으면 좋아졌는지 알 수 없다" },
    { id: "security-review", phaseId: "P2", name: "데이터 반출·보안 검토", requirement: "conditional", duration: 5 },

    { id: "build", phaseId: "P3", name: "프로토타입 구현", requirement: "required", duration: 15 },
    { id: "experiment", phaseId: "P3", name: "실험 수행", requirement: "required", duration: 10 },
    { id: "measure", phaseId: "P3", name: "결과 측정", requirement: "required", duration: 5 },
    { id: "iterate", phaseId: "P3", name: "조건 바꿔 재실험", requirement: "recommended", duration: 8 },

    { id: "analysis", phaseId: "P4", name: "결과 분석", requirement: "required", duration: 5 },
    { id: "cost-estimate", phaseId: "P4", name: "실적용 시 비용·기간 추정", requirement: "required", duration: 5 },
    { id: "limits", phaseId: "P4", name: "한계·리스크 정리", requirement: "required", duration: 3, notes: "안 되는 조건을 적는 것이 되는 조건을 적는 것보다 값지다" },
    { id: "report", phaseId: "P4", name: "보고서 작성", requirement: "required", duration: 5 },
    {
      id: "decision",
      phaseId: "P4",
      name: "확산 여부 판단",
      requirement: "required",
      duration: 2,
      gate: ["성공 기준 대비 결과 제시", "실적용 비용·기간 추정", "한계·리스크 명시", "다음 단계 결정"],
    },
  ],
  links: [
    { from: "problem", to: "hypothesis" },
    { from: "hypothesis", to: "success-criteria" },
    { from: "success-criteria", to: "scope" },
    { from: "scope", to: "budget" },
    { from: "budget", to: "build" },
    { from: "scope", to: "data" },
    { from: "scope", to: "env" },
    { from: "scope", to: "vendor-poc" },
    { from: "vendor-poc", to: "build" },
    { from: "data", to: "security-review" },
    { from: "security-review", to: "build" },
    { from: "data", to: "baseline" },
    { from: "env", to: "build" },
    { from: "data", to: "build" },
    { from: "build", to: "experiment" },
    { from: "baseline", to: "experiment" },
    { from: "experiment", to: "measure" },
    { from: "measure", to: "iterate" },
    { from: "measure", to: "analysis" },
    { from: "iterate", to: "analysis" },
    { from: "analysis", to: "cost-estimate" },
    { from: "analysis", to: "limits" },
    { from: "cost-estimate", to: "report" },
    { from: "limits", to: "report" },
    { from: "report", to: "decision" },
  ],
};

export const POC_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, POC_KNOWLEDGE);

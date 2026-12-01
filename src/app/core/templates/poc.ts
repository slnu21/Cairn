import type { ProjectTemplate } from "../template";
import { POC_KNOWLEDGE } from "./poc.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 기술 검증(PoC) — 짧고, 끝이 분명해야 하는 형태.
 *
 * 이 템플릿의 요지: **성공 기준을 먼저 못 박는다.** 기준 없이 시작한 PoC 는
 * "해 보니 되더라"로 끝나고, 그건 확산 판단에 아무 쓸모가 없다.
 *
 * v3(2026-12-01) — 19 → 9 항목. 문제·가설 → 기준 → 준비 → 실행 → 판단의 뼈대만 남겼다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `poc.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "poc",
  name: "기술 검증(PoC)",
  version: 3,
  description: "가설과 성공 기준을 먼저 못 박고, 확산 여부 판단으로 끝나는 짧은 형태. 4~8주 규모.",
  phases: [
    { id: "P1", name: "목표·기준", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "준비", order: 2, color: "#B5761E" },
    { id: "P3", name: "실행", order: 3, color: "#3E9E63" },
    { id: "P4", name: "평가·판단", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "problem", phaseId: "P1", name: "문제·가설 정의", requirement: "required", duration: 3 },
    {
      id: "success-criteria",
      phaseId: "P1",
      name: "성공 기준·범위 정의",
      requirement: "required",
      duration: 3,
      notes: "숫자로 적는다. '괜찮으면'은 기준이 아니다",
      gate: ["측정 가능한 기준으로 서술", "판단 주체·기한 합의"],
    },

    { id: "data", phaseId: "P2", name: "데이터·환경 준비", requirement: "required", duration: 10 },
    { id: "baseline", phaseId: "P2", name: "현행 기준선 측정", requirement: "required", duration: 3, notes: "비교 대상이 없으면 좋아졌는지 알 수 없다" },
    { id: "vendor-poc", phaseId: "P2", name: "외부 솔루션·업체 섭외", requirement: "conditional", duration: 15, basis: "calendardays" },

    { id: "build", phaseId: "P3", name: "프로토타입 구현", requirement: "required", duration: 15 },
    { id: "experiment", phaseId: "P3", name: "실험·측정", requirement: "required", duration: 10 },

    { id: "analysis", phaseId: "P4", name: "결과 분석·보고", requirement: "required", duration: 5 },
    {
      id: "decision",
      phaseId: "P4",
      name: "확산 여부 판단",
      requirement: "required",
      duration: 2,
      gate: ["성공 기준 대비 결과 제시", "실적용 비용·기간 추정", "한계·리스크 명시"],
    },
  ],
  links: [
    { from: "problem", to: "success-criteria" },
    { from: "success-criteria", to: "data" },
    { from: "success-criteria", to: "vendor-poc" },
    { from: "data", to: "baseline" },
    { from: "data", to: "build" },
    { from: "vendor-poc", to: "build" },
    { from: "build", to: "experiment" },
    { from: "baseline", to: "experiment" },
    { from: "experiment", to: "analysis" },
    { from: "analysis", to: "decision" },
  ],
};

export const POC_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, POC_KNOWLEDGE);

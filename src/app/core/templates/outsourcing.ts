import type { ProjectTemplate } from "../template";
import { OUTSOURCING_KNOWLEDGE } from "./outsourcing.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 외주 용역 — 대금 지급 시점이 게이트에 묶이는 형태.
 *
 * 이 템플릿의 요지: **검수 기준을 계약 전에 적는다.** 계약 후에 적으면 그건 협상이지 기준이 아니다.
 *
 * v3(2026-12-01) — 25 → 12 항목. 발주 준비 → 선정·계약 → 수행 → 검수·정산의 뼈대만 남겼다.
 * 설명회·질의응답·주간 점검·변경 관리는 요령으로, 중도금·법무 검토는 필요하면 활동을 더한다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `outsourcing.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "outsourcing",
  name: "외주 용역",
  version: 3,
  description: "과업 정의 · 업체 선정·계약 · 수행 · 검수·정산. 검수 기준을 계약 전에 정하고, 대금 지급이 검수에 묶이는 형태.",
  phases: [
    { id: "P1", name: "발주 준비", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "선정·계약", order: 2, color: "#B5761E" },
    { id: "P3", name: "수행", order: 3, color: "#3E9E63" },
    { id: "P4", name: "검수·정산", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "sow", phaseId: "P1", name: "과업 범위·지시서 작성", requirement: "required", duration: 10, owner: "PM" },
    { id: "acceptance-criteria", phaseId: "P1", name: "검수 기준 정의", requirement: "required", duration: 3, owner: "PM", notes: "계약 전에 적는다 — 계약 뒤에 적으면 협상이다" },
    { id: "budget-plan", phaseId: "P1", name: "예산 확보", requirement: "required", duration: 10 },
    { id: "rfp", phaseId: "P1", name: "RFP 작성·공고", requirement: "required", duration: 10, owner: "구매" },

    { id: "evaluation", phaseId: "P2", name: "제안 접수·평가", requirement: "required", duration: 15 },
    {
      id: "contract",
      phaseId: "P2",
      name: "계약 체결",
      requirement: "required",
      duration: 10,
      owner: "구매",
      gate: ["과업 범위 확정", "검수 기준 반영", "지급 조건 합의"],
    },

    { id: "kickoff-meeting", phaseId: "P3", name: "착수 회의", requirement: "required", duration: 1 },
    { id: "execution", phaseId: "P3", name: "용역 수행", requirement: "required", duration: 40, party: "수행 업체" },
    { id: "interim-report", phaseId: "P3", name: "중간 보고", requirement: "required", duration: 2, gate: ["중간 산출물 제출", "일정·이슈 점검"] },

    { id: "review", phaseId: "P4", name: "산출물 검토·보완", requirement: "required", duration: 10 },
    { id: "acceptance", phaseId: "P4", name: "검수 확정", requirement: "required", duration: 2, gate: ["검수 기준 대비 확인", "보완 완료", "검수 조서 서명"] },
    { id: "payment", phaseId: "P4", name: "대금 지급", requirement: "required", duration: 5 },
  ],
  links: [
    { from: "sow", to: "acceptance-criteria" },
    { from: "acceptance-criteria", to: "rfp" },
    { from: "budget-plan", to: "rfp" },
    { from: "rfp", to: "evaluation" },
    { from: "evaluation", to: "contract" },
    { from: "contract", to: "kickoff-meeting" },
    { from: "kickoff-meeting", to: "execution" },
    { from: "execution", to: "interim-report", type: "SS", lag: 20 },
    { from: "execution", to: "review" },
    { from: "interim-report", to: "review" },
    { from: "review", to: "acceptance" },
    { from: "acceptance", to: "payment" },
  ],
};

export const OUTSOURCING_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, OUTSOURCING_KNOWLEDGE);

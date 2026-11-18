import type { ProjectTemplate } from "../template";
import { OUTSOURCING_KNOWLEDGE } from "./outsourcing.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 외주 용역 — 대금 지급 시점이 게이트에 묶이는 형태.
 *
 * 이 템플릿의 요지: **검수 기준을 계약 전에 적는다.** 계약 후에 적으면 그건 협상이지 기준이 아니다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `outsourcing.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "outsourcing",
  name: "외주 용역",
  version: 2,
  description:
    "RFP · 업체 선정 · 계약 · 수행/중간보고 · 검수 · 정산. 대금 지급 시점이 게이트에 묶이는 형태.",
  phases: [
    { id: "P1", name: "기획·RFP", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "업체 선정", order: 2, color: "#B5761E" },
    { id: "P3", name: "계약", order: 3, color: "#3E9E63" },
    { id: "P4", name: "수행·관리", order: 4, color: "#8E2547" },
    { id: "P5", name: "검수·정산", order: 5, color: "#6B4FB0" },
  ],
  items: [
    { id: "need", phaseId: "P1", name: "발주 필요성·범위 정의", requirement: "required", duration: 5 },
    { id: "budget-plan", phaseId: "P1", name: "예산 확보", requirement: "required", duration: 10 },
    { id: "sow", phaseId: "P1", name: "과업 지시서 작성", requirement: "required", duration: 10 },
    {
      id: "acceptance-criteria",
      phaseId: "P1",
      name: "검수 기준 정의",
      requirement: "required",
      duration: 5,
      notes: "계약 전에 적는다. 계약 후에 적으면 그건 협상이지 기준이 아니다",
    },
    { id: "rfp", phaseId: "P1", name: "RFP 작성·공고", requirement: "required", duration: 5 },

    { id: "briefing", phaseId: "P2", name: "제안 설명회", requirement: "recommended", duration: 2 },
    { id: "qna", phaseId: "P2", name: "질의응답 처리", requirement: "recommended", duration: 5 },
    { id: "proposal", phaseId: "P2", name: "제안서 접수", requirement: "required", duration: 15, basis: "calendardays" },
    { id: "evaluation", phaseId: "P2", name: "제안 평가", requirement: "required", duration: 5 },
    {
      id: "selection",
      phaseId: "P2",
      name: "업체 선정",
      requirement: "required",
      duration: 3,
      gate: ["평가표 작성", "복수 제안 확보", "선정 사유 기록"],
    },

    { id: "negotiation", phaseId: "P3", name: "협상·조건 조정", requirement: "required", duration: 5 },
    { id: "legal", phaseId: "P3", name: "법무 검토", requirement: "conditional", duration: 5 },
    {
      id: "contract",
      phaseId: "P3",
      name: "계약 체결",
      requirement: "required",
      duration: 5,
      gate: ["과업 범위 확정", "검수 기준 반영", "지급 조건 합의", "법무 검토 완료"],
    },
    { id: "kickoff-meeting", phaseId: "P3", name: "착수 회의", requirement: "required", duration: 1 },

    { id: "execution", phaseId: "P4", name: "용역 수행", requirement: "required", duration: 60, basis: "calendardays", party: "선정 업체" },
    { id: "weekly", phaseId: "P4", name: "주간 진도 점검", requirement: "recommended", duration: 40 },
    {
      id: "interim-report",
      phaseId: "P4",
      name: "중간 보고",
      requirement: "required",
      duration: 3,
      gate: ["중간 산출물 제출", "일정 준수 확인", "이슈 조치 계획"],
    },
    { id: "interim-payment", phaseId: "P4", name: "중도금 지급", requirement: "conditional", duration: 5 },
    { id: "change-control", phaseId: "P4", name: "과업 변경 관리", requirement: "recommended", duration: 5, notes: "변경을 구두로 받으면 검수 때 근거가 없다" },

    { id: "deliverable", phaseId: "P5", name: "최종 산출물 접수", requirement: "required", duration: 3 },
    { id: "review", phaseId: "P5", name: "산출물 검토", requirement: "required", duration: 10 },
    { id: "fix", phaseId: "P5", name: "보완 요청·조치", requirement: "required", duration: 10 },
    {
      id: "acceptance",
      phaseId: "P5",
      name: "검수 확정",
      requirement: "required",
      duration: 3,
      gate: ["검수 기준 대비 확인", "보완 사항 조치 완료", "검수 조서 서명"],
    },
    { id: "payment", phaseId: "P5", name: "잔금 지급", requirement: "required", duration: 10 },
    { id: "lessons", phaseId: "P5", name: "수행 평가·기록", requirement: "recommended", duration: 3, notes: "다음 발주에서 같은 업체를 쓸지 판단하는 근거" },
  ],
  links: [
    { from: "need", to: "budget-plan" },
    { from: "need", to: "sow" },
    { from: "sow", to: "acceptance-criteria" },
    { from: "acceptance-criteria", to: "rfp" },
    { from: "budget-plan", to: "rfp" },
    { from: "rfp", to: "briefing" },
    { from: "briefing", to: "qna" },
    { from: "qna", to: "proposal" },
    { from: "rfp", to: "proposal" },
    { from: "proposal", to: "evaluation" },
    { from: "evaluation", to: "selection" },
    { from: "selection", to: "negotiation" },
    { from: "negotiation", to: "legal" },
    { from: "negotiation", to: "contract" },
    { from: "legal", to: "contract" },
    { from: "contract", to: "kickoff-meeting" },
    { from: "kickoff-meeting", to: "execution" },
    { from: "execution", to: "weekly", type: "SS", lag: 5 },
    { from: "execution", to: "interim-report", type: "SS", lag: 25 },
    { from: "interim-report", to: "interim-payment" },
    { from: "interim-payment", to: "payment" },
    { from: "execution", to: "change-control", type: "SS", lag: 10 },
    { from: "execution", to: "deliverable" },
    { from: "deliverable", to: "review" },
    { from: "review", to: "fix" },
    { from: "fix", to: "acceptance" },
    { from: "acceptance", to: "payment" },
    { from: "acceptance", to: "lessons" },
  ],
};

export const OUTSOURCING_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, OUTSOURCING_KNOWLEDGE);

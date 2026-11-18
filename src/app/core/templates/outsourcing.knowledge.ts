/** 외주 용역 — 항목별 조건·요령·산출물. 초안 2026-11-18, 실무 검토 대기. */

import type { TemplateKnowledge } from "./knowledge";

export const OUTSOURCING_KNOWLEDGE: TemplateKnowledge = {
  need: {
    guidance: "왜 외부에 맡기는지, 무엇을 받으면 끝인지 적는다.",
    deliverables: ["발주 요청서"],
  },
  "budget-plan": {
    guidance: "예산 확보 절차(품의·예산 심의)의 일정을 먼저 확인한다. 심의 날짜가 공고 일정을 정한다.",
    deliverables: ["예산 확보 품의"],
  },
  sow: {
    guidance: "과업 범위·산출물·일정·투입 조건을 구체적으로 쓴다. 모호한 과업이 나중에 변경 다툼이 된다.",
    deliverables: ["과업 지시서"],
  },
  "acceptance-criteria": {
    guidance: "검수 기준은 계약 전에 적는다 — 산출물마다 합격 조건을 붙인다.",
    deliverables: ["검수 기준"],
  },
  rfp: {
    guidance: "과업 지시서·검수 기준·평가 기준을 RFP 에 함께 싣는다.",
    deliverables: ["RFP"],
  },
  briefing: {
    guidance: "모든 제안사에 같은 정보를 같은 자리에서 준다.",
    deliverables: ["설명회 자료"],
  },
  qna: {
    guidance: "답변은 공지로 모든 제안사에 똑같이 보낸다.",
    deliverables: ["질의응답 공지"],
  },
  proposal: {
    guidance: "접수 기한과 제출 형식을 지킨 것만 받는다.",
    deliverables: ["접수 제안서 목록"],
  },
  evaluation: {
    guidance: "평가표는 RFP 를 공고하기 전에 정해 둔다.",
    deliverables: ["제안 평가표"],
  },
  selection: {
    guidance: "평가 결과와 선정 사유를 남긴다.",
    deliverables: ["업체 선정 보고"],
  },
  negotiation: {
    guidance: "범위·가격·일정·인력·지급 조건을 조정하고 합의한 내용을 문서로 남긴다.",
    deliverables: ["협상 결과"],
  },
  legal: {
    condition: "표준 계약서를 벗어나거나 금액·위험이 사내 기준 이상일 때",
    guidance: "지식재산권·비밀유지·지체상금·하자보증 조항을 본다.",
    deliverables: ["법무 검토 의견"],
  },
  contract: {
    guidance: "과업 지시서와 검수 기준을 계약서에 붙인다.",
    deliverables: ["계약서"],
  },
  "kickoff-meeting": {
    guidance: "범위·일정·보고 체계·연락 창구를 양쪽이 함께 확인한다.",
    deliverables: ["착수 회의록"],
  },
  execution: {
    guidance: "산출물 단위 일정으로 관리한다.",
    deliverables: ["수행 계획서"],
  },
  weekly: {
    guidance: "계획 대비 진척·이슈·다음 주 계획을 같은 양식으로 받는다.",
    deliverables: ["주간 보고"],
  },
  "interim-report": {
    guidance: "중간 산출물로 방향이 맞는지 확인한다. 여기서 바로잡는 것이 끝에서 고치는 것보다 싸다.",
    deliverables: ["중간 보고서"],
  },
  "interim-payment": {
    condition: "계약에 중도금 조건이 있을 때",
    guidance: "지급 조건(중간 보고 승인 등)이 채워졌는지 확인하고 지급한다.",
    deliverables: ["중도금 지급 품의"],
  },
  "change-control": {
    guidance: "범위가 바뀌면 문서로 요청·승인한다. 말로 한 합의는 정산 때 다툼이 된다.",
    deliverables: ["변경 요청·승인 기록"],
  },
  deliverable: {
    guidance: "과업 지시서의 산출물 목록과 대조해 받는다.",
    deliverables: ["산출물 접수 목록"],
  },
  review: {
    guidance: "계약 전에 정한 검수 기준으로 판정한다.",
    deliverables: ["산출물 검토 의견"],
  },
  fix: {
    guidance: "보완 요청은 항목과 기한을 문서로 보낸다.",
    deliverables: ["보완 요청서", "보완 조치 결과"],
  },
  acceptance: {
    guidance: "검수 기준을 모두 채웠는지 확인하고 확정한다.",
    deliverables: ["검수 확인서"],
  },
  payment: {
    guidance: "검수를 확정한 뒤 잔금을 지급한다. 하자보증 조건을 확인한다.",
    deliverables: ["잔금 지급 품의"],
  },
  lessons: {
    guidance: "업체 수행 평가와 배운 점을 남긴다 — 다음 발주의 업체 선정에 쓴다.",
    deliverables: ["수행 평가서"],
  },
};

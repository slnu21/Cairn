/** 외주 용역 — 항목별 조건·요령·산출물. v3 간소화 2026-12-01(합친 항목의 요령은 한 문단으로 모았다). */

import type { TemplateKnowledge } from "./knowledge";

export const OUTSOURCING_KNOWLEDGE: TemplateKnowledge = {
  sow: {
    guidance: "왜 맡기는지와 과업 범위·산출물·일정·투입 조건을 구체적으로 쓴다. 모호한 과업이 나중에 변경 다툼이 된다.",
    deliverables: ["과업 지시서"],
  },
  "acceptance-criteria": {
    guidance: "산출물마다 합격 조건을 붙인다. 계약 전에 적어야 기준이고, 계약 뒤에 적으면 협상이다.",
    deliverables: ["검수 기준"],
  },
  "budget-plan": {
    guidance: "예산 확보 절차(품의·예산 심의)의 일정을 먼저 확인한다. 심의 날짜가 공고 일정을 정한다.",
    deliverables: ["예산 확보 품의"],
  },
  rfp: {
    guidance: "과업 지시서·검수 기준·평가 기준을 RFP 에 함께 싣는다. 평가 기준은 공고 전에 정해 둔다.",
    deliverables: ["RFP"],
  },
  evaluation: {
    guidance: "질의응답은 모든 제안사에 같이 공유한다. 평가표로 점수를 매기고 선정 사유를 남긴다.",
    deliverables: ["제안 평가표", "업체 선정 보고"],
  },
  contract: {
    guidance: "과업 지시서와 검수 기준을 계약서에 붙이고, 지급 조건(선금·중도금·잔금)·지체상금·지식재산권·하자보증을 확인한다. 표준 계약서를 벗어나면 법무 검토를 받는다.",
    deliverables: ["계약서"],
  },
  "kickoff-meeting": {
    guidance: "범위·일정·보고 체계·연락 창구를 양쪽이 함께 확인한다.",
    deliverables: ["착수 회의록"],
  },
  execution: {
    guidance: "산출물 단위 일정으로 관리하고 정기적으로 진도를 본다. 범위가 바뀌면 문서로 요청·승인한다 — 말로 한 합의는 정산 때 다툼이 된다.",
    deliverables: ["수행 계획서", "변경 요청·승인 기록"],
  },
  "interim-report": {
    guidance: "중간 산출물로 방향이 맞는지 확인한다. 여기서 바로잡는 것이 끝에서 고치는 것보다 싸다. 중도금 조건이 있으면 이 승인에 묶는다.",
    deliverables: ["중간 보고서"],
  },
  review: {
    guidance: "계약 전에 정한 검수 기준으로 판정하고, 보완 요청은 항목과 기한을 문서로 보낸다.",
    deliverables: ["산출물 검토 의견", "보완 조치 결과"],
  },
  acceptance: {
    guidance: "검수 기준을 모두 채웠는지 확인하고 확정한다.",
    deliverables: ["검수 확인서"],
  },
  payment: {
    guidance: "검수를 확정한 뒤 잔금을 지급하고 하자보증 조건을 확인한다. 다음 발주를 위해 업체 수행 평가를 남겨 두면 좋다.",
    deliverables: ["잔금 지급 품의"],
  },
};

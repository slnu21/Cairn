/** 신제품 개발 — 항목별 조건·요령·산출물. v3 간소화 2026-12-01(합친 항목의 요령은 한 문단으로 모았다). */

import type { TemplateKnowledge } from "./knowledge";

export const NEW_PRODUCT_KNOWLEDGE: TemplateKnowledge = {
  concept: {
    guidance:
      "누구의 어떤 문제를 푸는 제품인지 한 장으로 적고, 성능·크기·사용 환경 같은 요구사항을 숫자로 정한다. 판매 국가의 인증 요건(KC·CE 등)도 이때 확인한다 — 인증 일정이 출시일을 정하는 경우가 많다.",
    deliverables: ["제품 기획서", "제품 요구사항서"],
  },
  "target-cost": {
    guidance: "판가에서 거꾸로 목표 원가를 정한다. 설계를 확정할 때 BOM 원가와 견준다.",
    deliverables: ["목표 원가표"],
  },
  "concept-gate": {
    guidance: "컨셉·요구사항·목표 원가가 합의됐는지 보고 설계로 넘어간다.",
    deliverables: ["기획 확정 승인"],
  },
  design: {
    guidance: "기본 설계에서 상세 도면까지. 제조성(DFM) 의견은 상세 설계 도중에 받는다 — 확정 뒤에 받으면 다시 그린다.",
    deliverables: ["도면"],
  },
  bom: {
    guidance: "품번·수량·공급처·단가를 확정하고 목표 원가와 견준다. 리드타임이 긴 부품을 표시해 둔다.",
    deliverables: ["BOM"],
  },
  "design-gate": {
    guidance: "도면·BOM·원가가 다 됐는지 확인하고 금형·부품 발주에 들어간다.",
    deliverables: ["설계 확정 승인"],
  },
  mold: {
    condition: "사출·프레스처럼 금형으로 만드는 부품이 있을 때",
    guidance: "금형은 외부 리드타임이 길다. 시사출 뒤 수정 횟수(보통 한두 번)를 일정에 넣는다.",
    deliverables: ["금형 시사출 결과"],
  },
  prototype: {
    guidance: "DV·인증·내부 평가에 필요한 수량을 계산해서 만든다. 모자라면 시작품을 다시 만들어야 한다.",
    deliverables: ["시작품"],
  },
  "dv-test": {
    guidance: "요구사항서의 기준으로 판정한다. 불합격은 설계 변경으로 연결하고, 바뀐 설계로 다시 확인한다.",
    deliverables: ["DV 시험 결과서"],
  },
  "cert-test": {
    condition: "법정 인증 대상이거나 판매 국가가 인증을 요구할 때",
    guidance: "시험소 예약이 몇 주 걸린다 — 시작품 일정이 잡히면 바로 예약한다.",
    deliverables: ["인증서"],
  },
  "process-design": {
    guidance: "공정 흐름·작업표준·검사 기준을 정하고 양산 설비·치공구를 준비한다.",
    deliverables: ["공정 흐름도", "작업표준서"],
  },
  pilot: {
    guidance: "양산 조건으로 소량 생산해 수율·택트를 보고, 양산 공정으로 만든 제품으로 DV 기준을 다시 확인한다(PV).",
    deliverables: ["파일럿 생산 결과"],
  },
  "mp-gate": {
    guidance: "DV·인증·파일럿이 끝났는지 확인하고 양산을 승인한다.",
    deliverables: ["양산 이행 승인서"],
  },
};

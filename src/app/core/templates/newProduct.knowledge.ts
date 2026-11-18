/** 신제품 개발 — 항목별 조건·요령·산출물. 초안 2026-11-18, 실무 검토 대기. */

import type { TemplateKnowledge } from "./knowledge";

export const NEW_PRODUCT_KNOWLEDGE: TemplateKnowledge = {
  concept: {
    guidance: "누구의 어떤 문제를 푸는 제품인지 한 장으로 적는다 — 대상 고객·사용 장면·차별점.",
    deliverables: ["제품 컨셉서"],
  },
  market: {
    guidance: "경쟁 제품의 가격·사양·약점을 표로 만든다. 목표 원가·판가의 근거가 된다.",
    deliverables: ["시장·경쟁 분석"],
  },
  "target-cost": {
    guidance: "판가에서 거꾸로 목표 원가를 정한다. 설계를 확정할 때 BOM 원가와 견준다.",
    deliverables: ["목표 원가표"],
  },
  prd: {
    guidance: "요구사항마다 측정할 수 있는 기준을 붙인다 — DV 시험 항목이 여기서 나온다.",
    deliverables: ["제품 요구사항서(PRD)"],
  },
  "concept-gate": {
    guidance: "컨셉·요구사항·목표 원가가 합의됐는지 보고 선행 검토로 넘어간다.",
    deliverables: ["기획 확정 승인"],
  },
  "tech-feasibility": {
    guidance: "위험한 핵심 기술·부품부터 먼저 시험한다. 안 된다는 것을 설계 뒤에 알면 일정이 크게 밀린다.",
    deliverables: ["기술 타당성 보고"],
  },
  patent: {
    guidance: "핵심 구조·기능으로 선행 특허를 찾는다. 저촉 위험이 있으면 설계 확정 전에 회피 설계를 정한다.",
    deliverables: ["선행 특허 조사 보고"],
  },
  regulation: {
    guidance: "판매 국가별 인증(KC·CE·FCC 등)과 시험 기간·비용을 확인한다. 인증 일정이 출시일을 정하는 경우가 많다.",
    deliverables: ["규제·인증 요건 목록"],
  },
  "make-buy": {
    guidance: "부품·공정마다 직접 만들지 외주할지 정한다. BOM 확정 전에 끝나야 한다.",
    deliverables: ["내외제 판단표"],
  },
  "basic-design": {
    guidance: "구조·주요 부품·인터페이스를 정한다. 기술 타당성에서 나온 위험을 여기서 닫는다.",
    deliverables: ["기본 설계도"],
  },
  "detail-design": {
    guidance: "부품 단위 도면과 공차를 확정한다. 제조성 의견은 상세 설계 도중에 받는다.",
    deliverables: ["상세 도면"],
  },
  dfm: {
    guidance: "생산기술·협력사와 함께 가공·조립 난이도를 본다. 금형을 만든 뒤에 바꾸면 비싸다.",
    deliverables: ["DFM 검토 의견"],
  },
  bom: {
    guidance: "품번·수량·공급처·단가를 확정하고 목표 원가와 견준다.",
    deliverables: ["BOM"],
  },
  "design-gate": {
    guidance: "도면·BOM·DFM·원가가 다 됐는지 확인하고 금형·부품 발주에 들어간다.",
    deliverables: ["설계 확정 승인"],
  },
  mold: {
    condition: "사출·프레스처럼 금형으로 만드는 부품이 있을 때",
    guidance: "금형은 외부 리드타임이 길다. 시사출 뒤 수정 횟수(보통 한두 번)를 일정에 넣는다.",
    deliverables: ["금형 시사출 결과"],
  },
  "part-sourcing": {
    guidance: "리드타임이 긴 부품부터 발주한다. 단종·대체 부품 위험도 함께 본다.",
    deliverables: ["시작 부품 발주 목록"],
  },
  prototype: {
    guidance: "DV·인증·내부 평가에 필요한 수량을 계산해서 만든다. 모자라면 시작품을 다시 만들어야 한다.",
    deliverables: ["시작품"],
  },
  "dv-test": {
    guidance: "PRD 의 기준으로 판정한다. 불합격은 설계 변경으로 연결한다.",
    deliverables: ["DV 시험 결과서"],
  },
  "cert-test": {
    condition: "법정 인증 대상이거나 판매 국가가 인증을 요구할 때",
    guidance: "시험소 예약이 몇 주 걸린다 — 시작품 일정이 잡히면 바로 예약한다.",
    deliverables: ["인증 시험 성적서", "인증서"],
  },
  "design-change": {
    guidance: "변경 이력을 남기고 도면·BOM·금형에 같이 반영한다.",
    deliverables: ["설계 변경 기록"],
  },
  "pv-test": {
    guidance: "양산 설비·공정으로 만든 제품으로 DV 와 같은 기준을 다시 확인한다.",
    deliverables: ["PV 시험 결과서"],
  },
  "process-design": {
    guidance: "공정 흐름·작업표준·검사 기준을 정한다.",
    deliverables: ["공정 흐름도", "작업표준서"],
  },
  equipment: {
    guidance: "양산 설비·치공구의 리드타임을 확인하고 설계 확정 직후 발주한다.",
    deliverables: ["설비·치공구 목록"],
  },
  pilot: {
    guidance: "양산 조건으로 소량 생산해 수율·택트를 본다.",
    deliverables: ["파일럿 생산 결과"],
  },
  "mp-gate": {
    guidance: "PV·파일럿·인증이 끝났는지 확인하고 양산을 승인한다.",
    deliverables: ["양산 이행 승인서"],
  },
};

/** 설비·장비 도입 — 항목별 조건·요령·산출물. v4 간소화 2026-12-01(합친 항목의 요령은 한 문단으로 모았다). */

import type { TemplateKnowledge } from "./knowledge";

export const EQUIPMENT_INTRO_KNOWLEDGE: TemplateKnowledge = {
  requirements: {
    guidance:
      "목적과 성능 목표(택트·정밀도·검출력 등)를 숫자로 적고, 설치 위치의 치수·하중·전원·에어와 반입 경로를 실측한다. 반입 경로의 문 폭·승강기 하중이 가장 자주 빠진다.",
    deliverables: ["요구사항서", "현장 조사표"],
  },
  spec: {
    guidance:
      "요구사항을 업체가 견적할 수 있는 말로 옮긴다 — 성능·인터페이스(PLC·MES 신호)·유틸리티·안전 규격·검수 조건. 검수 조건이 사양서에 없으면 FAT 에서 다툰다.",
    deliverables: ["구매 사양서", "검수 조건(FAT·SAT 합격 기준)"],
  },
  rfq: {
    guidance: "같은 사양서·같은 회신 기한으로 두세 곳 이상에 보낸다. 회신이 늦으면 제작 착수가 그대로 밀리므로 독촉할 날을 미리 정해 둔다.",
    deliverables: ["견적 비교표"],
  },
  "vendor-select": {
    guidance: "가격만 보지 않는다 — 사양 충족도·납기·레퍼런스·A/S 를 견준다. 기술 검토 의견서가 구매 품의의 근거가 된다.",
    deliverables: ["기술 검토 의견서"],
  },
  contract: {
    guidance: "납기·지체상금·검수 조건·지급 조건(선금·중도금·잔금)·하자보증 기간을 계약서에 넣는다.",
    deliverables: ["구매 품의서", "계약서"],
  },
  manufacture: {
    guidance: "업체 제작은 주말에도 흐른다(달력일). 설계 승인·가공·조립 같은 마디마다 진척을 확인하고, 기간이 길면 중간에 한 번 가서 본다.",
    deliverables: ["업체 설계 승인도"],
  },
  "utility-build": {
    guidance: "전원·에어·배기·네트워크·바닥 고정을 업체 승인도에 맞춰 준비한다. 라인을 세워야 하면 휴무일에 맞추고, 반입 전에 끝낸다.",
    deliverables: ["부대공사 완료 확인"],
  },
  fat: {
    guidance: "업체 공장에서 사양서의 검수 조건으로 판정한다. 미결 항목은 조치 계획과 기한을 받고 출하를 승인한다 — 출하 뒤에는 고치기 비싸다.",
    deliverables: ["FAT 결과서"],
  },
  customs: {
    condition: "해외 업체에서 들여올 때",
    guidance: "HS 코드·관세율·통관 소요·운송 조건(인코텀즈)을 계약 전에 확인한다. 인증 대상이면 통관에서 막힌다.",
    deliverables: ["통관 서류"],
  },
  ehs: {
    guidance: "안전 인터록·비상정지·방호 덮개·소음을 확인한다. 사내 승인 절차나 법정 인증이 필요하면 제작과 나란히 시작한다 — 설치 뒤에 시작하면 몇 주를 잃는다.",
    deliverables: ["환경안전 검토서"],
  },
  install: {
    guidance: "반입 경로·하차 장비(지게차·크레인)·라인 정지 시간을 생산과 미리 맞춘다.",
    deliverables: ["설치 완료 확인"],
  },
  commission: {
    guidance: "장비 단독 → 라인 연동 순서로 시운전한 뒤, 현장의 실제 조건에서 합격 기준을 다시 확인한다. SAT 합격이 잔금 지급 조건인 경우가 많다.",
    deliverables: ["SAT 결과서"],
  },
  handover: {
    guidance: "작업표준·교육·예비품을 확인하고 생산에 넘긴다. 이관 뒤 몇 주는 정지 시간·불량을 지켜본다 — 필요하면 '안정화' 활동을 더한다.",
    deliverables: ["작업표준서", "교육 기록", "양산 이관 확인서"],
  },
};

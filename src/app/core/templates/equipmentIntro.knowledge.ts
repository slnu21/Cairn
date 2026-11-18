/** 설비·장비 도입 — 항목별 조건·요령·산출물. 초안 2026-11-18, 실무 검토 대기. */

import type { TemplateKnowledge } from "./knowledge";

export const EQUIPMENT_INTRO_KNOWLEDGE: TemplateKnowledge = {
  kickoff: {
    guidance: "목적·범위·완료 기준을 한 장으로 적는다. 하지 않을 것도 적는다 — 범위 밖이 나중에 추가 요청으로 돌아온다.",
    deliverables: ["프로젝트 헌장(목적·범위·일정·예산)", "이해관계자 목록"],
  },
  "site-survey": {
    guidance: "설치 위치의 치수·하중·전원·에어·배기와 반입 경로를 실측한다. 반입 경로의 문 폭·승강기 하중이 가장 자주 빠진다.",
    deliverables: ["현장 조사표(유틸리티·치수·반입 경로)", "레이아웃 초안"],
  },
  requirements: {
    guidance: "잡아야 할 불량 유형마다 크기·대비·허용 오검율을 숫자로 적는다. OK/NG 한도 견본을 이때 모아 둔다 — FAT·SAT 판정 기준이 된다.",
    deliverables: ["검사 요구사항서", "불량 유형별 한도 견본"],
  },
  "tech-scan": {
    guidance: "동종 라인·타사 사례를 두세 개 본다. 업체 데모는 카탈로그가 아니라 우리 샘플로 시험해 보게 한다.",
    deliverables: ["기술 조사 보고(방식 비교)"],
  },
  feasibility: {
    condition: "금액이 사내 투자심의 기준을 넘거나 신규 투자 예산으로 집행할 때",
    guidance: "절감 효과(인원·불량 비용)와 회수 기간을 계산한다. 심의가 월 1회면 그 날짜가 곧 구매 품의의 착수 제약이다.",
    deliverables: ["투자 타당성 검토서"],
  },
  spec: {
    guidance: "요구사항을 업체가 견적할 수 있는 말로 옮긴다 — 성능(택트·검출력)·인터페이스(PLC·MES 신호)·유틸리티·안전 규격·검수 조건. 검수 조건이 사양서에 없으면 FAT 에서 다툰다.",
    deliverables: ["구매 사양서", "검수 조건(FAT·SAT 합격 기준)"],
  },
  "vendor-longlist": {
    guidance: "후보를 다섯 곳 안팎으로 넓게 잡고, 사전 접촉으로 납기·레퍼런스·A/S 거점을 확인한다.",
    deliverables: ["업체 후보 목록"],
  },
  rfq: {
    guidance: "같은 사양서·같은 회신 기한으로 보낸다. 회신이 늦으면 제작 착수가 그대로 밀리므로 독촉할 날을 미리 정해 둔다.",
    deliverables: ["견적 비교표"],
  },
  "vendor-select": {
    guidance: "가격만 보지 않는다 — 사양 충족도·납기·레퍼런스·A/S 를 점수표로 견준다. 기술 검토 의견서가 구매 품의의 근거가 된다.",
    deliverables: ["기술 검토 의견서", "업체 평가표"],
  },
  contract: {
    guidance: "납기·지체상금·검수 조건(FAT·SAT 합격 기준)·지급 조건(선금·중도금·잔금)·하자보증 기간을 계약서에 넣는다.",
    deliverables: ["구매 품의서", "계약서"],
  },
  customs: {
    condition: "해외 업체에서 조달할 때",
    guidance: "HS 코드·관세율·통관 소요·운송 조건(인코텀즈)을 계약 전에 확인한다. 전략물자·KC 같은 인증 대상이면 통관에서 막힌다.",
    deliverables: ["통관·관세 검토 메모"],
  },
  manufacture: {
    guidance: "업체 제작은 주말에도 흐른다(달력일). 설계 승인·가공·조립 같은 마디마다 진척을 확인한다.",
    deliverables: ["업체 설계 승인도", "주간 제작 보고"],
  },
  "utility-design": {
    guidance: "전원·에어·배기·네트워크·바닥 고정을 장비 레이아웃에 맞춰 설계한다. 업체 승인도가 나와야 확정할 수 있다.",
    deliverables: ["부대공사 도면"],
  },
  "utility-build": {
    guidance: "라인을 세워야 하면 휴무일·정기 보수 일정에 맞춘다. 반입 전에 끝나야 한다.",
    deliverables: ["시공 완료 확인서"],
  },
  fat: {
    guidance: "업체 공장에서 우리 한도 견본으로 판정한다. 미결 항목은 조치 계획과 기한을 받고 출하를 승인한다 — 출하 뒤에는 고치기 비싸다.",
    deliverables: ["FAT 결과서", "미결 항목 조치계획"],
  },
  spares: {
    guidance: "소모품과 고장이 잦은 부품(조명·카메라·센서)의 리드타임을 확인한다. 수입 부품은 몇 달 걸리기도 한다.",
    deliverables: ["예비품 목록(품번·수량·리드타임)"],
  },
  "mid-inspection": {
    condition: "제작 기간이 길거나, 처음 거래하는 업체이거나, 처음 적용하는 기술일 때",
    guidance: "조립 중에 한 번 가서 본다. FAT 때 발견하면 이미 늦은 것(구조·배치)을 여기서 잡는다.",
    deliverables: ["중간 점검 결과"],
  },
  install: {
    guidance: "반입 경로·하차 장비(지게차·크레인)·라인 정지 시간을 생산과 미리 맞춘다.",
    deliverables: ["반입·설치 계획", "설치 완료 확인"],
  },
  commission: {
    guidance: "장비 단독 → 라인 연동(PLC·MES 신호) 순서로 한다. 연동은 생산 휴무에 해야 하는 경우가 많다.",
    deliverables: ["시운전 체크리스트"],
  },
  "gage-rr": {
    guidance: "같은 샘플을 반복 측정해 반복성·재현성을 본다. 검출률·오검율을 요구사항서의 숫자와 견준다.",
    deliverables: ["검사 성능 검증 보고서(Gage R&R)"],
  },
  sat: {
    guidance: "현장의 실제 조건(조명·진동·라인 속도)에서 합격 기준을 다시 확인한다. SAT 합격이 잔금 지급 조건인 경우가 많다.",
    deliverables: ["SAT 결과서"],
  },
  ehs: {
    guidance: "안전 인터록·비상정지·방호 덮개·소음·광원 노출을 확인한다. 사내 승인 절차가 있으면 반입 전에 시작한다.",
    deliverables: ["환경안전 검토서"],
  },
  "ex-cert": {
    condition: "인화성 물질·분진을 다루는 구역(방폭 지역)에 설치하거나 법정 안전 인증 대상일 때",
    guidance: "인증은 업체 제작과 나란히 진행한다 — 설치 뒤에 시작하면 몇 주를 그대로 잃는다.",
    deliverables: ["인증서"],
  },
  sop: {
    guidance: "작업자용과 보전 담당용을 따로 만든다. 판정 화면 읽는 법과 오검 때의 조치를 넣는다.",
    deliverables: ["작업표준서", "교육 기록"],
  },
  handover: {
    guidance: "성능·작업표준·예비품·교육이 다 됐는지 확인하고 생산에 넘긴다.",
    deliverables: ["양산 이관 확인서"],
  },
  stabilize: {
    guidance: "이관 뒤 2~4주 동안 오검율·정지 시간을 추적한다. 기준을 넘으면 업체에 조치를 요청한다.",
    deliverables: ["안정화 모니터링 기록"],
  },
  backup: {
    guidance: "검사 레시피·프로그램·설정값을 백업하고 복구를 한 번 해 본다. PC 를 바꿀 때 처음부터 다시 맞추는 일을 막는다.",
    deliverables: ["백업·복구 절차서"],
  },
};

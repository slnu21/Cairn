/** 시스템 구축(SI) — 항목별 조건·요령·산출물. v3 간소화 2026-12-01(합친 항목의 요령은 한 문단으로 모았다). */

import type { TemplateKnowledge } from "./knowledge";

export const SI_KNOWLEDGE: TemplateKnowledge = {
  "req-def": {
    guidance:
      "현행 업무를 보고 요구사항마다 번호·출처·우선순위를 붙인다. 응답 시간·동시 사용자 같은 비기능 요구는 숫자로 적는다 — 숫자가 없으면 시험의 합격 기준이 없다.",
    deliverables: ["요구사항 정의서"],
  },
  design: {
    guidance: "화면·데이터 모델·연계 방식을 설계하고 요구사항 번호와 이어 둔다. 확정한 뒤의 변경은 일정·비용과 함께 합의한다.",
    deliverables: ["설계서(화면·데이터·인터페이스)"],
  },
  "env-dev": {
    guidance: "개발·검증 서버, 형상 관리, 빌드·배포를 먼저 갖춘다. 계정·방화벽 신청에는 리드타임이 있다.",
    deliverables: ["개발 환경 구성 문서"],
  },
  dev: {
    guidance: "요구사항 번호 단위로 진척을 본다. 화면 수만 세면 연계·배치 작업이 끝에 몰린다.",
    deliverables: ["소스·빌드 산출물"],
  },
  interface: {
    condition: "다른 시스템과 데이터를 주고받을 때",
    guidance: "연계 시스템마다 방식·주기·데이터 형식·오류 처리·담당자를 정한다. 상대 시스템의 일정이 이쪽 일정을 지배한다.",
    deliverables: ["인터페이스 정의서"],
  },
  "migration-dev": {
    condition: "기존 시스템의 데이터를 새 시스템으로 옮겨야 할 때",
    guidance: "이행 대상·매핑 규칙·검증 방법을 정하고 리허설을 최소 한 번 한다. 리허설에서 걸린 시간으로 오픈 일정을 잡는다.",
    deliverables: ["데이터 이행 계획서"],
  },
  sit: {
    guidance: "요구사항 번호마다 시나리오를 만들고 연계까지 처음부터 끝까지 돌린다. 결함은 등급을 매겨 조치 기한을 정한다.",
    deliverables: ["통합 시험 결과서"],
  },
  uat: {
    guidance: "실제 사용자가 실제 업무 시나리오로 한다. 합격 기준은 미리 합의해 둔다.",
    deliverables: ["인수 시험 결과(사용자 확인)"],
  },
  training: {
    guidance: "사용자와 관리자를 따로 교육한다. 자료는 기능 설명보다 업무 시나리오 위주로 만든다.",
    deliverables: ["사용자 매뉴얼", "교육 기록"],
  },
  cutover: {
    guidance: "오픈 체크리스트·되돌림(롤백) 기준·비상 연락망을 정해 두고 연다.",
    deliverables: ["오픈 체크리스트", "롤백 계획"],
  },
  stabilize: {
    guidance: "오픈 뒤 문의·장애를 매일 모아 본다. 끝내는 기준(장애 건수 등)을 미리 정하고, 운영 담당에게 인수인계한다.",
    deliverables: ["안정화 일지", "운영 인수인계 문서"],
  },
};

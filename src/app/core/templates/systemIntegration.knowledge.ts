/** 시스템 구축(SI) — 항목별 조건·요령·산출물. 초안 2026-11-18, 실무 검토 대기. */

import type { TemplateKnowledge } from "./knowledge";

export const SI_KNOWLEDGE: TemplateKnowledge = {
  kickoff: {
    guidance: "목적·범위·완료 기준·의사결정자를 정한다. 범위 밖 목록이 나중의 변경 요청을 줄인다.",
    deliverables: ["착수 보고서(범위·일정·조직)"],
  },
  "as-is": {
    guidance: "현행 업무 흐름과 시스템·데이터를 그린다. 지금 엑셀·수기로 하는 일이 숨은 요구사항이다.",
    deliverables: ["현행 업무 흐름도", "현행 시스템 목록"],
  },
  "req-def": {
    guidance: "요구사항마다 번호·출처·우선순위를 붙인다. 번호가 있어야 시험과 변경에서 추적된다.",
    deliverables: ["요구사항 정의서"],
  },
  nfr: {
    guidance: "응답 시간·동시 사용자·가용성·백업·보안 등급을 숫자로 적는다. 숫자가 없으면 성능 시험의 합격 기준이 없다.",
    deliverables: ["비기능 요구사항 목록"],
  },
  "risk-list": {
    guidance: "일정·인력·외부 연계·기술 위험을 적고 담당자와 대응을 붙인다. 요구사항을 확정할 때 함께 본다.",
    deliverables: ["리스크 목록"],
  },
  "req-baseline": {
    guidance: "요구사항을 고객 승인으로 확정한다. 이후 바뀌는 것은 변경 요청으로 받는다.",
    deliverables: ["요구사항 확정 승인"],
  },
  arch: {
    guidance: "시스템 구성·기술 스택·배포 구조를 정한다. 망 분리·사내 표준 같은 운영 환경 제약을 먼저 확인한다.",
    deliverables: ["아키텍처 설계서"],
  },
  "db-design": {
    guidance: "논리 모델에서 물리 모델로 간다. 현행 데이터의 이행 대상과 코드 체계를 함께 본다.",
    deliverables: ["데이터 모델(ERD)", "테이블 정의서"],
  },
  "ui-design": {
    guidance: "주요 화면부터 사용자와 함께 본다. 화면 설계를 확정한 뒤에 바꾸면 개발이 다시 돈다.",
    deliverables: ["화면 설계서"],
  },
  "if-design": {
    guidance: "연계 시스템마다 방식·주기·데이터 형식·오류 처리·담당자를 정한다. 상대 시스템의 일정이 이쪽 일정을 지배한다.",
    deliverables: ["인터페이스 정의서"],
  },
  "sec-design": {
    condition: "개인정보·민감 정보를 다루거나, 외부에 노출되거나, 사내 보안 심의 대상일 때",
    guidance: "인증·권한·암호화·접속 기록을 설계하고 보안 담당의 검토 의견을 받는다. 설계 검토 게이트의 조건이다.",
    deliverables: ["보안 설계서", "보안 검토 의견"],
  },
  "design-review": {
    guidance: "설계서 승인·인터페이스 합의·보안 의견이 다 모였는지 확인하고 개발에 들어간다.",
    deliverables: ["설계 검토 회의록"],
  },
  "env-dev": {
    guidance: "개발·검증 서버, 형상 관리, 빌드·배포를 먼저 갖춘다. 계정·방화벽 신청에는 리드타임이 있다.",
    deliverables: ["개발 환경 구성 문서"],
  },
  dev: {
    guidance: "요구사항 번호 단위로 진척을 본다. 화면 수만 세면 연계·배치 작업이 끝에 몰린다.",
    deliverables: ["소스·빌드 산출물"],
  },
  "migration-dev": {
    condition: "기존 시스템의 데이터를 새 시스템으로 옮겨야 할 때",
    guidance: "이행 대상·매핑 규칙·정합성 검증 방법을 정하고, 리허설을 최소 한 번 한다.",
    deliverables: ["데이터 이행 계획서", "이행 매핑 정의"],
  },
  "unit-test": {
    guidance: "기능 단위로 정상·예외를 확인한다. 결함에는 번호를 매겨 남긴다.",
    deliverables: ["단위 시험 결과"],
  },
  "code-review": {
    guidance: "보안·성능 취약 지점과 공통 규칙 위반을 본다. 통합 시험 전에 끝내야 결함이 덜 넘어간다.",
    deliverables: ["코드 검토 기록"],
  },
  "test-plan": {
    guidance: "범위·환경·시험 데이터·합격 기준·일정을 정한다. 시험 데이터 준비가 생각보다 오래 걸린다.",
    deliverables: ["시험 계획서"],
  },
  sit: {
    guidance: "요구사항 번호마다 시나리오를 만들고 연계 시스템까지 처음부터 끝까지 돌린다.",
    deliverables: ["통합 시험 시나리오", "통합 시험 결과서"],
  },
  "perf-test": {
    condition: "동시 사용자가 많거나 처리량·응답 시간 요구가 있을 때",
    guidance: "비기능 요구사항의 숫자로 합격을 판정한다. 운영과 비슷한 데이터량으로 한다.",
    deliverables: ["성능 시험 결과서"],
  },
  uat: {
    guidance: "실제 사용자가 실제 업무 시나리오로 한다. 합격 기준은 시험 계획 때 합의해 둔다.",
    deliverables: ["인수 시험 결과(사용자 확인)"],
  },
  "defect-fix": {
    guidance: "결함을 심각도로 나누고, 오픈을 막는 결함의 기준을 미리 정한다.",
    deliverables: ["결함 목록·조치 결과"],
  },
  "test-signoff": {
    guidance: "남은 결함이 오픈 기준 안인지 확인하고 승인받는다.",
    deliverables: ["시험 완료 승인서"],
  },
  "env-prod": {
    guidance: "운영 서버·계정·방화벽·백업·모니터링을 갖춘다. 망 연계 신청은 몇 주 걸릴 수 있다.",
    deliverables: ["운영 환경 구성 문서"],
  },
  "data-migration": {
    condition: "기존 시스템의 데이터를 새 시스템으로 옮겨야 할 때",
    guidance: "리허설에서 걸린 시간으로 오픈 일정을 잡는다. 이행 뒤 건수·금액을 대사해 검증한다.",
    deliverables: ["이행 결과·대사 보고"],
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
    guidance: "오픈 뒤 문의·장애를 매일 모아 본다. 안정화를 끝내는 기준(장애 건수 등)을 미리 정한다.",
    deliverables: ["안정화 일지"],
  },
  "ops-handover": {
    guidance: "운영 절차·장애 대응·배포 방법·계정 목록을 운영 담당에게 넘긴다.",
    deliverables: ["운영 인수인계서"],
  },
};

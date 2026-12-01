/**
 * 예시 프로젝트: "A라인 비전검사기 도입" — 설비·장비 도입 템플릿의 인스턴스.
 *
 * 테스트 픽스처이자 개발 중 점검판이 쓰는 데이터다. 손으로 검산할 수 있도록
 * 캘린더는 주5일 + 휴일 2일(추석 가정)만 두었다. 휴일 2일이 견적 접수 종료를
 * 이틀 미는 것이 이 픽스처의 볼거리 중 하나다.
 */

import type { Activity, CairnDoc, Gate, Link, Phase, TemplateItem } from "../doc";

export const EQUIPMENT_INTRO_PHASES: Phase[] = [
  { id: "P1", name: "타당성·사양", order: 1, color: "#2B5FA8" },
  { id: "P2", name: "조달·계약", order: 2, color: "#B5761E" },
  { id: "P3", name: "제작·검수", order: 3, color: "#3E9E63" },
  { id: "P4", name: "설치·시운전", order: 4, color: "#8E2547" },
  { id: "P5", name: "이관·안정화", order: 5, color: "#6B4FB0" },
];

/**
 * 설비·장비 도입 템플릿 v2 — 27개 항목.
 *
 * 픽스처는 자기 완결적으로 둔다(내장 템플릿을 바꿔도 이 테스트가 흔들리면 안 된다).
 * 내장 템플릿은 2026-12-01 v4(13항목)로 간소화됐다 — 이 픽스처는 **옛 판(v2)으로 만든 프로젝트**로 남는다.
 * 앱이 처음 보여 주는 예시는 `fixtures/example`(현재 템플릿으로 만든다).
 */
export const EQUIPMENT_INTRO_ITEMS: TemplateItem[] = [
  { id: "kickoff", phaseId: "P1", name: "프로젝트 착수·범위 정의", requirement: "required" },
  { id: "site-survey", phaseId: "P1", name: "현장 현황 조사", requirement: "required" },
  { id: "requirements", phaseId: "P1", name: "검사 요구사항 정의", requirement: "required" },
  { id: "tech-scan", phaseId: "P1", name: "기술 조사·벤치마킹", requirement: "recommended" },
  { id: "feasibility", phaseId: "P1", name: "투자 타당성 검토", requirement: "conditional" },
  { id: "spec", phaseId: "P1", name: "사양서 작성", requirement: "required" },

  { id: "vendor-longlist", phaseId: "P2", name: "업체 롱리스트·사전접촉", requirement: "required" },
  { id: "rfq", phaseId: "P2", name: "견적 요청·접수", requirement: "required" },
  { id: "vendor-select", phaseId: "P2", name: "기술 검토·업체 선정", requirement: "required" },
  { id: "contract", phaseId: "P2", name: "구매 품의·계약", requirement: "required" },
  { id: "customs", phaseId: "P2", name: "수입 통관·관세 검토", requirement: "conditional" },

  { id: "manufacture", phaseId: "P3", name: "장비 제작", requirement: "required" },
  { id: "utility-design", phaseId: "P3", name: "부대공사 설계", requirement: "required" },
  { id: "utility-build", phaseId: "P3", name: "부대공사 시공", requirement: "required" },
  { id: "fat", phaseId: "P3", name: "FAT", requirement: "required" },
  { id: "spares", phaseId: "P3", name: "예비품 확보 계획", requirement: "recommended" },
  { id: "mid-inspection", phaseId: "P3", name: "제작 중간 점검 방문", requirement: "conditional" },

  { id: "install", phaseId: "P4", name: "반입·설치", requirement: "required" },
  { id: "commission", phaseId: "P4", name: "시운전·조정", requirement: "required" },
  { id: "gage-rr", phaseId: "P4", name: "검사 성능 검증", requirement: "required" },
  { id: "sat", phaseId: "P4", name: "SAT", requirement: "required" },
  { id: "ehs", phaseId: "P4", name: "환경안전 검토", requirement: "required" },
  { id: "ex-cert", phaseId: "P4", name: "방폭·안전 인증", requirement: "conditional" },

  { id: "sop", phaseId: "P5", name: "작업표준·교육", requirement: "required" },
  { id: "handover", phaseId: "P5", name: "양산 이관", requirement: "required" },
  { id: "stabilize", phaseId: "P5", name: "안정화 모니터링", requirement: "required" },
  { id: "backup", phaseId: "P5", name: "백업·복구 절차", requirement: "recommended" },
];

const ACTIVITIES: Activity[] = [
  // ── P1 타당성·사양 ──────────────────────────────────────────────────────
  { id: "A1", phaseId: "P1", name: "착수·범위 정의", kind: "task", adoption: "adopted", status: "done", duration: 5, basis: "workdays", owner: "PM", templateItemId: "kickoff" },
  { id: "A2", phaseId: "P1", name: "현장 현황 조사", kind: "task", adoption: "adopted", status: "done", duration: 10, basis: "workdays", owner: "생산기술", templateItemId: "site-survey" },
  { id: "A3", phaseId: "P1", name: "검사 요구사항 정의", kind: "task", adoption: "adopted", status: "done", duration: 15, basis: "workdays", owner: "품질", templateItemId: "requirements" },
  { id: "A4", phaseId: "P1", name: "기술 조사·벤치마킹", kind: "task", adoption: "adopted", status: "done", duration: 8, basis: "workdays", owner: "PM", templateItemId: "tech-scan" },
  { id: "A5", phaseId: "P1", name: "사양서 작성", kind: "gate", adoption: "adopted", status: "done", duration: 10, basis: "workdays", owner: "PM", templateItemId: "spec" },
  { id: "N1", phaseId: "P1", name: "투자 타당성 검토", kind: "task", adoption: "na", naReason: "사내 설비 교체 예산으로 집행 — 별도 투자심의 대상 아님", status: "todo", duration: 10, basis: "workdays", templateItemId: "feasibility" },

  // ── P2 조달·계약 ────────────────────────────────────────────────────────
  { id: "B1", phaseId: "P2", name: "업체 롱리스트·사전접촉", kind: "task", adoption: "adopted", status: "done", duration: 10, basis: "workdays", owner: "구매", party: "5개사", templateItemId: "vendor-longlist" },
  { id: "B2", phaseId: "P2", name: "견적 요청·접수", kind: "task", adoption: "adopted", status: "doing", duration: 15, basis: "workdays", owner: "구매", party: "3개사", templateItemId: "rfq", notes: "회신 기한을 넘기면 제작 착수가 그대로 밀린다" },
  { id: "B3", phaseId: "P2", name: "기술 검토·업체 선정", kind: "task", adoption: "adopted", status: "todo", duration: 5, basis: "workdays", owner: "PM", templateItemId: "vendor-select" },
  { id: "B4", phaseId: "P2", name: "구매 품의·계약", kind: "gate", adoption: "adopted", status: "todo", duration: 5, basis: "workdays", owner: "구매", templateItemId: "contract" },
  { id: "N2", phaseId: "P2", name: "수입 통관·관세 검토", kind: "task", adoption: "na", naReason: "국내 업체 조달 — 통관 없음", status: "todo", duration: 10, basis: "workdays", templateItemId: "customs" },

  // ── P3 제작·검수 ────────────────────────────────────────────────────────
  // 제작은 외부 리드타임이라 달력일 기준이다. 근무일로 세면 2주 넘게 낙관적이 된다.
  { id: "C1", phaseId: "P3", name: "장비 제작", kind: "task", adoption: "adopted", status: "todo", duration: 42, basis: "calendardays", party: "선정 업체", templateItemId: "manufacture" },
  { id: "C2", phaseId: "P3", name: "부대공사 설계", kind: "task", adoption: "adopted", status: "todo", duration: 10, basis: "workdays", owner: "설비", templateItemId: "utility-design" },
  { id: "C3", phaseId: "P3", name: "부대공사 시공", kind: "task", adoption: "adopted", status: "todo", duration: 13, basis: "workdays", party: "시공사", templateItemId: "utility-build" },
  { id: "C4", phaseId: "P3", name: "FAT (업체 공장)", kind: "gate", adoption: "adopted", status: "todo", duration: 5, basis: "workdays", owner: "품질", templateItemId: "fat" },
  { id: "X2", phaseId: "P3", name: "예비품 확보 계획", kind: "task", adoption: "undecided", status: "todo", duration: 5, basis: "workdays", constraint: { type: "SNET", date: "2026-10-26" }, templateItemId: "spares" },
  { id: "N3", phaseId: "P3", name: "제작 중간 점검 방문", kind: "task", adoption: "na", naReason: "업체 주간 보고로 대체", status: "todo", duration: 2, basis: "workdays", templateItemId: "mid-inspection" },

  // ── P4 설치·시운전 ──────────────────────────────────────────────────────
  { id: "D1", phaseId: "P4", name: "반입·설치", kind: "task", adoption: "adopted", status: "todo", duration: 5, basis: "workdays", owner: "설비", templateItemId: "install" },
  { id: "D2", phaseId: "P4", name: "시운전·조정", kind: "task", adoption: "adopted", status: "todo", duration: 10, basis: "workdays", owner: "생산기술", templateItemId: "commission" },
  { id: "D3", phaseId: "P4", name: "검사 성능 검증", kind: "task", adoption: "adopted", status: "todo", duration: 8, basis: "workdays", owner: "품질", templateItemId: "gage-rr" },
  { id: "D4", phaseId: "P4", name: "SAT", kind: "task", adoption: "adopted", status: "todo", duration: 5, basis: "workdays", owner: "품질", templateItemId: "sat" },
  { id: "X1", phaseId: "P4", name: "환경안전 검토", kind: "task", adoption: "undecided", status: "todo", duration: 10, basis: "workdays", constraint: { type: "SNET", date: "2026-11-09" }, templateItemId: "ehs" },
  { id: "N4", phaseId: "P4", name: "방폭·안전 인증", kind: "task", adoption: "na", naReason: "대상 설비 등급 아님", status: "todo", duration: 20, basis: "workdays", templateItemId: "ex-cert" },

  // ── P5 이관·안정화 ──────────────────────────────────────────────────────
  { id: "E1", phaseId: "P5", name: "작업표준·교육", kind: "task", adoption: "adopted", status: "todo", duration: 4, basis: "workdays", owner: "생산", templateItemId: "sop" },
  { id: "E2", phaseId: "P5", name: "양산 이관", kind: "gate", adoption: "adopted", status: "todo", duration: 4, basis: "workdays", owner: "PM", templateItemId: "handover" },
  { id: "E3", phaseId: "P5", name: "안정화 모니터링", kind: "task", adoption: "adopted", status: "todo", duration: 10, basis: "workdays", owner: "생산기술", templateItemId: "stabilize" },
  { id: "X3", phaseId: "P5", name: "백업·복구 절차", kind: "task", adoption: "undecided", status: "todo", duration: 4, basis: "workdays", constraint: { type: "SNET", date: "2026-12-21" }, templateItemId: "backup" },
];

const LINKS: Link[] = [
  { id: "L01", from: "A1", to: "A2", type: "FS", lag: 0 },
  // 요구사항 정의는 현황 조사가 절반쯤 갔을 때 시작한다
  { id: "L02", from: "A2", to: "A3", type: "SS", lag: 5 },
  { id: "L03", from: "A1", to: "A4", type: "FS", lag: 10 },
  { id: "L04", from: "A3", to: "A5", type: "FS", lag: 0 },
  { id: "L05", from: "A4", to: "A5", type: "FS", lag: 0 },
  { id: "L06", from: "A5", to: "B1", type: "FS", lag: 0 },
  { id: "L07", from: "B1", to: "B2", type: "FS", lag: 0 },
  { id: "L08", from: "B2", to: "B3", type: "FS", lag: 0 },
  { id: "L09", from: "B3", to: "B4", type: "FS", lag: 0 },
  { id: "L10", from: "B4", to: "C1", type: "FS", lag: 0 },
  { id: "L11", from: "B4", to: "C2", type: "FS", lag: 0 },
  // 설계 승인에 3일 걸린 뒤 시공에 들어간다
  { id: "L12", from: "C2", to: "C3", type: "FS", lag: 3 },
  { id: "L13", from: "C1", to: "C4", type: "FS", lag: 0 },
  { id: "L14", from: "C4", to: "D1", type: "FS", lag: 0 },
  { id: "L15", from: "C3", to: "D1", type: "FS", lag: 0 },
  { id: "L16", from: "D1", to: "D2", type: "FS", lag: 0 },
  { id: "L17", from: "D2", to: "D3", type: "SS", lag: 5 },
  { id: "L18", from: "D2", to: "D4", type: "FS", lag: 0 },
  { id: "L19", from: "D4", to: "E1", type: "FS", lag: 0 },
  { id: "L20", from: "D3", to: "E1", type: "FS", lag: 0 },
  { id: "L21", from: "E1", to: "E2", type: "FS", lag: 0 },
  { id: "L22", from: "E2", to: "E3", type: "FS", lag: 0 },
];

const GATES: Gate[] = [
  {
    activityId: "A5",
    criteria: [
      { text: "사양서 승인", required: true, done: true },
      { text: "요구사항 서명", required: true, done: true },
      { text: "예산 확보 확인", required: true, done: true },
      { text: "리스크 목록 작성", required: false, done: true },
    ],
  },
  {
    activityId: "B4",
    criteria: [
      { text: "견적 3개사 이상 접수", required: true, done: false },
      { text: "기술 검토 의견서", required: true, done: false },
      { text: "예산 확보 확인", required: true, done: true },
      { text: "사양서 최종본", required: true, done: false },
    ],
  },
  {
    activityId: "C4",
    criteria: [
      { text: "FAT 시나리오 승인", required: true, done: false },
      { text: "검출률 목표 달성", required: true, done: false },
      { text: "오검율 목표 달성", required: true, done: false },
      { text: "안전 인터록 확인", required: true, done: false },
      { text: "미결 항목 조치계획", required: false, done: false },
    ],
  },
  {
    activityId: "E2",
    criteria: [
      { text: "SAT 합격", required: true, done: false },
      { text: "작업표준 배포", required: true, done: false },
      { text: "교육 이수 확인", required: true, done: false },
      { text: "예비품 확보", required: true, done: false },
      { text: "환경안전 검토 완료", required: true, done: false },
      { text: "백업 절차 수립", required: false, done: false },
    ],
  },
];

export const EQUIPMENT_INTRO_DOC: CairnDoc = {
  schemaVersion: 3,
  template: EQUIPMENT_INTRO_ITEMS,
  project: {
    name: "A라인 비전검사기 도입",
    code: "EQ-2026-014",
    owner: "PM",
    anchor: { start: "2026-07-06" },
    calendarId: "kr-5day-2026",
    templateRef: { id: "equipment-intro", version: 2 },
  },
  phases: EQUIPMENT_INTRO_PHASES,
  activities: ACTIVITIES,
  links: LINKS,
  gates: GATES,
  calendars: [
    {
      id: "kr-5day-2026",
      weekMask: "1111100",
      // 추석 연휴 가정. 견적 접수 종료를 이틀 미는 것이 이 픽스처의 볼거리다.
      holidays: ["2026-09-24", "2026-09-25"],
    },
  ],
};

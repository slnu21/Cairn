import type { ProjectTemplate } from "../template";
import { EQUIPMENT_INTRO_KNOWLEDGE } from "./equipmentIntro.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 설비·장비 도입 — 외부 리드타임이 일정을 지배하는 형태.
 *
 * 이 템플릿의 요지: **제작은 달력일로 흐른다.** 근무일로 세면 42일짜리가 2주 넘게
 * 낙관적으로 나오고, 그 착각 위에 설치·시운전 일정이 전부 얹힌다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `equipmentIntro.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "equipment-intro",
  name: "설비·장비 도입",
  version: 3,
  description:
    "타당성 검토부터 업체 발주, FAT/SAT, 양산 이관까지. 외부 리드타임이 일정을 지배하는 프로젝트용.",
  phases: [
    { id: "P1", name: "타당성·사양", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "조달·계약", order: 2, color: "#B5761E" },
    { id: "P3", name: "제작·검수", order: 3, color: "#3E9E63" },
    { id: "P4", name: "설치·시운전", order: 4, color: "#8E2547" },
    { id: "P5", name: "이관·안정화", order: 5, color: "#6B4FB0" },
  ],
  items: [
    { id: "kickoff", phaseId: "P1", name: "프로젝트 착수·범위 정의", requirement: "required", duration: 5, owner: "PM" },
    { id: "site-survey", phaseId: "P1", name: "현장 현황 조사", requirement: "required", duration: 10, owner: "생산기술" },
    { id: "requirements", phaseId: "P1", name: "검사 요구사항 정의", requirement: "required", duration: 15, owner: "품질" },
    { id: "tech-scan", phaseId: "P1", name: "기술 조사·벤치마킹", requirement: "recommended", duration: 8, owner: "PM" },
    { id: "feasibility", phaseId: "P1", name: "투자 타당성 검토", requirement: "conditional", duration: 10 },
    {
      id: "spec",
      phaseId: "P1",
      name: "사양서 작성",
      requirement: "required",
      duration: 10,
      owner: "PM",
      gate: ["사양서 승인", "요구사항 서명", "예산 확보 확인"],
    },

    { id: "vendor-longlist", phaseId: "P2", name: "업체 롱리스트·사전접촉", requirement: "required", duration: 10, owner: "구매" },
    {
      id: "rfq",
      phaseId: "P2",
      name: "견적 요청·접수",
      requirement: "required",
      duration: 15,
      owner: "구매",
      notes: "회신 기한을 넘기면 제작 착수가 그대로 밀린다",
    },
    { id: "vendor-select", phaseId: "P2", name: "기술 검토·업체 선정", requirement: "required", duration: 5, owner: "PM" },
    {
      id: "contract",
      phaseId: "P2",
      name: "구매 품의·계약",
      requirement: "required",
      duration: 5,
      owner: "구매",
      gate: ["견적 3개사 이상 접수", "기술 검토 의견서", "예산 확보 확인", "사양서 최종본"],
    },
    { id: "customs", phaseId: "P2", name: "수입 통관·관세 검토", requirement: "conditional", duration: 10 },

    {
      id: "manufacture",
      phaseId: "P3",
      name: "장비 제작",
      requirement: "required",
      duration: 42,
      basis: "calendardays",
      party: "선정 업체",
      notes: "주말에도 흐르는 구간. 최종 착수일을 넘기면 넘긴 만큼 그대로 밀린다",
    },
    { id: "utility-design", phaseId: "P3", name: "부대공사 설계", requirement: "required", duration: 10, owner: "설비" },
    { id: "utility-build", phaseId: "P3", name: "부대공사 시공", requirement: "required", duration: 13, party: "시공사" },
    {
      id: "fat",
      phaseId: "P3",
      name: "FAT",
      requirement: "required",
      duration: 5,
      owner: "품질",
      gate: ["FAT 시나리오 승인", "검출률 목표 달성", "오검율 목표 달성", "안전 인터록 확인"],
    },
    { id: "spares", phaseId: "P3", name: "예비품 확보 계획", requirement: "recommended", duration: 5 },
    { id: "mid-inspection", phaseId: "P3", name: "제작 중간 점검 방문", requirement: "conditional", duration: 2 },

    { id: "install", phaseId: "P4", name: "반입·설치", requirement: "required", duration: 5, owner: "설비" },
    { id: "commission", phaseId: "P4", name: "시운전·조정", requirement: "required", duration: 10, owner: "생산기술" },
    { id: "gage-rr", phaseId: "P4", name: "검사 성능 검증", requirement: "required", duration: 8, owner: "품질" },
    { id: "sat", phaseId: "P4", name: "SAT", requirement: "required", duration: 5, owner: "품질" },
    { id: "ehs", phaseId: "P4", name: "환경안전 검토", requirement: "required", duration: 10 },
    { id: "ex-cert", phaseId: "P4", name: "방폭·안전 인증", requirement: "conditional", duration: 20 },

    { id: "sop", phaseId: "P5", name: "작업표준·교육", requirement: "required", duration: 4, owner: "생산" },
    {
      id: "handover",
      phaseId: "P5",
      name: "양산 이관",
      requirement: "required",
      duration: 4,
      owner: "PM",
      gate: ["SAT 합격", "작업표준 배포", "교육 이수 확인", "예비품 확보", "환경안전 검토 완료"],
    },
    { id: "stabilize", phaseId: "P5", name: "안정화 모니터링", requirement: "required", duration: 10, owner: "생산기술" },
    { id: "backup", phaseId: "P5", name: "백업·복구 절차", requirement: "recommended", duration: 4 },
  ],
  links: [
    { from: "kickoff", to: "site-survey" },
    { from: "site-survey", to: "requirements", type: "SS", lag: 5 },
    { from: "kickoff", to: "tech-scan", lag: 10 },
    { from: "requirements", to: "spec" },
    { from: "tech-scan", to: "spec" },
    { from: "requirements", to: "feasibility" },
    { from: "feasibility", to: "contract" },
    { from: "spec", to: "vendor-longlist" },
    { from: "vendor-longlist", to: "rfq" },
    { from: "rfq", to: "vendor-select" },
    { from: "vendor-select", to: "contract" },
    { from: "contract", to: "customs" },
    { from: "customs", to: "install" },
    { from: "contract", to: "manufacture" },
    { from: "contract", to: "utility-design" },
    { from: "contract", to: "spares" },
    { from: "contract", to: "ehs" },
    { from: "contract", to: "ex-cert" },
    { from: "manufacture", to: "mid-inspection", type: "SS", lag: 10 },
    { from: "mid-inspection", to: "fat" },
    { from: "utility-design", to: "utility-build", lag: 3 },
    { from: "manufacture", to: "fat" },
    { from: "fat", to: "install" },
    { from: "utility-build", to: "install" },
    { from: "ehs", to: "install" },
    { from: "ex-cert", to: "install" },
    { from: "install", to: "commission" },
    { from: "commission", to: "gage-rr", type: "SS", lag: 5 },
    { from: "commission", to: "sat" },
    { from: "commission", to: "backup" },
    { from: "sat", to: "sop" },
    { from: "gage-rr", to: "sop" },
    { from: "sop", to: "handover" },
    { from: "spares", to: "handover" },
    { from: "backup", to: "handover" },
    { from: "handover", to: "stabilize" },
  ],
};

export const EQUIPMENT_INTRO_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, EQUIPMENT_INTRO_KNOWLEDGE);

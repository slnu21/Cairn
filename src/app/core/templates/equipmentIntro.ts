import type { ProjectTemplate } from "../template";
import { EQUIPMENT_INTRO_KNOWLEDGE } from "./equipmentIntro.knowledge";
import { withKnowledge } from "./knowledge";

/**
 * 설비·장비 도입 — 외부 리드타임이 일정을 지배하는 형태.
 *
 * 이 템플릿의 요지: **제작은 달력일로 흐른다.** 근무일로 세면 42일짜리가 2주 넘게
 * 낙관적으로 나오고, 그 착각 위에 설치·시운전 일정이 전부 얹힌다.
 *
 * v4(2026-12-01) — 27 → 13 항목으로 줄였다. 사용자 피드백: "너무 많으니까 오히려 확인하고 이해하기
 * 어렵다 — 필요한 걸 직접 추가하도록". 일반적인 설비 구매 절차(요구사항 → 사양 → 견적·선정 →
 * 계약 → 제작·FAT → 설치·SAT → 이관)의 뼈대만 남기고, 잘게 나뉜 일은 한 항목으로 묶었다.
 */
/** 뼈대(항목·소요·연결). 조건·요령·산출물은 `equipmentIntro.knowledge.ts` 가 붙인다. */
const SKELETON: ProjectTemplate = {
  id: "equipment-intro",
  name: "설비·장비 도입",
  version: 4,
  description: "요구사항·사양서부터 견적·계약, 제작과 FAT, 설치·SAT, 양산 이관까지. 외부 리드타임이 일정을 지배하는 프로젝트용.",
  phases: [
    { id: "P1", name: "기획·사양", order: 1, color: "#2B5FA8" },
    { id: "P2", name: "구매·계약", order: 2, color: "#B5761E" },
    { id: "P3", name: "제작·검수", order: 3, color: "#3E9E63" },
    { id: "P4", name: "설치·이관", order: 4, color: "#8E2547" },
  ],
  items: [
    { id: "requirements", phaseId: "P1", name: "요구사항 정의", requirement: "required", duration: 10, owner: "생산기술" },
    { id: "spec", phaseId: "P1", name: "사양서 작성", requirement: "required", duration: 10, owner: "PM", gate: ["사양서 승인", "예산 확보 확인"] },

    { id: "rfq", phaseId: "P2", name: "견적 요청·접수", requirement: "required", duration: 15, owner: "구매", notes: "회신 기한을 넘기면 제작 착수가 그대로 밀린다" },
    { id: "vendor-select", phaseId: "P2", name: "기술 검토·업체 선정", requirement: "required", duration: 5, owner: "PM" },
    {
      id: "contract",
      phaseId: "P2",
      name: "구매 품의·계약",
      requirement: "required",
      duration: 5,
      owner: "구매",
      gate: ["견적 비교표", "기술 검토 의견서", "사양서 최종본"],
    },

    {
      id: "manufacture",
      phaseId: "P3",
      name: "장비 제작",
      requirement: "required",
      duration: 42,
      basis: "calendardays",
      party: "선정 업체",
      notes: "주말에도 흐르는 구간. 착수 기한을 넘기면 넘긴 만큼 그대로 밀린다",
    },
    { id: "utility-build", phaseId: "P3", name: "부대공사(전기·배관·기초)", requirement: "required", duration: 15, owner: "설비" },
    { id: "fat", phaseId: "P3", name: "FAT(출하 전 검사)", requirement: "required", duration: 5, owner: "품질", gate: ["검수 기준 충족", "안전 인터록 확인"] },
    { id: "customs", phaseId: "P3", name: "수입 통관", requirement: "conditional", duration: 10, basis: "calendardays" },

    { id: "ehs", phaseId: "P4", name: "환경안전 검토", requirement: "required", duration: 10 },
    { id: "install", phaseId: "P4", name: "반입·설치", requirement: "required", duration: 5, owner: "설비" },
    { id: "commission", phaseId: "P4", name: "시운전·SAT(현장 검수)", requirement: "required", duration: 10, owner: "생산기술" },
    {
      id: "handover",
      phaseId: "P4",
      name: "교육·양산 이관",
      requirement: "required",
      duration: 5,
      owner: "PM",
      gate: ["SAT 합격", "작업표준·교육 완료", "환경안전 검토 완료"],
    },
  ],
  links: [
    { from: "requirements", to: "spec" },
    { from: "spec", to: "rfq" },
    { from: "rfq", to: "vendor-select" },
    { from: "vendor-select", to: "contract" },
    { from: "contract", to: "manufacture" },
    { from: "contract", to: "utility-build" },
    { from: "contract", to: "ehs" },
    { from: "manufacture", to: "fat" },
    { from: "fat", to: "customs" },
    { from: "fat", to: "install" },
    { from: "customs", to: "install" },
    { from: "utility-build", to: "install" },
    { from: "ehs", to: "install" },
    { from: "install", to: "commission" },
    { from: "commission", to: "handover" },
  ],
};

export const EQUIPMENT_INTRO_TEMPLATE: ProjectTemplate = withKnowledge(SKELETON, EQUIPMENT_INTRO_KNOWLEDGE);

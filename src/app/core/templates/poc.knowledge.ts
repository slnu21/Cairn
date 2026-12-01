/** 기술 검증(PoC) — 항목별 조건·요령·산출물. v3 간소화 2026-12-01(합친 항목의 요령은 한 문단으로 모았다). */

import type { TemplateKnowledge } from "./knowledge";

export const POC_KNOWLEDGE: TemplateKnowledge = {
  problem: {
    guidance: "누가 어떤 문제로 얼마나 손해를 보는지 숫자로 적고, \"이 방법으로 무엇이 얼마만큼 좋아진다\"를 한 문장 가설로 쓴다.",
    deliverables: ["문제 정의·가설"],
  },
  "success-criteria": {
    guidance:
      "시작 전에 합격선을 숫자로 정한다 — 끝나고 정하면 결과에 맞춰 기준을 고르게 된다. 하지 않을 것과 예산·기간 상한도 적는다. 상한이 없으면 PoC 가 끝나지 않는다.",
    deliverables: ["성공 기준", "범위·상한"],
  },
  data: {
    guidance:
      "실제 현장 데이터를 확보하고 빨리 만들고 버릴 수 있는 실험 환경을 꾸린다. 사내 데이터를 외부로 내보내야 하면 반출 승인을 먼저 받는다 — 승인이 늦으면 구현이 멈춘다.",
    deliverables: ["데이터·샘플 목록", "실험 환경"],
  },
  baseline: {
    guidance: "현행 방식의 성능을 성공 기준과 같은 방법으로 먼저 잰다. 견줄 대상이 없으면 개선을 말할 수 없다.",
    deliverables: ["기준선 측정 결과"],
  },
  "vendor-poc": {
    condition: "외부 솔루션이나 업체 기술을 시험할 때",
    guidance: "업체 데이터가 아니라 우리 데이터로 시험하게 한다. 무상 범위·기간·비밀유지를 먼저 확인한다.",
    deliverables: ["업체 PoC 범위 합의"],
  },
  build: {
    guidance: "성공 기준을 재는 데 필요한 만큼만 만든다.",
    deliverables: ["프로토타입"],
  },
  experiment: {
    guidance: "조건과 결과를 기록하며 성공 기준과 같은 단위로 잰다. 조건을 바꿔 다시 할 때도 하나씩 남기고, 상한에 닿으면 멈춘다.",
    deliverables: ["실험·측정 기록"],
  },
  analysis: {
    guidance: "기준선과 견주어 성공 기준을 채웠는지 그대로 적고, 실제 적용 시 비용·기간과 안 된 조건을 함께 쓴다. 결론은 첫 장에.",
    deliverables: ["PoC 보고서"],
  },
  decision: {
    guidance: "확산·추가 검증·중단 중 하나로 정하고, 다음 단계의 담당과 일정을 적는다.",
    deliverables: ["판단 기록"],
  },
};

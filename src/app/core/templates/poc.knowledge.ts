/** 기술 검증(PoC) — 항목별 조건·요령·산출물. 초안 2026-11-18, 실무 검토 대기. */

import type { TemplateKnowledge } from "./knowledge";

export const POC_KNOWLEDGE: TemplateKnowledge = {
  problem: {
    guidance: "누가 어떤 문제로 얼마나 손해를 보는지 숫자로 적는다. 문제가 흐리면 성공 기준도 흐리다.",
    deliverables: ["문제 정의서"],
  },
  hypothesis: {
    guidance: "\"이 방법으로 무엇이 얼마만큼 좋아진다\"를 한 문장으로 쓴다.",
    deliverables: ["가설"],
  },
  "success-criteria": {
    guidance: "시작 전에 합격선을 숫자로 정한다. 끝나고 정하면 결과에 맞춰 기준을 고르게 된다.",
    deliverables: ["성공 기준"],
  },
  scope: {
    guidance: "하지 않을 것을 적는다 — PoC 가 개발 프로젝트로 번지는 것을 막는다.",
    deliverables: ["범위·제외 범위"],
  },
  budget: {
    guidance: "예산·기간 상한을 넘으면 멈추고 판단한다고 미리 정해 둔다.",
    deliverables: ["예산·기간 상한"],
  },
  data: {
    guidance: "실제 현장 데이터를 확보한다. 샘플이 현장을 대표하지 못하면 결과를 믿을 수 없다.",
    deliverables: ["데이터·샘플 목록"],
  },
  env: {
    guidance: "빨리 만들고 버릴 수 있는 실험 환경으로 충분하다.",
    deliverables: ["실험 환경 구성"],
  },
  "vendor-poc": {
    condition: "외부 솔루션이나 업체 기술을 시험할 때",
    guidance: "업체 데이터가 아니라 우리 데이터로 시험하게 한다. 무상 범위와 기간을 먼저 확인한다.",
    deliverables: ["업체 PoC 범위 합의"],
  },
  baseline: {
    guidance: "현행 방식의 성능을 같은 기준으로 먼저 잰다. 견줄 대상이 없으면 개선을 말할 수 없다.",
    deliverables: ["기준선 측정 결과"],
  },
  "security-review": {
    condition: "사내 데이터를 외부(업체·클라우드)로 내보낼 때",
    guidance: "반출 승인·비식별화·비밀유지 계약을 확인한다. 승인이 늦으면 구현이 그대로 멈춘다.",
    deliverables: ["반출 승인", "비밀유지 계약"],
  },
  build: {
    guidance: "성공 기준을 재는 데 필요한 만큼만 만든다.",
    deliverables: ["프로토타입"],
  },
  experiment: {
    guidance: "조건을 기록한다 — 나중에 같은 결과를 다시 낼 수 있어야 한다.",
    deliverables: ["실험 기록"],
  },
  measure: {
    guidance: "성공 기준과 같은 방법·같은 단위로 잰다.",
    deliverables: ["측정 결과"],
  },
  iterate: {
    guidance: "바꾼 조건과 결과를 하나씩 남긴다. 상한(예산·기간)에 닿으면 멈춘다.",
    deliverables: ["재실험 기록"],
  },
  analysis: {
    guidance: "기준선과 견주고, 성공 기준을 채웠는지 그대로 적는다.",
    deliverables: ["결과 분석"],
  },
  "cost-estimate": {
    guidance: "PoC 비용이 아니라 실제로 적용·운영할 때의 비용과 기간을 추정한다.",
    deliverables: ["적용 비용·기간 추정"],
  },
  limits: {
    guidance: "안 된 것·조건부로 된 것을 숨기지 않는다. 확산 판단의 근거다.",
    deliverables: ["한계·리스크 목록"],
  },
  report: {
    guidance: "결론을 첫 장에 쓴다 — 성공 기준 대비 결과·비용·한계·권고.",
    deliverables: ["PoC 보고서"],
  },
  decision: {
    guidance: "확산·추가 검증·중단 중 하나로 결정하고 기록한다.",
    deliverables: ["확산 여부 결정 기록"],
  },
};

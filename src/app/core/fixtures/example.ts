/**
 * 앱이 처음 열 때 보여 주는 예시: "A라인 비전검사기 도입" — **지금의** 설비·장비 도입 템플릿으로 만든다.
 *
 * 예전 예시는 손으로 검산하는 테스트 픽스처(`fixtures/equipmentIntro`, 템플릿 v2·27항목)를 그대로 썼다.
 * 템플릿을 간소화하자(2026-12-01, v4·13항목) 예시가 옛 표준을 가리켜 점검 화면에 "표준이 바뀌었다"가
 * 뜨게 됐다. 그래서 예시는 `instantiateProject` 로 현재 템플릿에서 만들고 이야기(상태·결정·담당)만
 * 덧입힌다 — 템플릿을 다시 고쳐도 예시가 어긋나지 않는다. 픽스처는 테스트 데이터로 그대로 둔다.
 *
 * 이야기: 요구사항·사양서는 끝났고 견적을 받는 중(9/7~). 추석 연휴 이틀(9/24·25)이 견적 마감을
 * 이틀 민다. 통관은 국내 업체라 해당없음, 환경안전 검토는 아직 미정.
 */

import type { CairnDoc } from "../doc";
import { instantiateProject } from "../template";
import { EQUIPMENT_INTRO_TEMPLATE } from "../templates";

type Override = Partial<CairnDoc["activities"][number]>;

const STORY: Record<string, Override> = {
  requirements: { status: "done", owner: "생산기술" },
  spec: { status: "done", owner: "PM" },
  rfq: { status: "doing", party: "3개사" },
  customs: { adoption: "na", naReason: "국내 업체 조달 — 통관 없음" },
  ehs: { adoption: "undecided" },
};

/** 끝난 게이트 조건. 나머지는 아직이다. */
const MET = new Set(["spec:사양서 승인", "spec:예산 확보 확인", "contract:사양서 최종본"]);

function build(): CairnDoc {
  const doc = instantiateProject(EQUIPMENT_INTRO_TEMPLATE, {
    name: "A라인 비전검사기 도입",
    code: "EQ-2026-014",
    owner: "PM",
    start: "2026-08-17",
    // 추석 연휴 가정. 견적 접수 종료를 이틀 미는 것이 이 예시의 볼거리다.
    calendar: { id: "kr-5day-2026", weekMask: "1111100", holidays: ["2026-09-24", "2026-09-25"] },
  });
  return {
    ...doc,
    activities: doc.activities.map((a) => {
      const o = STORY[a.id];
      const next = o ? { ...a, ...o } : a;
      // 끝난 활동의 산출물은 다 나왔다
      return next.status === "done" && next.deliverables ? { ...next, deliverables: next.deliverables.map((d) => ({ ...d, done: true })) } : next;
    }),
    // 사양서는 요구사항 정의가 절반쯤 갔을 때 쓰기 시작한다 — 시작해야 시작(SS) +5 의 예
    links: doc.links.map((l) => (l.from === "requirements" && l.to === "spec" ? { ...l, type: "SS", lag: 5 } : l)),
    gates: doc.gates.map((g) => ({
      ...g,
      criteria: g.criteria.map((c) => (MET.has(`${g.activityId}:${c.text}`) ? { ...c, done: true } : c)),
    })),
  };
}

export const EXAMPLE_DOC: CairnDoc = build();

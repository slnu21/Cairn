/**
 * 앱이 처음 열 때 보여 주는 예시 프로젝트.
 *
 * 픽스처(`fixtures/equipmentIntro`)는 날짜가 고정돼 있어 시간이 지날수록 "착수 기한을
 * 넘겼다 · 지연 50일" 이 줄줄이 붙는다. 처음 온 사람에게는 망한 프로젝트로 보인다.
 * 그래서 이야기 속 "오늘"(견적 접수가 진행 중인 주)이 실제 오늘에 오도록 모든 날짜를
 * 같은 만큼 민다. 7일 단위로만 밀어 요일이 그대로다 — 근무일 계산이 픽스처와 같다.
 *
 * 픽스처 자체는 테스트가 손으로 검산하는 데이터라 건드리지 않는다.
 */

import { addDays, diffDays, type PlainDate } from "./date";
import type { CairnDoc } from "./doc";
import { EQUIPMENT_INTRO_DOC } from "./fixtures/equipmentIntro";
import { schedule } from "./schedule";

/** 픽스처 이야기 속 오늘. 견적 요청·접수(진행 중, 9/7~)의 둘째 주. */
export const EXAMPLE_STORY_TODAY: PlainDate = "2026-09-14";

const ISO_DATE = /"(\d{4}-\d{2}-\d{2})"/g;

/** 문서 안의 날짜 값을 모두 `days` 만큼 민다(문자열 전체가 날짜인 값만). */
export function shiftDocDates(doc: CairnDoc, days: number): CairnDoc {
  if (days === 0) return doc;
  const text = JSON.stringify(doc).replace(ISO_DATE, (_, d: string) => `"${addDays(d, days)}"`);
  return JSON.parse(text) as CairnDoc;
}

/**
 * 이야기 속 오늘이 `today` 가 있는 주에 오도록 민 예시.
 *
 * 픽스처의 "진행" 활동에는 착수 실적이 없다 — 실적이 없으면 계획으로 계산하므로(ADR 0001) 오늘이
 * 착수 기한을 지나면 "착수 기한을 넘겼다"가 뜬다. 예시에서는 진행 중인 것이 사실이니 계획 착수일을
 * 착수 실적으로 적어 둔다. 사용자 편집이 아니라 예시 데이터를 만드는 일이라 `edit` 을 거치지 않는다.
 */
export function exampleDoc(today: PlainDate): CairnDoc {
  const weeks = Math.floor(diffDays(EXAMPLE_STORY_TODAY, today) / 7);
  const doc = shiftDocDates(EQUIPMENT_INTRO_DOC, weeks * 7);
  const planned = schedule(doc).byId;
  return {
    ...doc,
    activities: doc.activities.map((a) =>
      a.status === "doing" && !a.actualStart && planned[a.id] ? { ...a, actualStart: planned[a.id].es } : a,
    ),
  };
}

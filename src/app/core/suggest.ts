/**
 * 입력칸 자동완성 후보. **문서에 이미 적힌 값만** 낸다 — 같은 템플릿으로 여러 프로젝트를 돌리면
 * 담당자·업체 이름은 매번 같은 손이 다시 적는 값이다.
 *
 * 순수 함수. 화면은 `<datalist>` 에 그대로 넣는다.
 */

import type { CairnDoc } from "./doc";

/** 비어 있지 않은 값을 **많이 쓰인 순 → 이름순**으로. 같은 이름은 한 번만. */
function ranked(values: Array<string | undefined>): string[] {
  const count = new Map<string, number>();
  for (const raw of values) {
    const v = raw?.trim();
    if (!v) continue;
    count.set(v, (count.get(v) ?? 0) + 1);
  }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"))
    .map(([v]) => v);
}

export function knownOwners(doc: CairnDoc): string[] {
  return ranked([doc.project.owner, ...doc.activities.map((a) => a.owner)]);
}

export function knownParties(doc: CairnDoc): string[] {
  return ranked(doc.activities.map((a) => a.party));
}

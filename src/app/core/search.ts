/**
 * 활동 찾기 — 연결 고르기·명령 팔레트가 같은 규칙으로 찾는다.
 *
 * 한국어 이름을 다루므로 **초성**(`ㄱㅈ` → 견적…)으로도 찾는다. 순수 함수만 둔다.
 */

import { diffDays, type PlainDate } from "./date";
import type { CairnDoc } from "./doc";
import type { ScheduleResult } from "./schedule";

const CHOSEONG = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const HANGUL_FIRST = 0xac00;
const HANGUL_COUNT = 11172;
/** 한 초성이 묶는 음절 수(중성 21 × 종성 28). */
const PER_CHOSEONG = 588;

/** 글자마다 초성으로 바꾼다. 한글 음절이 아닌 글자는 그대로 — 길이가 원래 이름과 같다. */
export function choseong(text: string): string {
  return [...text]
    .map((ch) => {
      const k = ch.charCodeAt(0) - HANGUL_FIRST;
      return k >= 0 && k < HANGUL_COUNT ? CHOSEONG[Math.floor(k / PER_CHOSEONG)] : ch;
    })
    .join("");
}

/** 자음만 쳤으면 초성 검색이다. */
export function isChoseongQuery(query: string): boolean {
  return /^[ㄱ-ㅎ]+$/.test(query);
}

export interface Match {
  /** 원래 이름에서 맞은 자리(글자 단위). 강조할 때 쓴다. */
  start: number;
  length: number;
}

/** 이름이 검색어를 담고 있으면 맞은 자리를, 아니면 `null`. 빈 검색어는 맨 앞 0글자로 맞는다. */
export function matchName(name: string, query: string): Match | null {
  const q = query.trim();
  if (!q) return { start: 0, length: 0 };
  const chars = [...name];
  const haystack = isChoseongQuery(q) ? [...choseong(name)] : chars.map((c) => c.toLowerCase());
  const needle = [...q.toLowerCase()];
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((c, j) => haystack[i + j] === c)) return { start: i, length: needle.length };
  }
  return null;
}

export interface LinkCandidate {
  id: string;
  name: string;
  phaseId: string;
  /** 일정에 없는 활동(해당없음)은 날짜가 없다. */
  es: PlainDate | null;
  match: Match;
}

/**
 * `activityId` 에 이을 수 있는 활동. 자기 자신과 **이미 어느 쪽으로든 이어진** 활동은 뺀다.
 *
 * 순서: 검색어가 있으면 이름 앞에서 맞은 것이 먼저. 그다음은 **날짜가 가까운 것** — 이을 상대는 대개
 * 바로 앞뒤에 있다. 날짜가 없는 활동은 맨 뒤.
 */
export function linkCandidates(
  doc: CairnDoc,
  result: ScheduleResult,
  activityId: string,
  query: string,
  limit = 8,
): LinkCandidate[] {
  const linked = new Set<string>([activityId]);
  for (const l of doc.links) {
    if (l.from === activityId) linked.add(l.to);
    if (l.to === activityId) linked.add(l.from);
  }
  const anchor = result.byId[activityId]?.es ?? null;
  const distance = (es: PlainDate | null) =>
    es === null || anchor === null ? Number.POSITIVE_INFINITY : Math.abs(diffDays(anchor, es));

  const found: LinkCandidate[] = [];
  for (const a of doc.activities) {
    if (linked.has(a.id)) continue;
    const match = matchName(a.name, query);
    if (!match) continue;
    found.push({ id: a.id, name: a.name, phaseId: a.phaseId, es: result.byId[a.id]?.es ?? null, match });
  }
  const q = query.trim();
  found.sort((x, y) => {
    if (q) {
      const px = x.match.start === 0 ? 0 : 1;
      const py = y.match.start === 0 ? 0 : 1;
      if (px !== py) return px - py;
    }
    const dx = distance(x.es);
    const dy = distance(y.es);
    if (dx !== dy) return dx - dy;
    return x.name.localeCompare(y.name, "ko");
  });
  return found.slice(0, limit);
}

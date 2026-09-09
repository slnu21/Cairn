/**
 * 되돌리기 이력. **문서 스냅샷을 그대로 쌓는다.**
 *
 * 편집 명령을 쌓고 거꾸로 되돌리는 방식(command pattern)이 메모리는 아끼지만, 되돌리는
 * 코드가 편집 코드와 짝을 이뤄야 해서 새 편집이 생길 때마다 짝을 빠뜨릴 자리가 생긴다.
 * 이 앱의 문서는 활동 수십 개짜리 JSON 이라 통째로 들고 있어도 싸다 — **틀릴 수 없는 쪽**을 고른다.
 *
 * 순수 자료구조다. React 도 시간도 모른다 — 지금 시각은 밖에서 넣어 준다.
 */

/** 문서 스냅샷을 몇 개까지 들고 있을지. 넘치면 오래된 것부터 버린다. */
export const HISTORY_LIMIT = 60;
/**
 * 같은 칸을 이어서 고칠 때 한 걸음으로 합치는 시간(ms).
 *
 * 이게 없으면 이름을 한 글자 칠 때마다 이력이 하나씩 쌓여, 되돌리기가 글자 단위로
 * 움직이고 메모 한 줄에 이력이 통째로 밀려난다.
 *
 * **타자 속도가 아니라 다시 그리는 속도에 맞춘다.** 글자 하나에 일정 재계산과
 * 흐름 지도 다시 그리기가 따라붙어서, 브라우저에서 재 보니 연속 입력 간격이
 * 1초 가까이 나왔다. 700ms 로 잡았더니 실제로는 한 번도 합쳐지지 않았다.
 */
export const MERGE_WINDOW_MS = 2000;

export interface History<T> {
  /** 오래된 것이 앞. */
  readonly past: readonly T[];
  readonly present: T;
  /** 되돌린 뒤 다시 갈 수 있는 곳. 새로 편집하면 버린다. */
  readonly future: readonly T[];
  /** `present` 를 만든 편집의 표식. 합치기 판단에만 쓴다. */
  readonly mark?: { key: string; at: number };
}

export function initHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

export interface PushOptions {
  /**
   * 합치기 키. 같은 칸을 이어서 고치는 동안 같은 값을 준다(예: `"name:A3"`).
   * 주지 않으면 언제나 새 걸음이 된다 — 버튼 한 번, 끌기 한 번은 합치면 안 된다.
   */
  key?: string;
  /** 지금 시각(ms). 합치기 창을 재는 데만 쓴다. */
  at?: number;
  limit?: number;
  window?: number;
}

/**
 * 새 상태를 이력에 넣는다.
 *
 * 같은 값이면 아무 일도 하지 않는다 — 화면이 같은 문서를 다시 넘기는 일이 흔한데
 * 그때마다 걸음이 쌓이면 되돌리기가 헛돈다.
 */
export function pushHistory<T>(h: History<T>, next: T, options: PushOptions = {}): History<T> {
  if (Object.is(next, h.present)) return h;

  const { key, at = 0, limit = HISTORY_LIMIT, window = MERGE_WINDOW_MS } = options;
  const merge =
    key !== undefined && h.mark?.key === key && at - h.mark.at <= window && h.past.length > 0;

  if (merge) {
    // 걸음을 늘리지 않고 현재만 갈아 끼운다. 되돌리면 이어 고치기 시작 전으로 간다.
    return { past: h.past, present: next, future: [], mark: { key, at } };
  }

  const past = [...h.past, h.present];
  return {
    past: past.length > limit ? past.slice(past.length - limit) : past,
    present: next,
    future: [],
    mark: key !== undefined ? { key, at } : undefined,
  };
}

export function canUndo<T>(h: History<T>): boolean {
  return h.past.length > 0;
}

export function canRedo<T>(h: History<T>): boolean {
  return h.future.length > 0;
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  const present = h.past[h.past.length - 1];
  return {
    past: h.past.slice(0, h.past.length - 1),
    present,
    future: [h.present, ...h.future],
    // 되돌린 뒤에는 합치지 않는다. 안 그러면 되돌리기 직후의 타이핑이
    // 되돌려 놓은 상태를 조용히 덮어쓴다.
    mark: undefined,
  };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  return {
    past: [...h.past, h.present],
    present: h.future[0],
    future: h.future.slice(1),
    mark: undefined,
  };
}

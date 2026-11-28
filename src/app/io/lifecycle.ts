/**
 * 창의 시작과 끝 — 실행 인자로 받은 파일, 닫을 때 잃을 것이 있는지.
 *
 * 순수 함수만 둔다. 데스크톱(창 닫기 요청)과 브라우저(`beforeunload`)가 **같은 판정**을 읽어야
 * "브라우저는 묻는데 데스크톱은 조용히 버린다"(v0.17 까지 그랬다) 같은 갈라짐이 다시 생기지 않는다.
 */

import { CAIRN_EXTENSION, TEMPLATE_EXTENSION } from "./serialize";

/**
 * 닫으면 무엇을 잃는가.
 * - `none` — 잃을 것이 없다. 그냥 닫는다.
 * - `flush` — 경로가 있는 문서인데 자동 저장 대기 중(2초)이다. 저장하고 닫으면 된다 — 물을 일이 아니다.
 * - `ask` — 저장할 곳이 없거나(새 문서·예시를 고친 것), 바깥 변경과 겹쳐 저장을 멈춘 상태다. 사람이 정한다.
 */
export type LeaveRisk = "none" | "flush" | "ask";

export interface LeaveState {
  dirty: boolean;
  path: string | null;
  /** 바깥에서 바뀐 파일과 겹쳐 자동 저장을 멈춘 상태(`core/external`). */
  conflict: boolean;
}

export function leaveRisk({ dirty, path, conflict }: LeaveState): LeaveRisk {
  if (!dirty) return "none";
  if (path && !conflict) return "flush";
  return "ask";
}

export interface LaunchFile {
  path: string;
  /** `.cairn` 은 열고, `.cairnt` 는 템플릿 보관함에 넣는다. */
  kind: "project" | "template";
}

/**
 * 실행 인자(실행 파일 자신은 뺀 것)에서 열 파일 하나를 고른다. 탐색기에서 더블클릭하거나 MSIX 파일 연결로
 * 열면 경로가 첫 인자로 온다. 플래그(`-…`, `/…` 는 경로일 수 있어 보지 않는다)와 모르는 확장자는 건너뛴다 —
 * 엉뚱한 파일을 열어 "읽을 수 없다"를 띄우느니 예시를 보이는 편이 낫다.
 */
export function pickLaunchFile(args: readonly string[]): LaunchFile | null {
  for (const raw of args) {
    const path = raw.trim().replace(/^"(.*)"$/, "$1");
    if (!path || path.startsWith("-")) continue;
    const lower = path.toLowerCase();
    if (lower.endsWith(`.${CAIRN_EXTENSION}`)) return { path, kind: "project" };
    if (lower.endsWith(`.${TEMPLATE_EXTENSION}`)) return { path, kind: "template" };
  }
  return null;
}

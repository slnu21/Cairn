/**
 * 바깥에서 바뀐 파일 — 앱이 열어 둔 파일을 다른 프로그램(편집기·에이전트·CLI)이 고쳤을 때.
 *
 * 단일 파일 포맷의 유일한 약점은 덮어쓰기 사고다. 앱은 파일을 감시하지 않으므로(감시자는 OS 마다
 * 다르고 브라우저에는 없다) **창이 다시 포커스될 때와 저장 직전에** 디스크를 한 번 읽어 마지막으로
 * 알던 내용과 견준다. 판정은 여기서, 읽기는 어댑터가, 묻기는 화면이 한다.
 *
 * 바뀐 것이 읽히지 않아도(반쯤 쓴 파일) 조용히 덮어쓰지 않는다 — 에이전트가 쓰던 파일을 자동 저장이
 * 지워 버리면 무엇이 사라졌는지 아무도 모른다.
 */

import type { CairnDoc } from "./doc";

export type ExternalChange =
  | { kind: "none" }
  /** 바깥 내용이 읽히고 내 편집이 없다 — 그냥 바꿔 끼우면 된다. */
  | { kind: "reload"; doc: CairnDoc }
  /** 바깥 내용이 읽히는데 내 편집도 있다 — 어느 쪽을 버릴지 사람이 정한다. */
  | { kind: "conflict"; doc: CairnDoc }
  /** 바깥 내용이 읽히지 않는다. 덮어쓰면 남의 작업이 사라지므로 역시 묻는다. */
  | { kind: "broken"; error: string };

export interface InspectExternalOptions {
  /** 문자열을 문서로. `io.parseDoc` 을 넘긴다 — core 는 io 를 모른다. */
  parse: (text: string) => CairnDoc;
}

/** 키 순서에 상관없는 문자열. 에이전트가 키를 다른 순서로 써 놓아도 같은 문서는 같다. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * 디스크의 내용(`disk`)이 마지막으로 읽거나 쓴 내용(`known`)과 다른지, 다르면 어떻게 해야 하는지.
 *
 * 들여쓰기·키 순서만 다른 같은 문서는 바뀐 것이 아니다 — 에이전트가 파일을 읽어 그대로 다시 써 놓은
 * 경우에 "충돌"이라고 묻는 것은 늑대가 나타났다는 소리다.
 */
export function inspectExternal(
  known: string,
  disk: string,
  dirty: boolean,
  options: InspectExternalOptions,
): ExternalChange {
  if (disk === known) return { kind: "none" };

  let doc: CairnDoc;
  try {
    doc = options.parse(disk);
  } catch (e) {
    return { kind: "broken", error: (e as Error).message ?? String(e) };
  }

  try {
    if (stable(doc) === stable(options.parse(known))) return { kind: "none" };
  } catch {
    // 알던 내용이 안 읽힌다면 견줄 수 없다 — 바뀐 것으로 본다
  }

  return dirty ? { kind: "conflict", doc } : { kind: "reload", doc };
}

/**
 * 앱은 실행 환경을 모른다. 파일 접근은 전부 이 인터페이스를 지난다.
 *
 * 어디선가 `@tauri-apps/api` 를 직접 부르는 순간 브라우저 모드가 죽고,
 * 브라우저 모드가 죽으면 e2e·데모·목업이 같이 죽는다.
 */

import type { RecentEntry } from "./recent";

export interface OpenedFile {
  /** 데스크톱은 실제 경로, 브라우저는 핸들 키. 저장할 때 그대로 돌려주면 된다. */
  path: string;
  name: string;
  text: string;
}

export interface SaveTarget {
  /** 이미 아는 경로. `null` 이면 "다른 이름으로 저장"이 된다. */
  path: string | null;
  suggestedName: string;
}

export interface FileKind {
  name: string;
  extension: string;
}

/** 프로젝트 하나 = 파일 하나. */
export const PROJECT_FILE: FileKind = { name: "Cairn 프로젝트", extension: "cairn" };
/** 템플릿은 프로젝트가 아니라 뼈대라 확장자를 나눈다 — 실수로 열어 놓고 헤매지 않게. */
export const TEMPLATE_FILE: FileKind = { name: "Cairn 템플릿", extension: "cairnt" };

export interface FileAdapter {
  readonly kind: "tauri" | "browser";
  /** 사용자가 취소하면 `null`. */
  open(fileKind?: FileKind): Promise<OpenedFile | null>;
  openPath(path: string): Promise<OpenedFile>;
  /** 사용자가 취소하면 `null`, 저장했으면 확정된 경로. */
  save(target: SaveTarget, text: string, fileKind?: FileKind): Promise<string | null>;
  readRecent(): Promise<RecentEntry[]>;
  writeRecent(list: readonly RecentEntry[]): Promise<void>;
}

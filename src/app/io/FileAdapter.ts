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
  /** 브라우저의 Blob·파일 선택기가 쓴다. 데스크톱은 확장자만 본다. */
  mime: string;
}

/** 프로젝트 하나 = 파일 하나. */
export const PROJECT_FILE: FileKind = {
  name: "Cairn 프로젝트",
  extension: "cairn",
  mime: "application/json",
};
/** 템플릿은 프로젝트가 아니라 뼈대라 확장자를 나눈다 — 실수로 열어 놓고 헤매지 않게. */
export const TEMPLATE_FILE: FileKind = {
  name: "Cairn 템플릿",
  extension: "cairnt",
  mime: "application/json",
};
/** 내보내기 — 요약 한 장. 앱이 없어도 열리는 완결형 문서다. */
export const SUMMARY_FILE: FileKind = { name: "요약 HTML", extension: "html", mime: "text/html" };
/** 내보내기 — 흐름 지도 그림. */
export const IMAGE_FILE: FileKind = { name: "PNG 이미지", extension: "png", mime: "image/png" };

export interface FileAdapter {
  readonly kind: "tauri" | "browser";
  /**
   * 활동에 파일을 걸 수 있는 환경인가. 브라우저는 진짜 경로를 얻을 수 없어 `false` 다 —
   * 그래도 문서에 든 링크는 보여 준다(경로를 읽는 것과 여는 것은 다른 일이다).
   */
  readonly canLinkFiles: boolean;
  /** 사용자가 취소하면 `null`. */
  open(fileKind?: FileKind): Promise<OpenedFile | null>;
  openPath(path: string): Promise<OpenedFile>;
  /** 사용자가 취소하면 `null`, 저장했으면 확정된 경로. */
  save(target: SaveTarget, text: string, fileKind?: FileKind): Promise<string | null>;
  /**
   * 바이너리를 저장한다(내보낸 PNG). `save` 와 나눈 이유는 바이트를 문자열로 통과시키면
   * 인코딩에서 조용히 망가지기 때문이다 — 깨진 PNG 는 열어 보기 전까지 티가 안 난다.
   */
  saveBinary(target: SaveTarget, bytes: Uint8Array, fileKind: FileKind): Promise<string | null>;
  /**
   * 활동에 걸 파일 하나를 고른다. 확장자를 가리지 않는다 — 도면·견적서·사진 무엇이든 건다.
   * 취소하면 `null`. 경로를 얻을 수 없는 환경에서는 던진다.
   */
  pickAnyFile(): Promise<string | null>;
  /**
   * 경로를 OS 기본 프로그램으로 연다. **못 열면 조용히 넘어가지 않는다** —
   * 파일이 옮겨졌다는 사실 자체가 사용자가 알아야 할 정보다.
   */
  openExternally(path: string): Promise<void>;
  readRecent(): Promise<RecentEntry[]>;
  writeRecent(list: readonly RecentEntry[]): Promise<void>;
  /**
   * 앱 데이터(최근 목록·템플릿 보관함)를 이름으로 읽고 쓴다. 데스크톱은 앱 데이터 폴더의 파일,
   * 브라우저는 localStorage. **없으면 `null`, 못 읽어도 던지지 않는다** — 편의 데이터 때문에
   * 앱이 안 열리면 안 된다. 내용의 검증은 부르는 쪽의 순수 함수가 한다.
   */
  readAppData(name: string): Promise<string | null>;
  writeAppData(name: string, contents: string): Promise<void>;
}

/** 앱 데이터 파일 이름. 두 어댑터가 같은 이름을 쓴다. */
export const APP_DATA = {
  recent: "recent.json",
  templates: "templates.json",
} as const;

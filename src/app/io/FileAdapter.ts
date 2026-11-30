/**
 * 앱은 실행 환경을 모른다. 파일 접근은 전부 이 인터페이스를 지난다.
 *
 * 어디선가 `@tauri-apps/api` 를 직접 부르는 순간 브라우저 모드가 죽고,
 * 브라우저 모드가 죽으면 e2e·데모·목업이 같이 죽는다.
 */

import type { LaunchFile } from "./lifecycle";
import type { RecentEntry } from "./recent";

export interface OpenedFile {
  /** 데스크톱은 실제 경로, 브라우저는 핸들 키. 저장할 때 그대로 돌려주면 된다. */
  path: string;
  name: string;
  text: string;
}

/** 여러 파일을 읽을 때 못 읽은 것. 하나 때문에 나머지를 버리지 않는다 — 실패도 현황판의 한 줄이다. */
export interface FailedFile {
  path: string;
  name: string;
  error: string;
}

export interface OpenedBatch {
  files: OpenedFile[];
  failed: FailedFile[];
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
/** 내보내기 — 일정 표. 엑셀에서 바로 열린다(BOM 은 `core/csv` 가 붙인다). */
export const CSV_FILE: FileKind = { name: "CSV (엑셀)", extension: "csv", mime: "text/csv" };
/** 내보내기 — 엑셀 WBS. 업무·담당·날짜 + 칠한 간트(`core/xlsx`). */
export const XLSX_FILE: FileKind = {
  name: "엑셀 통합 문서",
  extension: "xlsx",
  mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
/** 내보내기 — 흐름 지도 그림. */
export const IMAGE_FILE: FileKind = { name: "PNG 이미지", extension: "png", mime: "image/png" };

export interface FileAdapter {
  readonly kind: "tauri" | "browser";
  /**
   * 활동에 파일을 걸 수 있는 환경인가. 브라우저는 진짜 경로를 얻을 수 없어 `false` 다 —
   * 그래도 문서에 든 링크는 보여 준다(경로를 읽는 것과 여는 것은 다른 일이다).
   */
  readonly canLinkFiles: boolean;
  /**
   * 폴더를 골라 그 안의 파일을 전부 읽을 수 있는 환경인가(현황판). 브라우저는 `false` —
   * 폴더 대신 파일 여러 개를 고른다.
   */
  readonly canPickFolder: boolean;
  /** 사용자가 취소하면 `null`. */
  open(fileKind?: FileKind): Promise<OpenedFile | null>;
  openPath(path: string): Promise<OpenedFile>;
  /**
   * 파일 여러 개를 고른다(현황판). 읽지 않고 **경로만** 돌려준다 — 읽는 것은 `readPaths` 다.
   * 고르는 것과 읽는 것을 나눠야 "다시 읽기"가 대화상자 없이 된다. 취소하면 `null`.
   */
  pickMany(fileKind?: FileKind): Promise<string[] | null>;
  /** 폴더 하나를 고른다. 취소하면 `null`. `canPickFolder` 가 아니면 던진다. */
  pickFolder(): Promise<string | null>;
  /** 아는 경로들을 읽는다. 하나가 안 읽혀도 나머지는 온다. */
  readPaths(paths: readonly string[]): Promise<OpenedBatch>;
  /**
   * 폴더 안의 파일(하위 폴더 제외)을 확장자로 골라 전부 읽는다. `.cairn.bak1` 은 확장자가 다르니
   * 알아서 빠진다. `canPickFolder` 가 아니면 던진다.
   */
  readFolder(folder: string, fileKind?: FileKind): Promise<OpenedBatch>;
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
  /**
   * 이 창을 띄울 때 넘어온 파일(탐색기에서 `.cairn` 더블클릭, MSIX 파일 연결). 없으면 `null`.
   * 브라우저는 늘 `null`. 어느 인자를 고를지는 `lifecycle.pickLaunchFile` 이 정한다.
   */
  launchFile(): Promise<LaunchFile | null>;
  /**
   * 창(탭)을 닫으려 할 때 `wouldLose()` 가 참이면 막는다. 해제 함수를 돌려준다.
   * - 데스크톱: 막고 `onBlocked()` 를 부른다 — 앱이 저장하거나 묻고, 정하면 `closeWindow()` 로 닫는다.
   * - 브라우저: 탭 닫기는 비동기로 붙잡을 수 없어 브라우저 자체 확인창이 묻는다. `onBlocked` 는 불리지 않는다.
   */
  guardClose(wouldLose: () => boolean, onBlocked: () => void): () => void;
  /** 묻고 난 뒤 정말 닫는다(데스크톱). 브라우저에서는 아무 일도 하지 않는다. */
  closeWindow(): Promise<void>;
}

/** 앱 데이터 파일 이름. 두 어댑터가 같은 이름을 쓴다. */
export const APP_DATA = {
  recent: "recent.json",
  templates: "templates.json",
  /** 현황판이 마지막으로 읽은 곳(폴더 또는 파일 목록). 매일 아침 여덟 개를 다시 고르지 않게. */
  dashboard: "dashboard.json",
} as const;

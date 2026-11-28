/**
 * 브라우저 구현. Tauri 없이도 앱 전체가 돌아야 하므로 없어서는 안 되는 구현이다.
 *
 * File System Access API 가 있으면 같은 파일에 되쓸 수 있고, 없으면(Firefox 등)
 * 업로드/다운로드로 떨어진다. 떨어져도 앱은 계속 동작한다.
 */

import {
  PROJECT_FILE,
  type FailedFile,
  type FileAdapter,
  type FileKind,
  type OpenedBatch,
  type OpenedFile,
  type SaveTarget,
} from "./FileAdapter";
import { APP_DATA } from "./FileAdapter";
import { parseRecent, serializeRecent, type RecentEntry } from "./recent";

interface FsaWritable {
  write(data: string | Blob): Promise<void>;
  close(): Promise<void>;
}
interface FsaFileHandle {
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<FsaWritable>;
}
type OpenPicker = (opts?: Record<string, unknown>) => Promise<FsaFileHandle[]>;
type SavePicker = (opts?: Record<string, unknown>) => Promise<FsaFileHandle>;

/** localStorage 키 접두. `cairn.recent.json` 처럼 앱 데이터 파일 이름이 그대로 뒤에 붙는다. */
const STORAGE_PREFIX = "cairn.";

const pickerTypes = (kind: FileKind) => [
  { description: kind.name, accept: { [kind.mime]: [`.${kind.extension}`] } },
];

function pickers(): { open?: OpenPicker; save?: SavePicker } {
  const w = window as unknown as { showOpenFilePicker?: OpenPicker; showSaveFilePicker?: SavePicker };
  return { open: w.showOpenFilePicker, save: w.showSaveFilePicker };
}

/** 사용자가 취소하면 브라우저는 AbortError 를 던진다. 그건 오류가 아니다. */
function isAbort(e: unknown): boolean {
  return e instanceof DOMException && e.name === "AbortError";
}

function download(name: string, data: BlobPart, mime: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function pickViaInput(kind: FileKind, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.accept = `.${kind.extension},application/json`;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    // 취소는 이벤트가 없는 브라우저가 있다. 그 경우 Promise 가 남지만 부작용은 없다.
    input.click();
  });
}

export function createBrowserAdapter(): FileAdapter {
  // 핸들은 경로가 아니다. 합성 키로 들고 있다가 저장할 때 되찾는다.
  const handles = new Map<string, FsaFileHandle>();
  // <input type=file> 로 고른 파일은 핸들이 없다. 되쓸 수는 없지만 다시 읽을 수는 있어야 한다(현황판 다시 읽기).
  const plainFiles = new Map<string, File>();
  let counter = 0;

  const remember = (handle: FsaFileHandle): string => {
    const key = `browser:${++counter}:${handle.name}`;
    handles.set(key, handle);
    return key;
  };

  const rememberFile = (file: File): string => {
    const key = `browser:${++counter}:${file.name}`;
    plainFiles.set(key, file);
    return key;
  };

  const readKey = async (path: string): Promise<OpenedFile> => {
    const handle = handles.get(path);
    if (handle) return { path, name: handle.name, text: await (await handle.getFile()).text() };
    const file = plainFiles.get(path);
    if (file) return { path, name: file.name, text: await file.text() };
    // 새로고침하면 핸들이 사라진다. 브라우저에서는 최근 항목으로 바로 열 수 없다.
    throw new Error("브라우저에서는 최근 항목을 바로 열 수 없다 — 파일을 다시 선택할 것");
  };

  return {
    kind: "browser",
    // 브라우저는 고른 파일의 실제 경로를 알려주지 않는다. 경로 없는 링크는
    // 데스크톱에서 열리지 않으므로 아예 걸지 못하게 한다.
    canLinkFiles: false,
    // 폴더 선택기(showDirectoryPicker)는 크로미움뿐이다. 브라우저 모드는 파일 여러 개를 고른다.
    canPickFolder: false,

    async pickMany(fileKind: FileKind = PROJECT_FILE): Promise<string[] | null> {
      const { open } = pickers();
      if (open) {
        try {
          const picked = await open({ multiple: true, types: pickerTypes(fileKind) });
          return picked.length > 0 ? picked.map(remember) : null;
        } catch (e) {
          if (isAbort(e)) return null;
          throw e;
        }
      }
      const files = await pickViaInput(fileKind, true);
      return files.length > 0 ? files.map(rememberFile) : null;
    },

    async pickFolder(): Promise<string | null> {
      throw new Error("브라우저에서는 폴더를 고를 수 없다 — 파일을 여러 개 선택할 것");
    },

    async readPaths(paths: readonly string[]): Promise<OpenedBatch> {
      const files: OpenedFile[] = [];
      const failed: FailedFile[] = [];
      for (const path of paths) {
        try {
          files.push(await readKey(path));
        } catch (e) {
          failed.push({ path, name: path.split(":").slice(2).join(":") || path, error: (e as Error).message });
        }
      }
      return { files, failed };
    },

    async readFolder(folder: string): Promise<OpenedBatch> {
      throw new Error(`브라우저에서는 폴더를 읽을 수 없다 — 경로: ${folder}`);
    },

    async pickAnyFile(): Promise<string | null> {
      throw new Error("브라우저에서는 파일 경로를 얻을 수 없다 — 데스크톱 앱에서 걸 것");
    },

    async openExternally(path: string): Promise<void> {
      throw new Error(`브라우저에서는 파일을 열 수 없다 — 경로: ${path}`);
    },

    async open(fileKind: FileKind = PROJECT_FILE): Promise<OpenedFile | null> {
      const { open } = pickers();
      if (open) {
        try {
          const [handle] = await open({ multiple: false, types: pickerTypes(fileKind) });
          if (!handle) return null;
          const text = await (await handle.getFile()).text();
          return { path: remember(handle), name: handle.name, text };
        } catch (e) {
          if (isAbort(e)) return null;
          throw e;
        }
      }
      const [file] = await pickViaInput(fileKind);
      if (!file) return null;
      return { path: rememberFile(file), name: file.name, text: await file.text() };
    },

    openPath: readKey,

    async save(
      target: SaveTarget,
      text: string,
      fileKind: FileKind = PROJECT_FILE,
    ): Promise<string | null> {
      const existing = target.path ? handles.get(target.path) : undefined;
      if (existing) {
        const writable = await existing.createWritable();
        await writable.write(text);
        await writable.close();
        return target.path;
      }

      const { save } = pickers();
      if (save) {
        try {
          const handle = await save({
            suggestedName: target.suggestedName,
            types: pickerTypes(fileKind),
          });
          const writable = await handle.createWritable();
          await writable.write(text);
          await writable.close();
          return remember(handle);
        } catch (e) {
          if (isAbort(e)) return null;
          throw e;
        }
      }
      download(target.suggestedName, text, fileKind.mime);
      return `browser:0:${target.suggestedName}`;
    },

    /**
     * 내보낸 그림은 여는 파일이 아니라 나가는 파일이다. 핸들을 기억해 두지 않는다 —
     * 기억해 두면 다음 저장이 조용히 지난번 PNG 를 덮어쓴다.
     */
    async saveBinary(
      target: SaveTarget,
      bytes: Uint8Array,
      fileKind: FileKind,
    ): Promise<string | null> {
      const blob = new Blob([bytes], { type: fileKind.mime });
      const { save } = pickers();
      if (save) {
        try {
          const handle = await save({
            suggestedName: target.suggestedName,
            types: pickerTypes(fileKind),
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          return handle.name;
        } catch (e) {
          if (isAbort(e)) return null;
          throw e;
        }
      }
      download(target.suggestedName, blob, fileKind.mime);
      return target.suggestedName;
    },

    async readRecent(): Promise<RecentEntry[]> {
      return parseRecent((await this.readAppData(APP_DATA.recent)) ?? "[]");
    },

    async writeRecent(list: readonly RecentEntry[]): Promise<void> {
      await this.writeAppData(APP_DATA.recent, serializeRecent(list));
    },

    async readAppData(name: string): Promise<string | null> {
      try {
        return localStorage.getItem(`${STORAGE_PREFIX}${name}`);
      } catch {
        return null;
      }
    },

    async writeAppData(name: string, contents: string): Promise<void> {
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${name}`, contents);
      } catch {
        /* 사생활 보호 모드 등에서 막힌다. 편의 기능이므로 넘어간다 */
      }
    },

    async launchFile() {
      return null;
    },

    guardClose(wouldLose: () => boolean) {
      const onBeforeUnload = (e: BeforeUnloadEvent) => {
        if (!wouldLose()) return;
        e.preventDefault();
        e.returnValue = "";
      };
      window.addEventListener("beforeunload", onBeforeUnload);
      return () => window.removeEventListener("beforeunload", onBeforeUnload);
    },

    async closeWindow() {
      /* 탭은 페이지가 닫을 수 없다 */
    },
  };
}

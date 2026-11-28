/** 데스크톱 구현. 대화상자는 플러그인, 읽기·쓰기는 셸이 노출한 커맨드. */

import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";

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
import { pickLaunchFile } from "./lifecycle";
import { parseRecent, serializeRecent, type RecentEntry } from "./recent";

function baseName(path: string): string {
  const m = /[^\\/]+$/.exec(path);
  return m ? m[0] : path;
}

export function createTauriAdapter(): FileAdapter {
  const openPath = async (path: string): Promise<OpenedFile> => {
    const text = await invoke<string>("read_text_file", { path });
    return { path, name: baseName(path), text };
  };

  /** 하나씩 읽되 하나가 실패해도 멈추지 않는다. 순서는 받은 그대로. */
  const readPaths = async (paths: readonly string[]): Promise<OpenedBatch> => {
    const files: OpenedFile[] = [];
    const failed: FailedFile[] = [];
    for (const path of paths) {
      try {
        files.push(await openPath(path));
      } catch (e) {
        failed.push({ path, name: baseName(path), error: (e as Error).message ?? String(e) });
      }
    }
    return { files, failed };
  };

  return {
    kind: "tauri",
    canLinkFiles: true,
    canPickFolder: true,

    async pickMany(fileKind: FileKind = PROJECT_FILE) {
      const picked = await openDialog({
        multiple: true,
        filters: [{ name: fileKind.name, extensions: [fileKind.extension] }],
      });
      if (!Array.isArray(picked) || picked.length === 0) return null;
      return picked.filter((p): p is string => typeof p === "string");
    },

    async pickFolder() {
      const picked = await openDialog({ directory: true, multiple: false });
      return typeof picked === "string" ? picked : null;
    },

    readPaths,

    async readFolder(folder: string, fileKind: FileKind = PROJECT_FILE) {
      // 목록은 셸이 만든다(OS 의 일). 어떤 파일이 프로젝트인지는 확장자로만 가른다 — 내용을 열어 보는
      // 것은 core 의 일이고, 못 여는 파일은 현황판이 한 줄로 말한다.
      const paths = await invoke<string[]>("list_files", { dir: folder, extension: fileKind.extension });
      return readPaths(paths);
    },

    async pickAnyFile() {
      const picked = await openDialog({ multiple: false });
      return typeof picked === "string" ? picked : null;
    },

    async openExternally(path: string) {
      await invoke("open_path", { path });
    },

    async open(fileKind: FileKind = PROJECT_FILE) {
      const picked = await openDialog({
        multiple: false,
        filters: [{ name: fileKind.name, extensions: [fileKind.extension] }],
      });
      if (typeof picked !== "string") return null;
      return openPath(picked);
    },

    openPath,

    async save(target: SaveTarget, text: string, fileKind: FileKind = PROJECT_FILE) {
      let path = target.path;
      if (!path) {
        const picked = await saveDialog({
          defaultPath: target.suggestedName,
          filters: [{ name: fileKind.name, extensions: [fileKind.extension] }],
        });
        if (typeof picked !== "string") return null;
        path = picked;
      }
      await invoke("write_text_file", { path, contents: text });
      return path;
    },

    async saveBinary(target: SaveTarget, bytes: Uint8Array, fileKind: FileKind) {
      let path = target.path;
      if (!path) {
        const picked = await saveDialog({
          defaultPath: target.suggestedName,
          filters: [{ name: fileKind.name, extensions: [fileKind.extension] }],
        });
        if (typeof picked !== "string") return null;
        path = picked;
      }
      await invoke("write_binary_file", { path, contents: bytes });
      return path;
    },

    async readRecent() {
      return parseRecent((await this.readAppData(APP_DATA.recent)) ?? "[]");
    },

    async writeRecent(list: readonly RecentEntry[]) {
      await this.writeAppData(APP_DATA.recent, serializeRecent(list));
    },

    async readAppData(name: string) {
      try {
        return await invoke<string | null>("read_app_data", { name });
      } catch {
        // 편의 데이터 때문에 앱이 안 열리면 안 된다
        return null;
      }
    },

    async writeAppData(name: string, contents: string) {
      try {
        await invoke("write_app_data", { name, contents });
      } catch {
        /* 조용히 넘어간다 — 편의 기능이다 */
      }
    },

    async launchFile() {
      try {
        return pickLaunchFile(await invoke<string[]>("launch_args"));
      } catch {
        return null;
      }
    },

    guardClose(wouldLose: () => boolean, onBlocked: () => void) {
      // 닫기 요청을 듣는 쪽이 있으면 Tauri 는 창을 바로 닫지 않고 기다린다. 막지 않으면 api 가 `destroy()` 한다
      // (권한 `core:window:allow-destroy`).
      let unlisten: (() => void) | null = null;
      let disposed = false;
      void getCurrentWindow()
        .onCloseRequested((event) => {
          if (!wouldLose()) return;
          event.preventDefault();
          onBlocked();
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        });
      return () => {
        disposed = true;
        unlisten?.();
      };
    },

    async closeWindow() {
      await getCurrentWindow().destroy();
    },
  };
}

/** 데스크톱 구현. 대화상자는 플러그인, 읽기·쓰기는 셸이 노출한 커맨드. */

import { invoke } from "@tauri-apps/api/core";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";

import {
  PROJECT_FILE,
  type FileAdapter,
  type FileKind,
  type OpenedFile,
  type SaveTarget,
} from "./FileAdapter";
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

  return {
    kind: "tauri",
    canLinkFiles: true,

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
      try {
        return parseRecent(await invoke<string>("read_recent"));
      } catch {
        // 최근 목록 때문에 앱이 안 열리면 안 된다
        return [];
      }
    },

    async writeRecent(list: readonly RecentEntry[]) {
      try {
        await invoke("write_recent", { json: serializeRecent(list) });
      } catch {
        /* 조용히 넘어간다 — 편의 기능이다 */
      }
    },
  };
}

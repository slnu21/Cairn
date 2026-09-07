/** 데스크톱 구현. 대화상자는 플러그인, 읽기·쓰기는 셸이 노출한 커맨드. */

import { invoke } from "@tauri-apps/api/core";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";

import { CAIRN_FILTER, type FileAdapter, type OpenedFile, type SaveTarget } from "./FileAdapter";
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

    async open() {
      const picked = await openDialog({ multiple: false, filters: [CAIRN_FILTER] });
      if (typeof picked !== "string") return null;
      return openPath(picked);
    },

    openPath,

    async save(target: SaveTarget, text: string) {
      let path = target.path;
      if (!path) {
        const picked = await saveDialog({
          defaultPath: target.suggestedName,
          filters: [CAIRN_FILTER],
        });
        if (typeof picked !== "string") return null;
        path = picked;
      }
      await invoke("write_text_file", { path, contents: text });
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

/**
 * 실행 환경 판정은 **여기 한 곳에서만** 한다.
 * 두 군데 이상에서 하면 언젠가 갈라지고, 갈라지면 브라우저 모드가 조용히 죽는다.
 */

import { createBrowserAdapter } from "./browserFs";
import type { FileAdapter } from "./FileAdapter";
import { createTauriAdapter } from "./tauriFs";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

let cached: FileAdapter | null = null;

export function fileAdapter(): FileAdapter {
  if (!cached) cached = isTauriRuntime() ? createTauriAdapter() : createBrowserAdapter();
  return cached;
}

export type { FailedFile, FileAdapter, FileKind, OpenedBatch, OpenedFile, SaveTarget } from "./FileAdapter";
export { APP_DATA, CSV_FILE, IMAGE_FILE, PROJECT_FILE, SUMMARY_FILE, TEMPLATE_FILE, XLSX_FILE } from "./FileAdapter";
export {
  DASHBOARD_FILES_LIMIT,
  parseDashboardSources,
  serializeDashboardSources,
  type DashboardSources,
} from "./dashboardSources";
export { LIBRARY_LIMIT, parseLibrary, removeTemplate, serializeLibrary, upsertTemplate } from "./library";
export {
  CAIRN_EXTENSION,
  TEMPLATE_EXTENSION,
  parseDoc,
  parseTemplate,
  serializeDoc,
  serializeTemplate,
  toExportFileName,
  toFileName,
  toTemplateFileName,
} from "./serialize";
export { leaveRisk, pickLaunchFile, type LaunchFile, type LeaveRisk } from "./lifecycle";
export { pushRecent, removeRecent, RECENT_LIMIT, type RecentEntry } from "./recent";

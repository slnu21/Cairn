/**
 * `cairn` CLI 의 Node 진입점. 파일시스템·프로세스와 닿는 유일한 곳 — 명령의 뜻은 전부 `run.ts` 에 있다.
 *
 * 쓰기는 앱의 셸(`src-tauri/src/lib.rs::write_text_file`)과 같은 규칙이다: `.bak1`~`.bak3` 롤링 뒤 임시 파일에 쓰고
 * 교체한다. 에이전트가 CLI 로 고친 뒤 "아까 것"으로 돌아가고 싶을 때 앱에서 고친 것과 같은 자리에 있어야 한다.
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { todayLocal } from "../app/core/date";
import { run, type CliIo } from "./run";

const BACKUP_GENERATIONS = 3;

function rotateBackups(target: string): void {
  const bak = (n: number) => `${target}.bak${n}`;
  if (existsSync(bak(BACKUP_GENERATIONS))) rmSync(bak(BACKUP_GENERATIONS));
  for (let n = BACKUP_GENERATIONS - 1; n >= 1; n--) {
    if (existsSync(bak(n))) renameSync(bak(n), bak(n + 1));
  }
  copyFileSync(target, bak(1));
}

const io: CliIo = {
  read(path) {
    try {
      return readFileSync(path, "utf8");
    } catch (e) {
      throw new Error(`읽을 수 없다: ${path} — ${(e as NodeJS.ErrnoException).code ?? (e as Error).message}`);
    }
  },
  write(path, text) {
    const dir = dirname(path);
    if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true });
    if (existsSync(path)) rotateBackups(path);
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, text, "utf8");
    if (existsSync(path)) rmSync(path);
    renameSync(tmp, path);
  },
  exists: (path) => existsSync(path),
  today: todayLocal(),
};

const result = run(process.argv.slice(2), io);
if (result.out) process.stdout.write(result.out);
if (result.err) process.stderr.write(result.err);
process.exitCode = result.code;

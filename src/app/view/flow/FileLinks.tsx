/**
 * 활동에 걸린 파일 링크 목록.
 *
 * **경로만 보여 주고 파일은 열어 주기만 한다** — 내용을 읽거나 담지 않는다.
 * 실제 접근은 `io/FileAdapter` 를 지나며, 이 컴포넌트는 콜백만 받는다.
 */

import { useState } from "react";
import type { FileRef } from "../../core/doc";
import { fileName } from "../../core/files";
import { T } from "../theme";

export interface FileLinksProps {
  files: readonly FileRef[];
  /** 경로를 얻을 수 있는 환경인가(데스크톱만). 브라우저에서는 목록만 보인다. */
  canLink: boolean;
  onPick: () => void;
  /** 열지 못한 파일. 옮겼거나 지운 경우라 **그 줄에서** 말해 준다. */
  missingPath?: string | null;
  onOpen: (path: string) => void;
  onLabel: (path: string, label: string) => void;
  onRemove: (path: string) => void;
}

const iconButton: React.CSSProperties = {
  border: "none",
  background: "none",
  padding: "0 4px",
  font: "inherit",
  fontSize: 11.5,
  color: T.ink3,
  cursor: "pointer",
  flex: "0 0 auto",
};

function Row({
  file,
  missing,
  onOpen,
  onLabel,
  onRemove,
}: { file: FileRef; missing: boolean } & Omit<FileLinksProps, "files" | "canLink" | "onPick" | "missingPath">) {
  const [draft, setDraft] = useState<string | null>(null);
  const name = fileName(file.path);
  const commit = () => {
    const next = draft?.trim() ?? "";
    setDraft(null);
    // 라벨을 파일명과 같게 적었으면 라벨이 아니라 기본값이다 — 저장 파일에 남기지 않는다.
    if (next !== (file.label ?? "")) onLabel(file.path, next === name ? "" : next);
  };

  return (
    <li style={{ padding: "3px 0", borderBottom: `1px solid ${T.ruleFaint}` }}>
      <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <button
          onClick={() => onOpen(file.path)}
          title={`${file.path} — 눌러서 열기`}
          style={{ ...iconButton, color: missing ? T.critical : T.ink2, padding: 0 }}
        >
          ↗
        </button>
      <input
        value={draft ?? file.label ?? name}
        placeholder={name}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(null);
        }}
        title={file.path}
        style={{
          border: "1px solid transparent",
          borderRadius: 4,
          padding: "2px 4px",
          font: "inherit",
          fontSize: 12.5,
          flex: 1,
          minWidth: 0,
          background: "transparent",
          color: T.ink,
        }}
      />
        <button onClick={() => onRemove(file.path)} title="링크 끊기 (파일은 지우지 않는다)" style={iconButton}>
          ✕
        </button>
      </span>
      {missing && (
        <p style={{ margin: "2px 0 3px 22px", fontSize: 11.5, color: T.critical }}>
          찾을 수 없습니다 — 옮겼거나 지운 것 같습니다. 링크를 끊고 다시 걸어 주세요.
        </p>
      )}
    </li>
  );
}

export function FileLinks({ files, canLink, onPick, missingPath, ...rowProps }: FileLinksProps) {
  return (
    <>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {files.map((file) => (
          <Row key={file.path} file={file} missing={file.path === missingPath} {...rowProps} />
        ))}
      </ul>
      {canLink ? (
        <button
          onClick={onPick}
          style={{
            border: `1px dashed ${T.rule}`,
            borderRadius: 5,
            background: T.surface,
            padding: "4px 8px",
            font: "inherit",
            fontSize: 12,
            color: T.ink2,
            cursor: "pointer",
            width: "100%",
            marginTop: 5,
          }}
        >
          + 파일 걸기
        </button>
      ) : (
        <p style={{ margin: "6px 0 0", fontSize: 11.5, color: T.ink3 }}>
          브라우저에서는 파일을 걸 수 없습니다 — 데스크톱 앱에서 하세요.
        </p>
      )}
    </>
  );
}

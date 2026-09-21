# 에이전트와 함께 쓰기 Using Cairn with an AI agent

`.cairn` 은 한 프로젝트가 통째로 들어 있는 JSON 파일 하나다. 그래서 Claude Code · Codex · Cursor 같은 코딩 에이전트가
기획서를 읽고 프로젝트 초안을 만들거나, 회의록으로 실적을 갱신하는 일을 대신할 수 있다. 이 폴더가 그 안내다.

A `.cairn` file is one JSON document holding a whole project, so a coding agent can draft or update it for you.
This folder is the guide the agent reads.

## 설치 Install

**Claude Code** — `cairn/` 폴더를 스킬 디렉터리에 복사한다. 그 뒤 "이 기획서로 .cairn 만들어 줘" 같은 요청에 자동으로 붙는다.

```powershell
# 전역(모든 프로젝트)
Copy-Item -Recurse .\cairn "$env:USERPROFILE\.claude\skills\cairn"
# 또는 한 저장소에서만
Copy-Item -Recurse .\cairn .\.claude\skills\cairn
```

**다른 에이전트** — `cairn/SKILL.md` 를 시스템 프롬프트나 컨텍스트 파일(`AGENTS.md`, `.cursorrules` 등)에 넣거나
대화에 첨부한다. 내용은 도구에 묶여 있지 않다.

For other agents, paste or attach `cairn/SKILL.md`; nothing in it is tool-specific.

## CLI

에이전트가 쓰는 명령줄 도구 `cairn` 은 배포 zip 의 `cli\` 에 있다(`cairn.cmd` + `cairn.mjs`, **Node 18+ 필요**).
저장소에서는 `cd src; npm run build:cli` 로 만든다. `cairn help` 가 전체 사용법이다.

The `cairn` CLI ships in `cli\` of the release zip (needs Node 18+); in the repo, `npm run build:cli`.

## 무엇이 들어 있나 Contents

- `cairn/SKILL.md` — 에이전트가 읽는 가이드. 원칙("결정은 사람이 한다"), CLI 표, 작업 흐름, 하지 않는 것
- `cairn/reference/format.md` — `.cairn` 스키마 요약과 검증 규칙
- `cairn/reference/example.cairn` — 최소 완성 예시
- `cairn/reference/templates.md` — 내장 템플릿 5종의 단계·항목·기본 소요 (`cairn templates --md` 로 생성)

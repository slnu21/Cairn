**"하나하나 입력하기엔 번거롭다."** 에이전트가 대신 써 주고, 앱은 그걸 알아채는 버전입니다.

## 에이전트와 함께 쓰기

프로젝트 하나가 JSON 파일 하나(`.cairn`)라서, Claude Code 같은 코딩 에이전트가 기획서를 읽고 프로젝트 초안을 만들거나 회의록으로 실적을 갱신할 수 있습니다. 이번 zip 에 그 길이 들어 있습니다.

- **`agent\` — 에이전트가 읽는 가이드.** Claude Code 스킬 형태(`agent\cairn\SKILL.md`)라 `%USERPROFILE%\.claude\skills\` 에 폴더를 복사하면 "이 기획서로 .cairn 만들어 줘" 같은 요청에 바로 붙습니다. 다른 에이전트는 그 파일을 첨부하면 됩니다. 포맷 요약·완성 예시·내장 템플릿 5종의 항목 표가 함께 있습니다.
- **`cli\` — 명령줄 도구 `cairn`.** 앱과 같은 계산을 화면 없이 부릅니다(**Node 18+ 필요**).
  ```
  cli\cairn new --template equipment-intro --name "라인3 검사기" --start 2026-10-05 --out 라인3.cairn
  cli\cairn set 라인3.cairn customs --na "국내 조달"      # 해당없음엔 사유가 필수 — 없으면 거절
  cli\cairn show 라인3.cairn                              # 일정 · 여유일 · 임계경로 · 미정 목록
  ```
  `templates` · `new` · `validate` · `show` · `schedule` · `coverage` · `today` · `set` · `add` · `link` · `gate`. 고치는 명령은 앱과 같은 규칙을 지키고(사유 없는 해당없음·순환 연결은 거절) 이전 내용을 `.bak1`~`.bak3` 으로 밀어 둡니다. `--json` 을 붙이면 기계가 읽기 좋은 출력이 나옵니다.

원칙은 하나입니다 — **에이전트는 초안을 만들고, 결정은 사람이 합니다.** 가이드는 근거 없는 항목을 `적용`으로 채우지 말고 `미정`으로 남기라고 에이전트에게 먼저 말합니다. 미정은 앱 상단에 계속 보이므로 무엇을 정해야 하는지는 여전히 사람이 압니다.

## 바깥에서 바뀐 파일을 알아챕니다

앱이 열어 둔 파일을 에이전트·명령줄·다른 편집기가 고쳐도 이제 조용히 덮어쓰지 않습니다. 창을 다시 클릭할 때와 저장 직전에 디스크를 확인해서:

- 여기에 저장 안 된 편집이 없으면 **그냥 다시 읽습니다.**
- 있으면 머리 아래에 띠가 뜨고 **디스크 내용으로 다시 읽기 / 내 편집으로 덮어쓰기** 중 고를 때까지 자동 저장이 멈춥니다. 덮어써도 디스크에 있던 내용은 `.bak1` 에 남습니다.
- 반쯤 써서 읽히지 않는 파일도 덮어쓰지 않습니다.
- 들여쓰기나 항목 순서만 다른 같은 내용은 바뀐 것으로 보지 않습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구만 Node 18+ 가 필요하고, 앱은 그대로 아무것도 필요 없습니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 · v0.15 와 파일이 서로 열립니다.

## 검증

`vitest 568개` · `playwright e2e 35개(브라우저 28 · 데스크톱 6 + 1 skip)` · `tsc --noEmit` 0 · `cargo check` 0 · `tauri build` 경고 0

---

## English

**Using it with an AI agent.** One project is one JSON file, so a coding agent can draft a project from a brief or update actuals from meeting notes. The zip now ships `agent\` — the guide the agent reads, as a Claude Code skill (`agent\cairn\SKILL.md`; copy the folder into `%USERPROFILE%\.claude\skills\`), with a format digest, a complete example and the item tables of the five built-in templates — and `cli\` — a command-line tool `cairn` (Node 18+) that runs the same core as the app without the UI: `templates`, `new`, `validate`, `show`, `schedule`, `coverage`, `today`, `set`, `add`, `link`, `gate`, all with `--json`. Mutating commands enforce the app's rules (N/A without a reason and cyclic links are refused) and keep `.bak1–3`. The guide's first principle: **the agent drafts, the human decides** — items without grounds stay undecided.

**Outside changes are noticed.** If the open file is modified by an agent, the CLI or another editor, the app checks the disk on window focus and before every save. With no unsaved edits it simply reloads; otherwise a banner asks whether to reload from disk or overwrite with yours, and autosave pauses until you choose. Half-written files are never overwritten either.

**Schema stays v6.** Files are interchangeable with v0.14 and v0.15.

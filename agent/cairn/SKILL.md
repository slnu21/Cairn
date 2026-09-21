---
name: cairn
description: Cairn 프로젝트 파일(.cairn)을 만들고 고친다 — 기획서·회의록에서 프로젝트 초안 작성, 표준 항목 결정(적용/해당없음/미정), 활동·연결·실적 갱신, 일정·누락 점검 보고. "이 기획서로 .cairn 만들어 줘", "이 프로젝트 파일 상태 알려 줘", "설비 도입 계획 초안" 같은 요청에 사용. Create and edit Cairn project files (.cairn) — draft a project from a brief, decide template items, update activities and actuals, report schedule and coverage.
---

# Cairn 에이전트 가이드 Agent guide

Cairn 은 프로젝트를 활동 목록이 아니라 **업무 프레임워크(템플릿)의 인스턴스**로 다루는 계획 도구다. 템플릿이 "이 종류의
프로젝트에서 챙겨야 할 것"을 알고 있고, 표준 항목마다 **적용 / 해당없음(사유 필수) / 미정** 중 하나가 기록된다.
결정하지 않은 항목은 `미정` 으로 남아 사용자 화면 상단에 계속 노출된다 — **묵시적 누락이 불가능한 구조가 이 도구의 요지**다.

## 0. 먼저 — 결정은 사람이 한다

에이전트의 일은 **초안을 만드는 것**이지 결정을 대신하는 것이 아니다.

- 기획서·회의록에 **근거가 있는 항목만** `적용` 또는 `해당없음` 으로 결정하고, 근거를 `--na` 사유나 `notes` 에 남긴다.
- 근거가 없으면 **`미정` 으로 둔다.** 전부 `적용` 으로 채우면 "결정했다"는 기록이 거짓이 되고 도구의 존재 이유가 무너진다.
- `해당없음` 은 반드시 사유가 있어야 한다. 사유가 안 떠오르면 그 항목은 해당없음이 아니라 미정이다.
- 작업을 마치면 **미정으로 남긴 항목 목록**을 사용자에게 보여 준다 (`cairn coverage`). 그것이 사용자가 앱에서 할 일이다.

## 1. 도구 — 두 가지 길

### 1-1. CLI `cairn` (권장)

앱과 같은 코어를 화면 없이 부른다. 문서를 고치는 명령은 앱의 규칙을 그대로 강제하므로(사유 없는 해당없음 거절, 순환 연결 거절,
게이트와 조건 짝 유지) JSON 을 손으로 만질 때보다 안전하다. **Node 18+ 필요.**

```powershell
# 배포 zip 의 cli\cairn.cmd, 또는 저장소에서
cd src; npm run build:cli; node dist-cli/cairn.mjs help
```

| 하고 싶은 것 | 명령 |
|---|---|
| 어떤 템플릿이 있나 / 항목이 뭔가 | `cairn templates` · `cairn templates <id>` |
| 새 프로젝트 | `cairn new --template <id> --name "이름" --start 2026-10-05 [--code C] [--owner PM] --out 파일.cairn` |
| 파일이 맞게 됐나 | `cairn validate 파일.cairn` (문제 있으면 exit 1 + 목록) |
| 전체 상태 읽기 | `cairn show 파일.cairn [--json]` — 활동마다 ES/EF/여유/임계 포함 |
| 표준 항목 결정 | `cairn set 파일.cairn <id> --adopt` · `--na "사유"` · `--undecided` |
| 활동 값 고치기 | `cairn set 파일.cairn <id> --duration 7 --basis calendardays --owner 김PM --deadline 2026-12-18 --party A사` |
| 실적 적기 | `cairn set 파일.cairn <id> --actual-start 2026-10-06 [--actual-finish 2026-10-10]` (상태가 따라 바뀐다) |
| 산출물 체크 | `cairn set 파일.cairn <id> --check "사양서"` |
| 게이트 조건 체크 | `cairn gate 파일.cairn <id> --done "사양서 승인"` |
| 프로젝트 고유 활동 추가 | `cairn add 파일.cairn --phase P2 --name "라인 시험" --duration 3 --after <선행id>` |
| 선·후행 잇기 | `cairn link 파일.cairn <선행id> <후행id> [--type FS] [--lag 0]` |
| 일정만 / 점검만 / 오늘 할 일 | `cairn schedule` · `cairn coverage` · `cairn today` (모두 `--json` 가능, `--today YYYY-MM-DD` 로 기준일 지정) |

`<id>` 는 활동 id 또는 표준 항목 id. 템플릿에서 만든 활동은 둘이 같다(`spec`, `contract`…). 직접 추가한 활동은 `A1`, `A2`….
고치는 명령은 같은 파일에 되쓰고 이전 내용을 `.bak1`~`.bak3` 으로 밀어 둔다.

### 1-2. JSON 직접 편집 (Node 가 없을 때)

포맷은 [`reference/format.md`](reference/format.md), 완성 예시는 [`reference/example.cairn`](reference/example.cairn),
내장 템플릿의 단계·항목 id·기본 소요는 [`reference/templates.md`](reference/templates.md). 다 쓰고 나면 사용자에게
"앱에서 열어 보라"고 한다 — 앱이 열면서 같은 검증을 한다(문제가 있으면 열리지 않고 이유를 말한다).

직접 쓸 때 가장 자주 틀리는 것:
1. `adoption: "na"` 인데 `naReason` 이 없다 → 파일이 열리지 않는다
2. `kind: "gate"` 인데 `gates[]` 에 레코드가 없다 (또는 그 반대)
3. 마일스톤인데 `duration` 이 0 이 아니다
4. 업체 제작·배송 기간을 `workdays` 로 적었다 → 일정이 2주쯤 낙관적으로 나온다. 외부 리드타임은 `calendardays`
5. ES/EF 같은 계산값을 파일에 적었다 → 무시된다. 입력만 적는다
6. 날짜에 시각을 붙이거나 `Date` 형식을 썼다 → `YYYY-MM-DD` 문자열만

## 2. 작업 흐름

### A. 기획서 → 새 프로젝트 초안

1. `cairn templates` 로 가장 가까운 템플릿을 고른다. 없으면 `--blank` 로 시작하되 그러면 표준 항목이 없어 점검이 비니, 가능하면 템플릿에서 시작하라.
2. `cairn new --template <id> --name … --start … --out <파일>` — 필수 항목은 적용, 권장·조건부는 미정으로 만들어진다.
3. `cairn templates <id>` 의 항목을 기획서와 대조한다. 항목마다:
   - 기획서가 명시 → `set <id> --adopt` (+ `--duration/--owner/--party/--deadline` 등 아는 값)
   - 기획서가 배제하거나 조건부 항목의 조건이 성립하지 않음 → `set <id> --na "<근거>"`
   - 모름 → 건드리지 않는다(미정 유지)
4. 기획서에만 있는 일 → `add` 로 프로젝트 고유 활동을 만들고 `link` 로 잇는다. 목표일이 있으면 **끝나는 활동**에 `--deadline`.
5. `cairn validate` → `cairn show` 로 확인. 종료 예정일·임계경로·미정 목록을 사용자에게 보고한다.

### B. 회의록·진행 상황 → 기존 파일 갱신

1. `cairn show <파일> --json` 으로 현재 상태를 읽는다 (활동 id·상태·일정이 한 번에 온다).
2. 시작/끝난 일은 `set <id> --actual-start/--actual-finish`. 실적은 계획을 덮으므로 **추측해서 적지 않는다** — 날짜가 회의록에 있을 때만.
3. 게이트 조건이 충족됐다는 기록 → `gate <id> --done "<조건 문장>"` (문장은 `show --json` 의 `gates` 에서 그대로 복사).
4. 새로 결정된 항목 → `set --adopt/--na`. 새로 생긴 일 → `add` + `link`.
5. `cairn today <파일>` 로 지연·임박·미충족을 뽑아 보고한다.

### C. 상태 보고만

`cairn show` (전체) · `cairn today` (지금 봐야 할 것) · `cairn schedule` (임계경로) · `cairn coverage` (미정 목록). 파일을 바꾸지 않는다.

## 3. 앱이 그 파일을 열어 두고 있을 때

앱은 창이 다시 포커스될 때와 저장 직전에 디스크를 확인한다. 에이전트가 파일을 고친 뒤 사용자가 앱을 클릭하면:
- 앱에 저장 안 된 편집이 없으면 **그냥 다시 읽는다.**
- 있으면 "바깥에서 바뀌었습니다" 띠가 뜨고 사용자가 **디스크 내용으로 다시 읽기 / 내 편집으로 덮어쓰기** 중 고른다. 고르기 전까지 자동 저장은 멈춘다.
- 반쯤 쓴(읽히지 않는) 파일도 덮어쓰지 않는다.

그러므로 **파일을 한 번에 완성해 쓰고**(임시 상태로 두지 말 것), 작업이 끝나면 사용자에게 "앱을 클릭하면 반영된다"고 알린다.
앱이 덮어쓰더라도 에이전트가 쓴 내용은 `.bak1` 에 남는다.

## 4. 하지 않는 것

- 자원 평준화 · 공수/비용 · 타임시트 · 이슈 트래커 · 3단계 이상 하위 작업 — Cairn 에 없다. 요청받아도 `notes` 에 적는 선에서 멈춘다.
- `baseline` 을 손으로 만들거나 고치지 않는다. 기준 계획은 앱에서 잡는다.
- `template[]` 항목을 지우지 않는다. 항목을 빼려면 활동을 `--na "사유"` 로 접는 것이 이 도구의 방식이다. 표준 자체를 고치는 것은 사람이 앱의 점검 화면에서 한다.
- 실적·결정을 **추측으로** 채우지 않는다.

---

## English summary

Cairn treats a project as an **instance of a work framework (template)**. Every template item must end up as
`adopted`, `na` (reason required) or `undecided`; undecided items stay visible in the app's header. Implicit omission
is impossible by design — that is the whole point.

**The agent drafts; the human decides.** Only mark items `adopted`/`na` when the brief gives grounds (record the grounds
as the `--na` reason or in `notes`); leave everything else `undecided`, and finish by showing the user the undecided list
(`cairn coverage`).

**Preferred tool: the `cairn` CLI** (Node 18+; `cli\cairn.cmd` in the release zip or `npm run build:cli` in the repo).
It calls the same core as the app, so rules are enforced outside the UI: `templates`, `new`, `validate`, `show [--json]`,
`schedule`, `coverage`, `today`, `set <id> --adopt|--na "reason"|--undecided|--duration|--basis|--deadline|--actual-start…`,
`add`, `link`, `gate`. Mutating commands rewrite the same file with `.bak1–3` rotation and refuse rule violations (exit 1).

**Editing JSON directly** (no Node): see `reference/format.md`, `reference/example.cairn`, `reference/templates.md`.
Common mistakes: `na` without `naReason`; `kind:"gate"` without a `gates[]` record; milestone with non-zero duration;
external lead times in `workdays` instead of `calendardays`; writing derived values (ES/EF) into the file; dates that
are not `YYYY-MM-DD` strings.

**If the app has the file open**, it re-checks the disk on window focus and before every save: with no unsaved edits it
reloads silently; otherwise it shows a banner and pauses autosave until the user picks "reload from disk" or "overwrite
with mine". Write the file in one go, then tell the user to click the app.

**Out of scope**: resource leveling, effort/cost, timesheets, issue tracking, sub-tasks below the checklist level,
hand-made baselines, deleting template items, guessing actuals or decisions.

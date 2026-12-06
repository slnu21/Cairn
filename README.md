<div align="center">

# Cairn

프로젝트를 할 일 목록이 아니라 **업무 프레임워크**로 관리하는 계획 도구

[**브라우저에서 바로 써 보기(베타)**](https://cairn.ondolworks.com) · [**내려받기(GitHub 릴리스)**](https://github.com/slnu21/Cairn/releases/latest) · Windows 10/11 · 오프라인 · MIT

<img src=".github/screenshots/checklist.png" alt="점검 화면 — 표준 항목 13개 중 결정하지 않은 '환경안전 검토' 하나가 맨 위에 남아 있다" width="860">

</div>

## 왜

프로젝트가 실패하는 흔한 이유는 어려운 일을 못 해서가 아니라 **당연히 챙겼어야 할 일을 아무도 안 챙겨서**입니다. 설비를 들여오는데 환경안전 검토를 빠뜨리고, 견적을 받는 데 3주가 걸린다는 걸 계약 직전에 알게 됩니다.

기존 도구는 이걸 못 잡습니다. 일정 도구는 등록한 작업만 관리하고, 체크리스트 도구는 날짜와 선후 관계를 모릅니다. "이 종류의 프로젝트에서 원래 챙겨야 하는 것"은 담당자 머릿속에만 있습니다.

Cairn은 그 프레임워크를 데이터로 만듭니다. 템플릿이 단계·활동·산출물·게이트 조건을 알고 있고, 프로젝트는 그 템플릿의 인스턴스입니다. 그래서 **빠진 것을 사람이 아니라 도구가 압니다.**

핵심 규칙 하나: 템플릿의 모든 표준 항목은 **적용**하거나 **해당없음(사유 필수)**으로 명시해야 합니다. 결정하지 않은 항목은 조용히 사라지지 않고 **미정**으로 남아 계속 눈에 띕니다.

## 시작하기

[릴리스](https://github.com/slnu21/Cairn/releases)에서 zip을 내려받아 압축을 풀고 `Cairn.exe`를 실행하세요. 설치가 필요 없습니다.

- Windows 10(1803+) / 11 · Microsoft Edge WebView2 런타임(Windows 11 기본 탑재)
- 데이터는 프로젝트 파일 하나(`.cairn`)에 전부 들어갑니다. 서버도 계정도 필요 없습니다.
- 전 과정 오프라인으로 동작합니다.
- 저장할 때마다 `.bak1`~`.bak3`로 이전 내용을 밀어 둡니다.
- 저장하지 않은 프로젝트는 창을 닫을 때 묻고, `.cairn` 을 `Cairn.exe` 로 열면 그 파일이 바로 열립니다.

*(MSIX 설치본은 v1.0에서 제공합니다)*

## 주요 기능

- **흐름도** — 가로축이 날짜인 화면에 활동을 놓고 선·후행을 선으로 잇습니다. 흐름과 관계를 한 화면에서 봅니다.
- **빠른 입력** — 활동 오른쪽 ⊕ 로 이어 넣기(이름 → `Enter` 다음, `Shift+Enter` 나란히), ⊕ 를 끌어 연결, `C` 잇기 모드, 초성으로 찾는 연결 고르기, `Ctrl+K` 찾기·명령, `Ctrl+휠` 확대·축소.
- **누락 점검** — 표준 항목 대비 적용 / 해당없음 / 미정을 집계합니다.
- **역산 일정** — 완료 기한에서 거꾸로 계산해 활동마다 착수 기한을 알려줍니다.
- **여유일 표시** — 며칠까지 늦어도 종료일이 유지되는지 보여줍니다. 임계경로(하루 늦으면 종료일이 하루 밀리는 경로)는 따로 강조합니다.
- **게이트** — 통과 조건을 다 못 채워도 막지는 않습니다. 대신 미충족 상태가 계속 남습니다.
- **연결 4종** — 끝나야 시작 · 시작해야 시작 · 끝나야 끝남 · 시작해야 끝남. 고르면 "‘A’가 끝나야 ‘B’를 시작할 수 있습니다"처럼 실제 이름으로 된 문장이 보이고, 흐름도의 선도 시작(왼쪽 끝)·종료(오른쪽 끝) 자리에 붙습니다.
- **엑셀 WBS** — 번호·업무·담당·날짜 열과 단계 색으로 칠한 일정 칸을 `.xlsx` 한 장으로 내보냅니다. CSV 도 됩니다.
- **그림 복사·저장** — 일정표와 흐름도(단계 이름 포함)를 PNG 로 저장하거나 복사해 PPT·메신저에 바로 붙여넣습니다.
- **템플릿 편집** — 내장 템플릿 5종으로 시작하고, 점검 화면에서 표준 항목(조건·요령·산출물까지)을 직접 고칩니다. 지금 프로젝트를 템플릿으로 저장하면 **보관함**에 남아 다음 프로젝트에 바로 보이고, 프로젝트 고유 활동을 표준 항목으로 올릴 수 있습니다.
- **표준 개정 전파** — 표준이 바뀌면 그 표준에서 나온 프로젝트의 점검 화면이 다른 항목을 알려 주고, 항목별로 받아들입니다. 추가된 항목은 미정으로 들어옵니다.
- **캘린더** — 주간 근무 패턴과 휴일. 한국 공휴일(대체공휴일 포함)을 한 번에 넣습니다.
- **기준 계획** — 지금 계획을 얼려 두고, 그 뒤에 무엇이 얼마나 밀렸는지(추가·빠짐까지) 견줍니다. 날짜가 아니라 입력을 얼려 매번 다시 계산합니다.
- **실적** — 활동에 착수·종료 실적 두 날짜를 적으면 계획을 덮습니다. 늦게 시작한 만큼 후행이 밀리고, 끝난 활동은 임계경로에서 빠집니다. 진척률·공수·타임시트는 없습니다. 템플릿으로 저장할 때 실제 걸린 날수를 기본 소요로 쓸 수 있습니다.
- **현황판** — 폴더를 지정하거나 파일을 여러 개 골라 프로젝트 여러 개를 한 표에 놓습니다(종료 예정 · 기준 대비 · 미정 · 지연 · 게이트 미충족 · 다음 착수 기한). 읽기만 하고, 행을 누르면 그 파일을 엽니다 — 1 파일 = 1 프로젝트는 그대로입니다. 못 읽는 파일도 한 줄로 보입니다.

<img src=".github/screenshots/gantt.png" alt="일정표 — 단계별 색 막대, 오늘 선, 여유일과 실적 표시" width="860">

## 에이전트와 함께 쓰기

프로젝트 하나가 JSON 파일 하나라서, Claude Code 같은 코딩 에이전트가 기획서를 읽고 초안을 만들거나 회의록으로 실적을 갱신할 수 있습니다.
배포 zip 의 `agent\` 폴더에 에이전트가 읽는 가이드(스킬)가, `cli\` 에 명령줄 도구 `cairn` 이 들어 있습니다(Node 18+ 필요).

```powershell
cli\cairn new --template equipment-intro --name "라인3 검사기" --start 2026-10-05 --out 라인3.cairn
cli\cairn set 라인3.cairn customs --na "국내 조달"       # 해당없음엔 사유가 필수 — 없으면 거절
cli\cairn show 라인3.cairn                               # 일정·여유·임계경로·미정 목록
```

원칙은 하나입니다 — **에이전트는 초안을 만들고, 결정은 사람이 합니다.** 근거 없는 항목은 미정으로 남깁니다.
앱이 그 파일을 열어 두고 있어도 괜찮습니다. 바깥에서 바뀐 것을 알아채고, 저장 안 된 편집이 있으면 어느 쪽을 남길지 묻습니다.
자세한 것은 [`agent/README.md`](./agent/README.md).

## 개발

```powershell
cd src
npm install
npm run dev        # 브라우저에서 실행
npm run test       # 단위 테스트
npm run build      # 타입 체크 + 빌드
npm run build:cli  # 명령줄 도구 → dist-cli/cairn.mjs
```

## 라이선스

MIT © 2026 slnu21

---

<div align="center">

## English

# Cairn

A planning tool that manages a project as a **work framework**, not a to-do list

[**Try it in your browser (beta, Korean UI)**](https://cairn.ondolworks.com) · [**Download (GitHub Releases)**](https://github.com/slnu21/Cairn/releases/latest) · Windows 10/11 · offline · MIT

<img src=".github/screenshots/checklist.png" alt="Checklist view — of 13 standard items, the one left undecided ('safety review') stays pinned at the top" width="860">

</div>

## Why

Projects usually fail not because the hard parts were hard, but because **something obvious went unowned**. A machine gets installed with no safety review; a six-week quotation lead time surfaces the week the contract is due.

Existing tools miss this. Schedulers only track what you entered; checklists know nothing about dates or dependencies. "What this kind of project always requires" lives in one person's head.

Cairn turns that framework into data. A template knows the phases, activities, deliverables and gate criteria; a project is an instance of that template. So **the tool knows what is missing, not you.**

One rule carries the product: every template item must be explicitly **adopted** or marked **not applicable, with a reason**. Anything undecided stays visible as **undecided** instead of quietly disappearing.

## Getting started

Download a zip from [Releases](https://github.com/slnu21/Cairn/releases), unpack it, run `Cairn.exe`. No installation.

- Windows 10 (1803+) / 11 · Microsoft Edge WebView2 runtime (bundled with Windows 11)
- One project file (`.cairn`) holds everything. No server, no account.
- Fully offline.
- Every save rotates the previous contents into `.bak1`–`.bak3`.

*(An MSIX installer ships with v1.0.)*

## Features

- **Time-anchored dependency map** — activities placed on a date axis, linked by predecessor/successor edges.
- **Checklist** — applied / not applicable / undecided, counted against the template's standard items.
- **Backward scheduling** — the latest start date for every activity, derived from the deadline.
- **Float** — how much slip each activity can absorb (working days); the critical path is called out.
- **Gates** — unmet criteria never block progress; they stay visible until they are met.
- **Four link types** — finish-to-start, start-to-start, finish-to-finish, start-to-finish, each explained with a sentence using the real activity names; flow-map edges attach at the start (left) or finish (right) end accordingly.
- **Excel WBS** — export numbered tasks, owners and dates with phase-colored schedule cells as a single `.xlsx`. CSV too.
- **Copy / save images** — the Gantt and the flow map (with phase names) as PNG, or straight to the clipboard for slides and chat.
- **Template editing** — start from five built-in templates, then edit standard items (condition, guidance, deliverables) in the checklist view. Saving a project as a template keeps it in a **library** that the new-project dialog always shows; project-specific activities can be promoted to standard items.
- **Standard propagation** — when a template changes, projects made from it see the differences in the checklist view and accept them item by item. Added items arrive undecided.
- **Calendar** — weekly pattern and holidays, with Korean public holidays (substitute days included) one click away.
- **Baseline** — freeze the current plan and compare against it: what slipped, by how many working days, what was added, what dropped out. Inputs are frozen, not dates, so the comparison is recomputed the same way every time.
- **Actuals** — two dates per activity, actual start and actual finish, override the plan: successors move with reality and finished activities leave the critical path. No percent-complete, no timesheets. Saving a template can take measured durations as defaults.
- **Board** — point at a folder or pick several files and see every project in one table (finish, vs. baseline, undecided, late, unmet gates, next latest start). Read-only: click a row to open that file — one file is still one project. Files that cannot be read show up as a row, not as a silent gap.

<img src=".github/screenshots/gantt.png" alt="Gantt view — phase-colored bars, today line, float and actuals" width="860">

## Using it with an AI agent

One project is one JSON file, so a coding agent (Claude Code and the like) can draft a project from a brief or update actuals from meeting notes.
The release zip ships the guide the agent reads in `agent\` (a Claude Code skill) and a command-line tool `cairn` in `cli\` (Node 18+).

```powershell
cli\cairn new --template equipment-intro --name "Line 3 inspector" --start 2026-10-05 --out line3.cairn
cli\cairn set line3.cairn customs --na "domestic sourcing"   # N/A needs a reason — refused otherwise
cli\cairn show line3.cairn                                    # schedule, float, critical path, undecided items
```

One principle: **the agent drafts, the human decides.** Items without grounds stay undecided.
The app may keep the file open: it notices outside changes and, if it has unsaved edits, asks which side to keep.
Details in [`agent/README.md`](./agent/README.md).

## Development

```powershell
cd src
npm install
npm run dev        # run in a browser
npm run test       # unit tests
npm run build      # typecheck + build
npm run build:cli  # command-line tool → dist-cli/cairn.mjs
```

## License

MIT © 2026 slnu21

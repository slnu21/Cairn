<div align="center">

# Cairn

프로젝트를 할 일 목록이 아니라 **업무 프레임워크**로 관리하는 계획 도구

</div>

## 왜

프로젝트가 실패하는 흔한 이유는 어려운 일을 못 해서가 아니라 **당연히 챙겼어야 할 일을 아무도 안 챙겨서**입니다. 설비를 들여오는데 환경안전 검토를 빠뜨리고, 견적을 받는 데 3주가 걸린다는 걸 계약 직전에 알게 됩니다.

기존 도구는 이걸 못 잡습니다. 일정 도구는 등록한 작업만 관리하고, 체크리스트 도구는 날짜와 선후 관계를 모릅니다. "이 종류의 프로젝트에서 원래 챙겨야 하는 것"은 담당자 머릿속에만 있습니다.

Cairn은 그 프레임워크를 데이터로 만듭니다. 템플릿이 단계·활동·산출물·게이트 조건을 알고 있고, 프로젝트는 그 템플릿의 인스턴스입니다. 그래서 **빠진 것을 사람이 아니라 도구가 압니다.**

핵심 규칙 하나: 템플릿의 모든 항목은 **채택**하거나 **해당없음(사유 필수)**으로 명시해야 합니다. 결정하지 않은 항목은 조용히 사라지지 않고 **미결정**으로 남아 계속 눈에 띕니다.

## 시작하기

[릴리스](https://github.com/slnu21/Cairn/releases)에서 zip을 내려받아 압축을 풀고 `Cairn.exe`를 실행하세요. 설치가 필요 없습니다.

- Windows 10(1803+) / 11 · Microsoft Edge WebView2 런타임(Windows 11 기본 탑재)
- 데이터는 프로젝트 파일 하나(`.cairn`)에 전부 들어갑니다. 서버도 계정도 필요 없습니다.
- 전 과정 오프라인으로 동작합니다.
- 저장할 때마다 `.bak1`~`.bak3`로 이전 내용을 밀어 둡니다.

*(MSIX 설치본은 v1.0에서 제공합니다)*

## 주요 기능

- **시간축 관계 지도** — 가로축이 날짜인 화면에 활동을 놓고 선·후행을 선으로 잇습니다. 흐름과 관계를 한 화면에서 봅니다.
- **누락 점검** — 템플릿 대비 채택 / 해당없음 / 미결정을 집계합니다.
- **역산 일정** — 목표일에서 거꾸로 계산해 활동마다 최종 착수일을 알려줍니다.
- **총여유 표시** — 며칠까지 늦어도 목표일이 유지되는지 보여줍니다. 임계경로는 따로 강조합니다.
- **게이트** — 통과 조건을 다 못 채워도 막지는 않습니다. 대신 미충족 상태가 계속 남습니다.
- **템플릿 편집** — 내장 템플릿 5종으로 시작하고, 점검 화면에서 항목을 직접 더하거나 지웁니다. 지금 프로젝트를 템플릿으로 저장할 수도 있습니다.
- **기준선** — 지금 계획을 얼려 두고, 그 뒤에 무엇이 얼마나 밀렸는지(추가·빠짐까지) 견줍니다. 날짜가 아니라 입력을 얼려 매번 다시 계산합니다.
- **보고용 내보내기** — 흐름 지도까지 담은 요약 한 장 HTML(오프라인 단일 파일) · 흐름 지도 PNG · 인쇄(PDF).

## 개발

```powershell
cd src
npm install
npm run dev        # 브라우저에서 실행
npm run test       # 단위 테스트
npm run build      # 타입 체크 + 빌드
```

## 라이선스

MIT © 2026 slnu21

---

<div align="center">

## English

# Cairn

A planning tool that manages a project as a **work framework**, not a to-do list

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
- **Coverage check** — adopted / not applicable / undecided, counted against the template.
- **Backward scheduling** — the latest start date for every activity, derived from the target date.
- **Total float** — how much slip each activity can absorb; the critical path is called out.
- **Gates** — unmet criteria never block progress; they stay visible until they are met.
- **Template editing** — start from five built-in templates, then add or remove items right in the coverage view; save any project back out as a template.
- **Baseline** — freeze the current plan and compare against it: what slipped, by how many working days, what was added, what dropped out. Inputs are frozen, not dates, so the comparison is recomputed the same way every time.
- **Export** — a single self-contained HTML summary with the flow map inside, the flow map as PNG, and print to PDF.

## Development

```powershell
cd src
npm install
npm run dev        # run in a browser
npm run test       # unit tests
npm run build      # typecheck + build
```

## License

MIT © 2026 slnu21

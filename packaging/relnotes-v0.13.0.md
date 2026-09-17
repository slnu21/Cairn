**"같은 표준으로 여러 프로젝트를 돌린다."** 템플릿을 한 번 쓰고 버리는 뼈대가 아니라 **운영하는 표준**으로 다루는 버전입니다.

## 템플릿 보관함

`파일 ▾ → 템플릿으로 저장`이 이름·설명을 묻고 **보관함**에 넣습니다. 새 프로젝트를 만들 때 "내 템플릿"이 내장 템플릿보다 먼저 보이고, 앱을 껐다 켜도 남습니다. 전에는 저장한 템플릿이 앱을 닫는 순간 사라져 매번 `.cairnt` 파일을 다시 찾아야 했습니다.

- 보관함의 템플릿으로 만든 프로젝트를 다시 템플릿으로 저장하면 **다음 판(v2, v3…)** 이 됩니다.
- 다른 사람에게 건넬 때는 저장 대화상자에서 "파일(.cairnt)로도 내보내기"를 켭니다. 받은 파일은 `템플릿 파일 가져오기`로 보관함에 들어갑니다.
- 카드의 ✕ 로 보관함에서 뺍니다. 이미 만든 프로젝트는 그대로입니다.

## 표준이 바뀌면 프로젝트가 압니다

표준 항목을 고쳐 새 판으로 저장하면, 그 표준에서 나온 프로젝트의 **점검** 탭 위에 배너가 뜹니다 — "표준 *설비 도입 표준* v3과 다른 표준 항목 2건 — 추가 1 · 변경 1 · 빠짐 0". `보기`로 항목별로 받아들이거나 `모두 반영`합니다.

- **추가된 항목은 미정으로 들어옵니다.** 활동을 만들지 않고, 결정은 점검 표에서 합니다. 표준이 필수라고 했다는 이유로 자동 적용하지 않습니다 — 결정하지 않은 것을 결정한 것처럼 적지 않는 것이 이 도구의 첫째 규칙입니다.
- 변경은 이름·단계·요구 수준·조건·요령·산출물 값만 맞추고, 이미 내린 결정(적용/해당없음)은 건드리지 않습니다.
- 빠진 항목은 기준에서 빠지고 활동은 프로젝트 고유 활동으로 남습니다.

## 표준 항목이 더 많은 것을 압니다

점검 탭 `항목 편집`에서 항목마다 적을 수 있습니다.

- **조건** — 조건부 항목이 언제 해당하는지. "해외 조달 시" 처럼. 결정하는 자리(인스펙터)에서 보입니다.
- **요령** — 이 항목을 챙기는 법 한 줄. "검수 기준은 계약 전에 적는다."
- **산출물** — 이 항목에서 나와야 할 것. 새 프로젝트를 만들거나 항목을 적용하면 **활동의 체크리스트로 깔리고**, 템플릿으로 저장할 때 이번 프로젝트에서 실제로 챙긴 체크리스트가 다시 표준으로 올라갑니다.

프로젝트에서 그때그때 추가한 활동이 다음 프로젝트에서도 챙길 일이면, 인스펙터의 **`표준 항목으로 올리기`** 를 누르세요. 템플릿으로 저장할 때 들어갑니다.

## 캘린더 — 한국 공휴일

점검 탭에 **캘린더** 카드가 생겼습니다. 근무 요일을 토글하고 휴일을 더하고, `한국 공휴일 2026·2027 넣기`로 대체공휴일까지 한 번에 넣습니다. **새 프로젝트는 공휴일을 들고 시작합니다**(대화상자에서 끌 수 있습니다).

전 버전까지 휴일 목록은 늘 비어 있어 설·추석 연휴를 근무일로 세었습니다 — 연휴를 낀 일정이 조용히 낙관적이었던 셈입니다. 내장 표는 「관공서의 공휴일에 관한 규정」 기준이며, 임시공휴일·선거일은 정부 고시로 확인하세요. 회사 휴무일은 직접 더합니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재).

## 저장 형식이 **스키마 v5**로 올라갔습니다

v0.12 이하에서 만든 파일은 그대로 열립니다. 반대로 **이 버전에서 저장한 파일은 v0.12 이하에서 열리지 않습니다** — "앱을 업데이트할 것"이라며 거절합니다.

표준 항목의 조건·요령·산출물은 선택 항목이라 형식을 안 올려도 파일은 열렸겠지만, 그러면 옛 버전이 **그 지식을 모른 채 저장해 조용히 지웁니다.** v0.11 때와 같은 판단입니다.

## 검증

`vitest 478개` · `playwright e2e 31개(브라우저 25 · 데스크톱 5 + 1 skip)` · `tsc --noEmit` 0 · `cargo check` 0 · `tauri build` 경고 0

---

## English

**Run one standard across many projects.** Saved templates now live in a **library** that survives restarts and shows first in the new-project dialog; saving again from a project made from a library template produces the next version. Share via `.cairnt` export/import.

**Standard propagation.** When a template changes, projects made from it get a banner in the checklist view listing added / changed / removed standard items, to accept one by one or all at once. Added items arrive **undecided** — never auto-applied.

**Richer standard items.** Each item can carry a condition ("when importing"), guidance, and deliverables; deliverables become the activity checklist and flow back into the template. Promote any project-specific activity to a standard item from the inspector.

**Calendar.** Toggle working days, add holidays, or insert Korean public holidays 2026–2027 (substitute days included). New projects start with them.

**Schema v5.** Files saved by this version do not open in v0.12 or earlier (older files open fine).

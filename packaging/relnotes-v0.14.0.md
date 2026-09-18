**"실제로 언제 시작했고, 언제 끝났나."** 계획을 세우는 도구가 돌아가는 프로젝트를 따라가기 시작하는 버전입니다.

## 실적 — 두 날짜

인스펙터에 **실적** 절이 생겼습니다. 착수 실적과 종료 실적, 날짜 둘뿐입니다. 진척률·공수·타임시트는 넣지 않았습니다.

- **착수 실적을 적으면 그 날 시작한 것으로 계산합니다.** 선행이나 착수 가능일은 더 이상 보지 않습니다 — 그 날 시작한 것은 사실이니까요. 계획보다 늦게 시작했으면 후행이 그만큼 밀리고, 종료 예정이 따라 움직입니다.
- **종료 실적을 적으면 그 날 끝난 것으로 계산합니다.** 후행은 거기서 출발합니다. 끝난 활동은 더 늦을 수 없으니 임계경로에서 빠집니다.
- **적지 않으면 계획대로입니다.** 상태를 `완료`로 바꿔도 종료 날짜를 오늘로 추측해 넣지 않습니다 — 대신 "완료인데 종료 실적이 없다"고 말합니다. 파일의 절반이 "완료를 누른 날"이 되는 것보다 빈 채로 두는 쪽이 정직합니다.
- 실적이 상태를 끌고 갑니다. 착수 실적을 적으면 `예정`이던 활동이 `진행`이 되고, 종료 실적을 적으면 `완료`가 됩니다. `오늘 착수`·`오늘 완료` 버튼으로 한 번에 적습니다.
- 시작한 활동에는 "착수 기한을 넘겼다"는 알림이 없습니다 — 이미 시작했으니까요.

흐름도의 노드는 실적이 있으면 왼쪽 띠가 두 겹으로 보이고, 일정표에는 `· 실적`, 표에는 실적 열이 생깁니다(실적이 하나라도 있을 때만). 시작한 활동을 끌면 착수 실적이, 끝난 활동의 끝을 끌면 종료 실적이 움직입니다.

## 표준이 경험으로 좋아집니다

`템플릿으로 저장`에 **"실적 소요를 기본 소요로"** 가 생겼습니다. 착수·종료 실적이 둘 다 있는 활동은 계획 기간 대신 **실제 걸린 날수**가 템플릿의 기본 소요가 됩니다. 실적이 없는 활동은 계획값 그대로입니다. 기본은 꺼져 있고, 대화상자가 "실적이 있는 활동 N개"를 말해 줍니다.

## 기준 계획 대비

기준 계획에는 실적을 담지 않습니다 — 기준은 계획, 지금은 사실. 그래서 `기준 대비 +N일`이 이제 실제 밀림을 말합니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재).

## 저장 형식이 **스키마 v6**으로 올라갔습니다

v0.13 이하에서 만든 파일은 그대로 열립니다. 반대로 **이 버전에서 저장한 파일은 v0.13 이하에서 열리지 않습니다** — "앱을 업데이트할 것"이라며 거절합니다. 실적은 선택 항목이지만 옛 버전이 모른 채 저장하면 "언제 실제로 끝났나"가 조용히 사라지기 때문입니다.

규칙 전문은 저장소의 `docs/design/decisions/0001-actuals.md`(ADR)에 있습니다.

## 검증

`vitest 493개` · `playwright e2e 32개(브라우저 26 · 데스크톱 5 + 1 skip)` · `tsc --noEmit` 0 · `cargo check` 0 · `tauri build` 경고 0

---

## English

**Actuals.** Two dates per activity — actual start and actual finish — override the plan. An actual start fixes the early start regardless of predecessors or constraints; an actual finish fixes the early finish and successors start from there. Finished activities leave the critical path. Nothing is guessed: marking an activity done does not invent a finish date. Actuals pull status along (start → in progress, finish → done); dragging a started/finished bar moves the actual dates.

**Templates learn.** "Use measured durations" in the save-template dialog takes the real elapsed days of measured activities as the template's defaults.

**Baseline** stays plan-only, so "vs. baseline" now reports real slippage.

**Schema v6.** Files saved by this version do not open in v0.13 or earlier.

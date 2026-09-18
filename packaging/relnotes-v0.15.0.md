**"어느 프로젝트부터 봐야 하나."** 프로젝트 여러 개를 파일 하나씩 열어 보지 않아도 되는 버전입니다.

## 현황판 — 여러 프로젝트를 한 표에

여섯 번째 탭 **현황판 Board** 가 생겼습니다. 폴더를 지정하거나 파일을 여러 개 고르면 프로젝트 파일(`.cairn`)들이 한 표에 놓입니다.

| 열 | 뜻 |
|---|---|
| 프로젝트 | 이름 · 코드 · 담당자 · 진척(완료/전체) · 파일명. 지금 봐야 할 것이 있으면 빨간 점 |
| 종료 예정 | 실적이 있으면 실적을 반영한 값 |
| 기준 대비 | 기준 계획 대비 종료일 밀림(근무일). 기준 계획이 없으면 비어 있음 |
| 미정 | 적용인지 해당없음인지 아직 정하지 않은 표준 항목 |
| 지연 | 착수 기한을 넘긴 활동. 끝났거나 시작한 활동은 세지 않음 |
| 게이트 미충족 | 필수 조건이 남은 게이트 — 오늘 화면과 같은 기준 |
| 다음 착수 기한 | 아직 시작하지 않은 활동 중 가장 이른 착수 기한과 남은 날 |

- **숫자는 그 파일을 열었을 때 오늘 화면이 말하는 숫자와 같습니다.** 파일마다 같은 계산을 돌리고 결과만 모았습니다 — 새 규칙은 없습니다.
- **읽기만 합니다.** 현황판에는 고치는 손잡이가 없습니다. 행을 누르면 그 파일이 열리고 오늘 화면으로 갑니다. 1 파일 = 1 프로젝트는 그대로입니다.
- **기본 정렬은 급한 순**(지연 → 게이트 → 미정 → 착수 기한이 가까운 것). 열 머리를 누르면 그 열로 정렬하고, 다시 누르면 뒤집힙니다.
- **못 읽는 파일도 한 줄로 보입니다.** 깨졌거나 더 새 버전이거나 권한이 없으면 그 이유가 그 자리에 적힙니다. 하나 때문에 나머지가 사라지지 않습니다.
- 읽는 곳(폴더 또는 파일 목록)을 기억합니다. 다음에 현황판을 열면 같은 곳을 다시 읽고, `다시 읽기`로 언제든 새로 읽습니다.
- 폴더 지정은 **폴더 바로 아래**의 `.cairn` 파일만 읽습니다. 하위 폴더는 들어가지 않고, `.bak` 백업은 알아서 빠집니다.

브라우저 모드에서는 폴더 대신 파일을 여러 개 고릅니다.

## 그 밖에

- 브라우저 모드에서 파일 선택기로 고른 파일을 같은 세션 안에서 `최근` 으로 다시 열 수 있습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재).

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 와 파일이 서로 열립니다. 현황판은 파일을 읽기만 하므로 저장 형식이 바뀌지 않았습니다.

## 검증

`vitest 520개` · `playwright e2e 34개(브라우저 27 · 데스크톱 6 + 1 skip)` · `tsc --noEmit` 0 · `cargo check` 0 · `tauri build` 경고 0

---

## English

**Board.** A sixth tab shows several project files in one table: finish date, slip vs. baseline, undecided items, late activities, unmet gates and the next latest-start date — each computed exactly as that file's own Today view would. Point at a folder (desktop) or pick several files (browser too). Read-only: click a row to open the file; one file is still one project. Files that cannot be read appear as a row with the reason instead of vanishing. Default order is by urgency; click a column header to sort. The last folder or file list is remembered.

**Schema stays v6.** Files are interchangeable with v0.14.

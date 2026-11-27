**"정보가 너무 많고, 고르는 칸이 너무 많고, 순서를 넣기가 번거롭다."** 실제로 써 보며 막힌 곳을 고친 버전입니다. 화면을 덜어내고, 색으로 나누고, Enter 로 잇습니다.

## 순서대로 넣기가 쉬워졌습니다

- **이어 넣기** — 활동을 고르고 오른쪽 끝의 **⊕**(또는 `Shift+N`)를 누르면 오른쪽에 입력 칸이 열립니다. 이름을 쓰고 `Enter` 하면 그 뒤에 이어지는 다음 줄, `Shift+Enter` 는 나란히 시작하는 줄입니다. 기간은 숫자 하나와 "달력" 켜기/끄기. `Ctrl+Enter` 로 한 번에 넣고, `Ctrl+Z` 한 번이면 통째로 돌아갑니다. 익혀야 할 문법은 없습니다.
- **끌어서 잇기** — ⊕ 를 끌어 다른 활동에 놓으면 연결됩니다.
- **잇기 모드 `C`** — 켜고 활동을 A → B → C 차례로 누르면 그 순서로 이어집니다. `Shift+클릭`은 직전 활동에서 나란히 갈라지고, `Esc` 로 끝냅니다.
- **연결 고르기** — 긴 목록에서 눈으로 찾던 것을 검색 칸으로 바꿨습니다. 이름 일부나 **초성**(`ㄱㅈ` → 견적…)으로 찾고, 날짜가 가까운 활동이 위에 옵니다. 관계가 기본(끝나면 시작, 간격 0)이면 아무 표시도 붙지 않고, 다를 때만 `같이 시작 +2일` 같은 칩이 붙습니다.

## 화면이 가벼워졌습니다

- **탭은 셋** — 오늘 · 계획 · 점검. 흐름도 · 일정표 · 표는 계획 탭 안에서 바꿉니다.
- **머리는 두 줄** — 새 프로젝트 · 열기 · 저장 · 기준 계획 · 템플릿 · 엑셀용 표 · 현황판 · 최근 파일은 오른쪽 위 **⋯** 메뉴로 모았습니다. 저장 버튼 대신 `✓ 저장됨` / `● 저장 안 됨`(누르면 저장)이 보입니다.
- **인스펙터는 영역별로** — 단계 색 머리 → 앱이 계산한 일정(회청 칸, 고칠 수 없음) → **내가 정하는 것**(기간 · 상태 · 담당자) → 연결 → 접힌 줄(날짜 제약 · 업체 · 실적 · 산출물 · 파일 · 메모 · 단계/종류). 접힌 줄에 값이 있으면 그 값이 진하게 보입니다. 드롭다운은 없습니다.
- **점검은 결정할 것 먼저** — 미정 항목이 위에 카드로 모입니다. 해당없음을 누르면 그 자리에 사유 칸이 열리고, 사유를 적어야 확정됩니다. 결정된 항목은 단계별로 접힙니다.
- **새 프로젝트** — 이름 · 착수일 · 템플릿만 고르고, 코드 · 담당자 · 공휴일은 `더 보기` 안에 있습니다.

## 색이 뜻을 갖습니다

색마다 한 가지 역할만 맡깁니다. **청록**은 내가 누르거나 쓰는 곳, **빨강**은 결정해야 할 곳(미정 · 지연 · 임계경로), **호박색**은 비어 있거나 기본값과 다른 곳, **초록**은 끝났거나 적용된 것, **회청 칸**은 앱이 계산한 값입니다. 단계 색은 단계 구분에만 씁니다.

## 흐름도

- `Ctrl+휠`(트랙패드 핀치)로 확대 · 축소 — 마우스 아래 날짜가 제자리에 머뭅니다.
- 빈 곳을 잡고 끌면 화면이 움직입니다.
- 축소해도 단계 띠가 빈 곳 없이 끝까지 이어집니다.
- `Ctrl+K` — 활동 이름(초성 포함)으로 찾아가기와 명령. 계획 탭에서 `N` 새 활동, `L` 연결 찾기, `Ctrl+S` 저장.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 ~ v0.16 과 파일이 서로 열립니다.

---

## English

**"Too much on screen, too many pickers, and entering a sequence is tedious."** This release fixes what got in the way in real use.

**Entering sequences.** Select an activity and press the **⊕** at its right end (or `Shift+N`): type a name and press `Enter` for the next step, `Shift+Enter` for a parallel one; duration is a number plus a "calendar days" toggle. `Ctrl+Enter` adds them all as one edit, undone with a single `Ctrl+Z`. Drag the ⊕ onto another activity to link it, or press `C` for connect mode and click activities in order (`Shift+click` branches). The link picker is now a search box — partial names or Korean initial consonants, nearest dates first — and the default relation (finish-to-start, no lag) shows no badge at all.

**A lighter screen.** Three tabs: Today · Plan (flow / Gantt / table inside) · Checklist. The header is two rows; file actions, baseline, templates, CSV, the board and recent files live in the **⋯** menu, and a save status replaces the save button. The inspector is split into calculated schedule, what you decide (duration, status, owner), links and collapsed sections that show their value when set — no dropdowns. The checklist puts undecided items first as cards; N/A still requires a reason, entered in place.

**Colors with one meaning each** — teal for what you operate, red for decisions and delays, amber for empty or non-default, green for done, slate panels for calculated values; phase colors only mark phases.

**Flow map.** `Ctrl+wheel` zooms around the pointer, drag the background to pan, phase lanes fill the view when zoomed out, `Ctrl+K` finds activities and commands.

**Schema stays v6.** Files are interchangeable with v0.14–v0.16.

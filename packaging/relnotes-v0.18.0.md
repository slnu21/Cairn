**닫아도 사라지지 않고, 파일로 바로 열리고, 짧은 활동도 이름이 보입니다.** Microsoft Store 판(v1.0)을 내기 전에 데스크톱에서 먼저 막아야 할 것과, v0.17 에서 남겨 둔 흐름도·일정표의 불편을 고친 버전입니다.

## 데스크톱

- **닫을 때 묻습니다** — 한 번도 저장하지 않은 프로젝트(새로 만들었거나 예시를 고친 것)는 창을 닫으면 "저장하고 닫기 / 취소 / 저장하지 않고 닫기"를 묻습니다. 전에는 아무 말 없이 사라졌습니다. 저장한 적 있는 파일은 묻지 않고, 자동 저장(2초)을 기다리지 못한 마지막 편집까지 저장한 뒤 닫습니다. 바깥에서 바뀐 파일과 겹쳐 저장을 멈춘 상태라면 먼저 어느 쪽을 남길지 정하게 합니다.
- **파일로 바로 열기** — `.cairn` 파일을 `Cairn.exe` 로 열면(탐색기의 "연결 프로그램", 바로 가기에 끌어 놓기 등) 예시 대신 그 파일이 열립니다. 템플릿 파일(`.cairnt`)은 보관함에 넣고 새 프로젝트 창을 그 템플릿으로 엽니다. 포터블 zip 은 파일 연결을 등록하지 않습니다 — 더블클릭으로 열리게 하려면 "연결 프로그램 → 항상 이 앱 사용"으로 한 번 지정하세요(Store 판은 설치할 때 등록됩니다).

## 흐름도 · 일정표

- **짧은 활동도 이름이 다 보입니다** — 노드에 안 들어가는 이름은 노드 오른쪽 바깥에 씁니다. 같은 줄의 다음 활동이 이름을 덮지 않게 자리를 잡고, ⊕ 손잡이도 이름 뒤로 갑니다.
- **일정표에서도 `Ctrl+휠` 확대·축소와 빈 곳 끌어 밀기** — 흐름도와 같습니다. 끌지 않고 누르면 그 줄을 고릅니다.
- **월 · 주 · 일 단추** — 누르면 보던 곳의 가운데 날짜가 그 자리에 머뭅니다. 전에는 왼쪽 끝으로 튀었습니다.
- 조작 색(청록)이 단계 색과 적록 색각 이상에서도 구별되는지 확인했습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 ~ v0.17 과 파일이 서로 열립니다.

---

## English

**Nothing lost on close, files open directly, short activities show their names.** Groundwork for the Microsoft Store edition (v1.0) plus the flow/Gantt rough edges left from v0.17.

**Desktop.** Closing the window with a never-saved project (a new one, or the edited example) now asks *Save and close / Cancel / Close without saving* — it used to vanish silently. Files that have a path are saved, including the last edit still waiting for autosave, and the window closes without a prompt. If saving is paused because the file changed outside the app, you are asked to resolve that first. Opening a `.cairn` file with `Cairn.exe` (Open with, drag onto a shortcut) loads that file instead of the example; a `.cairnt` template goes into your library and opens the new-project dialog with it. The portable zip does not register file associations — choose *Open with → Always use this app* once (the Store edition registers them on install).

**Flow map and Gantt.** Names that do not fit a short node are written outside it, to the right, with room reserved so the next node on the row never covers them; the ⊕ handle moves past the label. The Gantt view now supports `Ctrl+wheel` zoom and background drag-to-pan like the flow map (a click without dragging still selects the row). The Month / Week / Day buttons keep the date at the center of the view in place. The teal action color was checked against the phase colors for red-green color-vision deficiency.

**Schema stays v6.** Files are interchangeable with v0.14–v0.17.

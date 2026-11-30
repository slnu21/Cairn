**엑셀 WBS 로 내보내고, 연결이 무엇을 막는지 말로 보이고, 일정 칸이 날짜와 정확히 맞습니다.** 사용자가 남긴 이슈 네 건(#1~#4)을 처리한 버전입니다.

## 엑셀 WBS (xlsx)

- **⋯ 메뉴 → 엑셀 WBS (xlsx)** — 실무에서 흔히 쓰는 WBS 모양 한 장입니다. 왼쪽에 WBS 번호(단계.순번) · 업무 · 담당자 · 업체 · 결정 · 상태 · 시작 · 종료 · 기간 · 여유일 · 임계경로 · 실적, 오른쪽에 날짜 칸을 **단계 색으로 칠한** 일정표가 붙습니다.
- 13주 이하면 일 단위(주말·휴일 회색), 넘으면 주 단위로 칠합니다. 미정 항목은 옅은 빨강, 마일스톤은 ◆, 오늘 칸은 빨강, 임계경로 활동은 굵게 표시합니다.
- 날짜는 엑셀 날짜로 들어가 정렬·필터가 되고, 왼쪽 두 열과 머리 세 줄이 고정됩니다. 값은 표 탭·CSV 와 같습니다.

## 연결 유형이 분명해졌습니다

- **이름** — `끝나야 시작` · `시작해야 시작` · `끝나야 끝남` · `시작해야 끝남`. 앞말이 앞 활동, 뒷말이 뒤 활동입니다. 전의 `같이 시작`·`같이 끝남`은 동시에 한다는 뜻으로 읽혔지만, 실제로는 "앞 활동이 시작해야 뒤 활동도 시작할 수 있다"(뒤는 더 늦어도 됨)는 뜻이었습니다.
- **문장** — 관계를 고르면 "‘현장 현황 조사’가 시작하고 5일 뒤에야 ‘검사 요구사항 정의’를 시작할 수 있습니다"처럼 실제 활동 이름으로 된 문장과, 그 유형을 언제 쓰는지 한 줄이 보입니다.
- **선** — 흐름도의 선이 유형대로 붙습니다. `시작해야 시작`은 두 활동의 왼쪽 끝끼리, `끝나야 끝남`은 오른쪽 끝끼리 잇습니다. 전에는 유형과 상관없이 끝 → 시작으로 그려 겹쳐 진행하는 활동이 한 바퀴 도는 선으로 보였습니다.
- `시작해야 끝남`은 실무에서 거의 쓰지 않아 새로 고르는 목록에서 뺐습니다. 이미 그렇게 이은 연결은 그대로 보이고 바꿀 수 있습니다.

## 시작일

- 머리의 `착수일`이 **`시작일`**이 됐습니다. 계약·공식 착수 전에 PoC·사전 테스트가 있으면 그 첫날을 시작일로 두고, 계약·착수는 **마일스톤**으로 넣으세요(계약일이 정해져 있으면 마일스톤에 `착수 가능일`을 주세요 — 그 날보다 앞당겨지지 않습니다). 활동의 `착수 기한`·`착수 실적`은 그대로입니다.

## 흐름도 · 일정표

- **폭이 날짜와 정확히 맞습니다** — 짧은 활동에 깔려 있던 최소 폭을 없앴습니다. 같은 날 끝나는 활동은 같은 자리에서 끝나고, 배율을 줄이면 짧은 활동도 함께 줄어듭니다. 이름이 안 들어가면 바깥에 씁니다.
- 좁은 노드도 이름까지 눌러 고를 수 있고, 선택 표시가 이름까지 감쌉니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 ~ v0.18 과 파일이 서로 열립니다.

---

## English

**Export an Excel WBS, read what each link actually constrains, and see bars that match their dates.** This release addresses four user-reported issues (#1–#4).

**Excel WBS (xlsx).** *⋯ → Excel WBS (xlsx)* produces the familiar WBS sheet: WBS number (phase.seq), task, owner, vendor, decision, status, start, finish, duration, float, critical path and actuals on the left, and **phase-colored schedule cells** on the right — daily (weekends and holidays grey) for projects up to 13 weeks, weekly beyond that. Undecided items are light red, milestones are ◆, today's column is red, critical activities are bold. Dates are real Excel dates; the first two columns and three header rows are frozen. Values match the table view and CSV.

**Link types.** Renamed to *finish → start*, *start → start*, *finish → finish*, *start → finish* in the form "the predecessor must ___ before the successor can ___". The old Korean names for SS/FF read as "simultaneous", which they are not. Choosing a link now shows a sentence with the real activity names (e.g. "B can start 5 days after A starts") and a one-line note on when to use that type. Flow-map edges attach where the constraint applies — SS between the left (start) ends, FF between the right (finish) ends — instead of always end-to-start. Start-to-finish is no longer offered for new links (existing ones stay editable).

**Start date.** The project header's *착수일* (kickoff) is now *시작일* (start date). Put PoC or pre-tests before the contract and model the contract/kickoff as a milestone.

**Flow map and Gantt.** The minimum width for short activities is gone: activities that finish on the same day end at the same x, and short ones shrink with the zoom. Names that do not fit are written outside, and the click target and selection cover the name.

**Schema stays v6.** Files are interchangeable with v0.14–v0.18.

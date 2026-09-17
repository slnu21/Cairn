**"화면의 말이 회의에서 쓰는 말이 됐습니다."** 기능보다 말을 고친 버전입니다 — 그리고 입력칸이 손에 붙게 다듬었습니다.

## 용어가 바뀌었습니다

저장된 파일은 그대로이고 **화면에 보이는 이름만** 바뀌었습니다. v0.11 파일을 열면 그대로 열립니다.

| 전 | 후 | | 전 | 후 |
|---|---|---|---|---|
| 채택 / 미결정 | **적용 / 미정** | | 흐름 지도 | **흐름도** |
| 템플릿 항목 | **표준 항목** | | 타임라인 | **일정표** (Gantt) |
| 기준선 | **기준 계획** | | 점검 Coverage | **점검** (Checklist) |
| 총여유 | **여유일** | | 구분 | **요구 수준** (필수·권장·조건부) |
| 최종 착수 | **착수 기한** | | 시작일 / 종료 | **착수일 / 종료 예정** |
| 목표일 | **완료 기한** | | 담당 / 수행 업체 | **담당자 / 업체** |
| 착수 제약 | **착수 가능일** | | 상태 대기·진행 중·막힘 | **예정·진행·보류** |
| 종류 "작업" | **일반** | | 표의 ES/EF/LS/LF | **빠른 착수 · 빠른 종료 · 늦은 착수 · 늦은 종료** (약어 병기) |

`임계경로`는 그대로 두고, 헤더·범례·표 머리에 마우스를 올리면 **"하루 늦으면 종료일이 하루 밀리는 경로"** 라고 설명합니다. `해당없음`도 그대로입니다 — "원래 해당 안 되는 것"과 "이번엔 안 하기로 한 것"을 한 말로 뭉뚱그리지 않으려고요.

같은 것을 화면과 종이에서 다르게 부르던 것도 잡았습니다. 상태가 화면에서는 `대기`, 요약에서는 `예정`이었습니다.

## 입력이 손에 붙습니다

- **이름 칸을 비울 수 있습니다.** 전에는 전체 선택 후 Backspace 를 누르면 "이름은 비울 수 없다"며 튕겨 나가, 이름을 통째로 다시 쓸 수 없었습니다. 이제 이름·기간·간격은 **Enter 나 다른 칸으로 옮길 때 한 번에** 반영되고, 빈 채로 두면 원래대로 돌아옵니다. Esc 는 적던 것을 버립니다.
- **`+ 활동 추가`는 고른 활동의 뒤에 이어 붙습니다.** 새 활동이 착수일에 홀로 생겨 선행을 따로 골라야 했던 것이, 이제 선택한 활동의 후행(FS)으로 붙고 이름 칸에 바로 커서가 갑니다.
- **선행/후행 고르기가 단계별로 묶이고 착수일이 보입니다.** 관계 유형은 `FS` 대신 `FS · 끝나면 시작`으로 읽힙니다.
- **담당자·업체 칸에 자동완성.** 이 파일에 이미 적힌 이름을 후보로 냅니다.
- **삭제는 패널 안에서 묻습니다.** 연결 몇 건, 통과 조건 몇 건이 함께 사라지는지 적고, 되돌리기(Ctrl+Z)가 된다고 말합니다. 삭제 버튼은 이름 밑에서 패널 맨 아래로 내려갔습니다.
- 점검 표의 `해당없음` 사유는 좁은 결정 칸이 아니라 **사유 열**에 적습니다.

## 프로젝트 이름·코드·담당자

헤더의 프로젝트 이름을 눌러 바로 고칩니다. 옆에 **코드**(예: EQ-2026-014)와 **담당자(PM)** 칸이 생겼고, 새 프로젝트를 만들 때도 적을 수 있습니다. 툴바의 `다른 이름으로 저장`·`템플릿으로 저장`·`예시 열기`는 `파일 ▾` 메뉴로 들어갔습니다.

## 내보내기가 사라졌습니다

`내보내기`(요약 HTML · 흐름도 PNG · 인쇄) 버튼을 **이번 버전에서 뺐습니다.** 화면용 지도를 종이와 그림에 그대로 넣는 구조라 인쇄에서 글자가 4~6px 로 줄고, PNG 에는 단계 이름이 빠집니다. 인쇄용 간트를 따로 그린 뒤에 다시 넣겠습니다. 코드와 테스트는 그대로 두었습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재).

## 저장 형식

**스키마 v4 그대로**입니다. v0.11 과 파일이 서로 열립니다. (v0.10 이하에서는 v0.11 부터 열리지 않습니다.)

## 검증

`vitest 447개` · `playwright e2e 25개(브라우저 20 · 데스크톱 5)` · `tsc --noEmit` 0 · `cargo check` 0 · `tauri build` 경고 0

---

## English

**Words first.** The UI now speaks the language of a Korean project meeting: 적용/해당없음/미정 (applied / not applicable / undecided), 표준 항목 (standard item), 기준 계획 (baseline), 여유일 (float), 착수 기한 (latest start), 완료 기한 (deadline), 착수 가능일 (start no earlier than). Stored files are unchanged (schema v4).

**Forms.** Name and number fields now commit on Enter/blur; an emptied name reverts instead of bouncing with an error. `+ Add activity` links the new activity after the selected one (FS) and focuses its name. Predecessor pickers are grouped by phase with start dates. Owner/vendor fields autocomplete from the file. Delete asks inline, not via a native dialog.

**Project header.** Project name, code and PM are editable in place; new-project dialog takes code and PM. Secondary file actions moved under a `파일 ▾` menu.

**Export is hidden in this release.** The on-screen map does not survive paper (4–6 px text in print, no phase names in PNG). It returns once a print-oriented Gantt exists. Code and tests remain.

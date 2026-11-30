**일정표·흐름도를 그림으로 저장하거나 복사해서 바로 붙여넣고, 표·엑셀·CSV 가 단계 → 날짜 순으로 나옵니다.** Ctrl+휠 확대가 굴린 만큼 반응합니다.

## 그림 내보내기

- **⋯ 메뉴 → 일정표 그림 복사 / 저장 (PNG)** — 보고서·PPT·메신저에 붙일 한 장입니다. 왼쪽에 WBS 번호 · 단계·활동 · 담당 · 시작 · 종료, 오른쪽에 단계 색 막대가 그려지고 미정은 옅은 빨강, 마일스톤은 ◆, 오늘은 빨간 점선입니다. 화면을 찍는 것이 아니라 엑셀 WBS 와 같은 내용을 종이에 맞춰 그리므로, 지금 보는 탭·배율과 상관없이 같은 그림이 나옵니다.
- **⋯ 메뉴 → 흐름도 그림 복사 / 저장 (PNG)** — 활동과 연결선이 보이는 그림입니다. 왼쪽에 **단계 이름과 진척**이 함께 들어가고, 프로젝트 전체 기간이 한 장(약 2000px, 2배 해상도)에 들어가게 배율을 맞춥니다. 찍고 나면 보던 화면·배율로 돌아옵니다.
- **복사**는 클립보드에 그림으로 들어가 PPT·워드·메신저에 `Ctrl+V` 로 붙습니다. 클립보드를 쓸 수 없는 환경이면 저장을 안내합니다.

## 순서

- **표 탭 · 일정표 · CSV · 엑셀 WBS 의 활동 순서가 "단계 → 시작일 → 종료일"** 입니다. 전에는 일정 계산용 순서를 그대로 보여, CSV 는 단계가 뒤섞이고 단계 안에서도 날짜가 뒤집히곤 했습니다. 시작·종료가 같으면 앞 활동이 먼저 옵니다.

## 흐름도 · 일정표

- **Ctrl+휠 확대·축소가 굴린 만큼 반응합니다** — 고해상도 휠이나 터치패드는 한 번에 여러 이벤트를 보내는데, 전에는 대부분이 버려져 "굴려도 반응이 없을" 때가 있었습니다. 이제 모아서 화면을 그릴 때마다 한 번만 적용합니다.

## 웹판

- [cairn.ondolworks.com](https://cairn.ondolworks.com) 에서도 엑셀 WBS·그림 저장/복사가 됩니다. 모두 브라우저 안에서 만들고 어디로도 보내지 않습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 ~ v0.19 와 파일이 서로 열립니다.

---

## English

**Copy or save the Gantt and the flow map as images, and see tables, Excel and CSV in phase → date order.** Ctrl+wheel zoom now follows the wheel.

**Images.** *⋯ → Copy / Save Gantt image (PNG)* draws a one-page Gantt — WBS number, phase/activity, owner, start, finish and phase-colored bars (undecided in light red, milestones ◆, today as a red dashed line). It is drawn from the same model as the Excel WBS, not captured from the screen, so it looks the same whatever tab or zoom you are on. *⋯ → Copy / Save flow map image (PNG)* now includes the **phase names and progress** on the left and fits the whole project into one image (about 2000 px, 2× resolution); your view and zoom are restored afterwards. *Copy* puts the image on the clipboard for pasting into PowerPoint, Word or a messenger.

**Order.** The table view, Gantt, CSV and Excel WBS now list activities by phase, then start date, then finish date. They used to show the internal scheduling order, which mixed phases in the CSV and could invert dates within a phase.

**Zoom.** High-resolution wheels and touchpads send several wheel events per frame; most of them used to be dropped. They are now accumulated and applied once per frame.

**Web.** Excel WBS and image export/copy work in the web edition too — generated in the browser, never uploaded.

**Schema stays v6.** Files are interchangeable with v0.14–v0.19.

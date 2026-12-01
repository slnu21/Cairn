**활동이 많은 계획에서도 흐름도·일정표를 끌 때 끊기지 않고, ⋯ 메뉴가 파일 · 계획 · 내보내기 세 묶음으로 정리됩니다.**

## 끌기가 빨라졌습니다 (이슈 #6)

- 흐름도·일정표에서 활동을 끌어 옮기거나 기간 손잡이를 끌 때, 날이 바뀔 때마다 멈칫하던 것을 고쳤습니다. 활동 113개 계획에서 한 프레임이 **약 100ms → 17ms** 가 됐습니다.
- 원인은 그리기가 아니라 일정 계산이었습니다. 여유일을 셀 때 두 날짜 사이를 하루씩 세고 있었는데, 이제 주 단위로 한 번에 세고 휴일만 따로 뺍니다. 계산 결과는 전과 같습니다(하루씩 센 값과 1,000개 구간을 견주는 테스트).

## ⋯ 메뉴 정리 (이슈 #5)

- 항목 14개가 세로로 늘어서 있던 것을 **파일 · 계획 · 내보내기** 세 묶음으로 나눴습니다.
- 그림은 한 줄에 단추 둘 — **일정표 그림 [복사] [PNG 저장]**, **흐름도 그림 [복사] [PNG 저장]**.
- 항목 설명은 마우스를 올리면 보입니다. 메뉴 높이가 약 3분의 2로 줄었습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

## 저장 형식

**스키마 v6 그대로입니다.** v0.14 ~ v0.20 과 파일이 서로 열립니다.

---

## English

**Dragging on the flow map and Gantt stays smooth on large plans, and the ⋯ menu is grouped into File · Plan · Export.**

**Faster dragging (#6).** Moving an activity or dragging its duration handle used to stutter every time the date changed. On a 113-activity plan a frame went from about 100 ms to 17 ms. The cost was the schedule, not the drawing: float was counted one day at a time; it is now counted a week at a time with holidays subtracted separately. Results are unchanged (tested against day-by-day counting on 1,000 ranges).

**Tidier menu (#5).** The 14 items are now three groups — File, Plan, Export. Images take one line each with two buttons: *Gantt image [Copy] [Save PNG]*, *Flow map image [Copy] [Save PNG]*. Descriptions show on hover; the menu is about a third shorter.

**Schema stays v6.** Files are interchangeable with v0.14–v0.20.

**내장 템플릿 다섯 종을 뼈대만 남기고 간소화했습니다.** 처음 보고 이해하기 쉽게, 우리 프로젝트에만 있는 일은 직접 더하는 구성입니다.

## 템플릿 간소화

일반적인 표준 절차의 큰 마디만 남겼습니다. 템플릿마다 **단계 4개 · 항목 9~13개**, 처음에 정할 조건부 항목은 0~2개입니다.

| 템플릿 | 항목 | 조건부 |
|---|---|---|
| 설비·장비 도입 | 27 → 13 | 수입 통관 |
| 시스템 구축(SI) | 29 → 11 | 외부 연계 · 데이터 이행 |
| 신제품 개발 | 25 → 13 | 금형 · 인증 시험 |
| 기술 검증(PoC) | 19 → 9 | 외부 솔루션 섭외 |
| 외주 용역 | 25 → 12 | — |

- 잘게 나뉜 일은 한 항목으로 합쳤고, 빠진 일의 챙길 점은 합친 항목의 **요령**에 남겼습니다(예: 현장 조사 → 요구사항 정의, 방폭 인증 → 환경안전 검토).
- 더 필요한 일은 **+ 활동 추가**로 넣고, 계속 쓸 것이면 **표준 항목으로 올리기** · **템플릿으로 저장**으로 내 표준을 만듭니다.
- 처음 열 때 보이는 **예시 프로젝트**도 새 템플릿으로 바뀌었습니다(활동 13개).

## 기존 프로젝트

- 파일 형식(스키마 v6)은 그대로라 그대로 열립니다.
- 옛 템플릿으로 만든 프로젝트는 점검 탭에 **"표준이 바뀌었다"** 가 뜹니다. 무시해도 되고, 받아들여도 해 온 활동은 지워지지 않고 프로젝트 고유 활동으로 남습니다.

## 설치

압축을 풀고 `Cairn.exe`를 실행하세요. Windows 10(1803+)/11 · **Microsoft Edge WebView2 런타임** 필요(Windows 11 기본 탑재). 명령줄 도구(`cli\`)만 Node 18+ 가 필요합니다.

---

## English

**The five built-in templates are now lean skeletons.** Easier to grasp at first sight; add what your project needs yourself.

Each template keeps only the major steps of the common process: **4 phases, 9–13 items**, and at most two conditional items to decide up front (equipment 27 → 13, system integration 29 → 11, new product 25 → 13, PoC 19 → 9, outsourcing 25 → 12). Finer steps were merged, and their advice lives on in the merged item's guidance. Add more with *+ Add activity*, then *Promote to standard item* or *Save as template* to grow your own standard. The example project shown on first launch uses the new template.

**Existing projects** open as before (schema v6). Projects made from an older template show *"the standard has changed"* in the checklist; you can ignore it, and accepting it never deletes activities — they stay as project-specific ones.

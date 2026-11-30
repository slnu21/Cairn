# `.cairn` 파일 포맷 File format (schema v6)

원본은 `src/app/core/doc.ts`. 이 문서는 그 요약이다 — 둘이 다르면 코드가 맞다.
Source of truth is `src/app/core/doc.ts`; this is a digest.

**한 파일 = 한 프로젝트.** 2칸 들여쓰기 JSON, UTF-8, 끝에 개행. 사람이 diff 로 읽을 수 있어야 한다.
One file = one project. 2-space JSON, UTF-8, trailing newline.

## 최상위 Top level

```jsonc
{
  "schemaVersion": 6,          // 반드시 6. 낮으면 앱이 올려 읽고, 높으면 열지 않는다
  "project":    { ... },       // 머리
  "template":   [ ... ],       // 표준 항목 — 커버리지 판정의 기준 (문서가 들고 다닌다)
  "phases":     [ ... ],       // 단계
  "activities": [ ... ],       // 활동
  "links":      [ ... ],       // 선·후행
  "gates":      [ ... ],       // 게이트 통과 조건 (kind:"gate" 인 활동과 1:1)
  "calendars":  [ ... ],       // 근무 캘린더
  "baseline":   { ... }        // 선택. 기준 계획 — 앱에서 잡는다. 손으로 만들지 말 것
}
```

**파생값은 저장하지 않는다.** ES/EF/LS/LF/여유/임계경로/종료 예정일은 파일에 없다 — 열 때마다 계산한다.
`cairn show --json` 이 붙여 주는 `es`·`ef`·`totalFloat` 는 출력일 뿐이며 파일에 쓰면 `validate` 는 통과해도 앱이 무시한다.
Derived values (ES/EF/float/critical path) are never stored.

## `project`

| 필드 | 타입 | 설명 |
|---|---|---|
| `name` | string, 필수 | 프로젝트 이름 |
| `code` | string | 코드 (예: `EQ-2026-014`) |
| `owner` | string | PM |
| `anchor.start` | `YYYY-MM-DD`, 필수 | 프로젝트 시작일(첫 활동의 날 — PoC·사전 테스트 포함). 전방 패스의 기준. 계약·공식 착수는 마일스톤 활동으로 |
| `calendarId` | string, 필수 | `calendars[].id` 중 하나 |
| `templateRef` | `{ id, version }` | 어느 템플릿에서 만들었나. 내장 id: `equipment-intro` · `system-integration` · `new-product` · `poc` · `outsourcing` |

## `template[]` — 표준 항목 Template items

"이 종류의 프로젝트에서 챙겨야 할 것" 하나. 커버리지는 **이 목록 대비** 활동의 결정을 센다.

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string, 유일 | 예: `spec`, `contract` |
| `phaseId` | string | `phases[].id` |
| `name` | string | |
| `requirement` | `required` \| `recommended` \| `conditional` | 필수 / 권장 / 조건부 |
| `condition` | string | 조건부 항목이 **언제** 해당하는지 ("해외 조달 시") |
| `guidance` | string | 챙기는 요령 |
| `deliverables` | string[] | 이 항목에서 나와야 할 산출물. 활동을 만들 때 체크리스트로 깔린다 |

## `phases[]`

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string, 유일 | 관례 `P1`…`P5` |
| `name` | string | |
| `order` | number | 정렬 |
| `color` | string | **다음 5색 중 하나만**: `#2B5FA8` `#B5761E` `#3E9E63` `#8E2547` `#6B4FB0` (색각 이상 검증 통과 조합) |

## `activities[]`

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string, 유일 | 템플릿에서 온 활동은 항목 id 와 같다(`spec`). 직접 추가한 활동은 `A1`, `A2`… |
| `phaseId` | string | `phases[].id` |
| `name` | string | |
| `kind` | `task` \| `milestone` \| `gate` | 마일스톤은 `duration: 0`. **게이트면 `gates[]` 에 짝이 반드시 있다** |
| `adoption` | `adopted` \| `na` \| `undecided` | 적용 / 해당없음 / 미정. **`na` 면 `naReason` 필수** |
| `naReason` | string | 해당없음 사유. 비면 파일이 열리지 않는다 |
| `status` | `todo` \| `doing` \| `blocked` \| `done` | 예정 / 진행 / 보류 / 완료 |
| `duration` | 정수 ≥ 0 | 착수일을 1일째로 세는 **포함** 기간. 5 = 월요일 시작이면 금요일 끝 |
| `basis` | `workdays` \| `calendardays` | 근무일 / 달력일. **업체 제작·배송 같은 외부 리드타임은 `calendardays`** — 주말에도 흐른다 |
| `constraint` | `{ "type": "SNET", "date": "YYYY-MM-DD" }` | 이 날부터 시작 가능 (start no earlier than) |
| `deadline` | `YYYY-MM-DD` | 이 날까지 끝나야 한다. 목표일은 프로젝트가 아니라 **끝나는 활동**에 건다 |
| `actualStart` / `actualFinish` | `YYYY-MM-DD` | 실적. **있으면 계획을 덮는다** — 착수 실적이 있으면 선행·제약을 무시하고 그 날이 ES. 마일스톤은 둘이 같아야 한다 |
| `templateItemId` | string | 어느 표준 항목에서 왔나. 커버리지의 연결고리. 없으면 프로젝트 고유 활동 |
| `owner` | string | 담당자 |
| `party` | string | 외부 수행 주체(업체) |
| `deliverables` | `[{ "name", "done" }]` | 활동 안의 체크리스트. 이름이 곧 식별자(중복 불가). **계층은 여기서 끝** — 하위 작업 없음 |
| `files` | `[{ "path", "label"? }]` | 절대 경로 링크. 내용은 담지 않는다 |
| `notes` | string | |

## `links[]`

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string, 유일 | 관례 `L01`, `L02`… |
| `from` / `to` | 활동 id | 선행 → 후행. 자기 자신 불가, **순환 불가** |
| `type` | `FS` \| `SS` \| `FF` \| `SF` | 대부분 `FS`(끝나야 시작). `SS` 시작해야 시작(겹쳐 진행) · `FF` 끝나야 끝남 · `SF` 시작해야 끝남(거의 안 씀) — 앞말이 선행, 뒷말이 후행 |
| `lag` | 정수 | 근무일. 음수면 선행이 끝나기 전에 시작해도 된다 |

## `gates[]`

```jsonc
{ "activityId": "contract",                       // kind:"gate" 인 활동. 활동 하나에 게이트 하나
  "criteria": [ { "text": "견적 3개사 이상 접수", "required": true, "done": false } ] }
```
조건 `text` 가 곧 식별자(한 게이트 안에서 중복 불가). 조건을 다 못 채워도 일정을 막지는 않는다 — 미충족이 계속 보일 뿐이다.

## `calendars[]`

```jsonc
{ "id": "kr-5day", "weekMask": "1111100", "holidays": ["2026-10-05", "2026-10-06"] }
```
`weekMask` 는 월~일 7자, `1` 이 근무일. `holidays` 는 근무일에서 빼는 날. `cairn new` 는 한국 공휴일(대체공휴일 포함)을 넣어 만든다.

## 검증 규칙 요약 Invariants (`validate` 가 전부 본다)

1. `adoption: "na"` → `naReason` 비어 있지 않음
2. `kind: "gate"` ⇔ `gates[]` 에 `activityId` 가 같은 레코드 하나
3. `kind: "milestone"` → `duration: 0`
4. 모든 `phaseId`·`from`·`to`·`calendarId` 는 실제로 존재 (`templateItemId` 가 없는 항목을 가리키면 열리긴 하되 프로젝트 고유 활동으로 센다)
5. id 는 각 배열 안에서 유일 — 활동·단계·연결·표준 항목·캘린더
6. 날짜는 전부 `YYYY-MM-DD` 문자열. 시각·시간대 없음
7. `actualFinish ≥ actualStart`
8. 산출물 이름·게이트 조건 문장·파일 경로는 한 활동/게이트 안에서 중복 불가
9. 연결에 순환이 있으면 파일은 열리지만 그 활동들은 일정에서 빠진다 — `cairn schedule` 이 `cycles` 로 알려 준다

## 최소 예시 Minimal example

[`example.cairn`](./example.cairn) — 단계 2, 활동 4(게이트 1, 해당없음 1, 마일스톤 1, 달력일 리드타임 1), 연결 2. `cairn validate` 통과.

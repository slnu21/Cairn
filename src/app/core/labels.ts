/**
 * 사용자에게 보이는 이름의 **단일 사전**.
 *
 * 저장 포맷의 값(`adopted` · `todo` · `FS` …)은 영어 식별자이고 바뀌지 않는다. 화면과 내보내기가
 * 그 값을 어떤 말로 부르는지는 전부 여기서 읽는다 — 네 화면과 `core/export` 가 제각기 사전을
 * 들고 있던 동안 상태 라벨이 화면(`대기`)과 종이(`예정`)에서 갈라졌다.
 *
 * **1차 라벨은 한국 실무자가 회의에서 쓰는 말**로 두고, 표준 용어는 `…_HINT` 의 툴팁 문장에
 * 둔다. 근거와 버린 대안: `docs/design/review-2026-09-17-terms-forms.md` §2.
 */

import type { DurationBasis } from "./calendar";
import type { ActivityKind, ActivityStatus, Adoption, LinkType, TemplateRequirement } from "./doc";

/**
 * 표준 항목에 대한 결정. 한국 체크리스트의 관용 삼항 "적용 / 해당없음 / 미정".
 * `채택`은 제안·안건에 쓰는 말이라 항목 앞에서 어색했고, `미결정`보다 `미정`이 회의 용어다.
 */
export const ADOPTION_LABEL: Record<Adoption, string> = {
  adopted: "적용",
  na: "해당없음",
  undecided: "미정",
};

/** 미정 항목에 붙는 알약. 상태 이름이 아니라 **할 일**이다. */
export const DECISION_NEEDED = "결정 필요";

/** `막힘`은 구어라 `보류`로. 화면과 내보내기가 같은 사전을 쓴다. */
export const STATUS_LABEL: Record<ActivityStatus, string> = {
  todo: "예정",
  doing: "진행",
  blocked: "보류",
  done: "완료",
};

/**
 * 활동의 종류. `task` 를 `작업`이라 부르면 "활동" 아래 "작업"이 있어 어느 쪽이 상위어인지
 * 헷갈린다 — 기간을 갖는 보통의 활동은 그냥 `일반`이다.
 */
export const KIND_LABEL: Record<ActivityKind, string> = {
  task: "일반",
  milestone: "마일스톤",
  gate: "게이트",
};

export const KIND_HINT: Record<ActivityKind, string> = {
  task: "기간을 갖는 보통의 활동",
  milestone: "기간 0 — 날짜 하나를 못 박는다",
  gate: "통과 조건을 갖는 승인 관문. 조건을 다 못 채워도 막지는 않는다",
};

/** 관계 유형. 코드(`FS`)만 보이면 뜻을 모르므로 라벨을 늘 함께 보인다. */
export const LINK_TYPE_LABEL: Record<LinkType, string> = {
  FS: "끝나면 시작",
  SS: "같이 시작",
  FF: "같이 끝남",
  SF: "시작하면 끝냄",
};

export const REQUIREMENT_LABEL: Record<TemplateRequirement, string> = {
  required: "필수",
  recommended: "권장",
  conditional: "조건부",
};

export const BASIS_LABEL: Record<DurationBasis, string> = {
  workdays: "근무일",
  calendardays: "달력일",
};

export const BASIS_HINT: Record<DurationBasis, string> = {
  workdays: "주말·휴일을 빼고 센다 — 사내 작업의 기본값",
  calendardays: "주말에도 흐른다 — 업체 제작 같은 외부 리드타임",
};

/**
 * 개념 이름. 문장 안에서 이 말을 쓸 때도 여기서 읽는다 — 헤더는 `착수 기한`인데 문장은
 * `최종 착수일`이면 같은 것을 두 이름으로 부르게 된다.
 */
export const TERM = {
  /** 템플릿이 정의한 "이 종류의 프로젝트에서 챙겨야 할 것" 하나. 프레임워크로 쓸 때의 이름. */
  templateItem: "표준 항목",
  /** 얼려 둔 계획. 실무어는 "당초 계획 대비"지만 다시 잡을 수 있으니 '당초' 대신 '기준'. */
  baseline: "기준 계획",
  baselineHint: "베이스라인 — 그때의 입력을 얼려 두고 볼 때마다 다시 계산합니다",
  /** PMBOK 한국어판은 주공정. 사용자 결정으로 임계경로를 유지하고 툴팁이 설명한다. */
  criticalPath: "임계경로",
  criticalPathHint: "하루 늦으면 종료일이 하루 밀리는 경로",
  /** 총여유(total float). 앱에 자유여유가 없으니 '총'이 정보가 아니다. 단위는 근무일. */
  float: "여유일",
  floatHint: "이만큼 늦어도 종료일이 유지됩니다 (근무일)",
  /** 늦어도 이 날은 시작해야 한다(LS). `최종 착수`는 '마지막'으로 읽혔다. */
  latestStart: "착수 기한",
  /** 이 날까지 끝나야 한다(deadline). 앱은 이 값을 목표가 아니라 제약으로 쓴다. */
  deadline: "완료 기한",
  deadlineHint: "이 날까지 끝나야 합니다. 조이기만 하고 여유를 만들지는 않습니다",
  /** SNET. */
  constraint: "착수 가능일",
  constraintHint: "이 날부터 시작할 수 있습니다. 비우면 제약 없음",
  owner: "담당자",
  party: "업체",
  lag: "간격",
  lagHint: "근무일. +3 = 선행이 끝나고 3일 뒤 착수, −2 = 2일 겹침",
  flowMap: "흐름도",
  finish: "종료 예정",
  start: "착수일",
  /** 실적(v6). 계획이 아니라 실제로 시작·끝난 날. */
  actualStart: "착수 실적",
  actualFinish: "종료 실적",
  actualsHint: "실적이 있으면 계획을 덮습니다 — 착수 실적은 선행·제약을 보지 않고 그 날 시작한 것으로, 종료 실적은 그 날 끝난 것으로 봅니다",
  /** 기준 계획 대비 종료일 변화. 머리·표·현황판이 같은 말을 쓴다. */
  vsBaseline: "기준 대비",
  /** 현황판(v0.15) — 여러 파일을 읽기만 해서 한 표에. */
  board: "현황판",
  boardHint: "여러 프로젝트 파일을 읽기만 해서 한 표에 놓습니다 — 여기서는 고치지 않습니다",
} as const;

/** 일정 표의 네 날짜 열. 약어는 작은 글씨로 병기한다. */
export const SCHEDULE_COLUMN = {
  es: { label: "빠른 착수", code: "ES" },
  ef: { label: "빠른 종료", code: "EF" },
  ls: { label: "늦은 착수", code: "LS" },
  lf: { label: "늦은 종료", code: "LF" },
} as const;

/** 화면 탭. `en` 은 병기용 작은 글씨. */
export const VIEW_LABEL = {
  today: { ko: "오늘", en: "Today" },
  // 흐름도·일정표·표는 같은 계획의 다른 모양이라 한 탭 안에서 바꾼다(2026-11-27)
  plan: { ko: "계획", en: "Plan" },
  flow: { ko: "흐름도", en: "Flow" },
  timeline: { ko: "일정표", en: "Gantt" },
  coverage: { ko: "점검", en: "Checklist" },
  table: { ko: "표", en: "Table" },
  board: { ko: "현황판", en: "Board" },
} as const;

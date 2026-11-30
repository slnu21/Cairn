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

/**
 * 관계 유형. 코드(`FS`)만 보이면 뜻을 모르므로 라벨을 늘 함께 보인다.
 *
 * **"선행이 ~해야 후행을 ~할 수 있다"** 꼴로 앞말은 선행, 뒷말은 후행이다(2026-11-30, 이슈 #4).
 * 예전 `같이 시작`·`같이 끝남` 은 동시에 한다는 말로 읽혔는데, 실제로는 "선행이 시작해야 후행도
 * 시작할 수 있다"(후행은 더 늦어도 된다)는 제약이다 — 이름이 동작과 달랐다.
 */
export const LINK_TYPE_LABEL: Record<LinkType, string> = {
  FS: "끝나야 시작",
  SS: "시작해야 시작",
  FF: "끝나야 끝남",
  SF: "시작해야 끝남",
};

/** 이 유형이 왜 있나 — 고를 때 보이는 한 줄. */
export const LINK_TYPE_HINT: Record<LinkType, string> = {
  FS: "앞 일의 결과물이 있어야 다음 일을 할 수 있을 때. 대부분의 연결이 이것이다",
  SS: "앞 일이 시작돼야 다음 일도 시작할 수 있을 때 — 겹쳐서 진행. 간격으로 '시작하고 며칠 뒤'를 준다",
  FF: "앞 일이 끝나야 다음 일도 끝낼 수 있을 때 — 예: 개발이 끝나야 문서화도 마무리된다",
  SF: "앞 일이 시작돼야 다음 일을 끝낼 수 있을 때 — 교대·인수인계. 거의 쓰지 않는다",
};

/**
 * 연결을 새로 고를 때 보일 유형. `SF` 는 실무에서 거의 안 쓰면서 고르는 사람만 헷갈리게 하므로
 * 숨긴다 — 이미 `SF` 인 연결에서만 보인다(파일은 그대로 열린다).
 */
export function offeredLinkTypes(current: LinkType): LinkType[] {
  const base: LinkType[] = ["FS", "SS", "FF"];
  return current === "SF" ? [...base, "SF"] : base;
}

/** 받침이 있으면 `withFinal`, 없으면 `without`. 모르면(영문 등) `이(가)` 꼴. 닫는 괄호·따옴표는 건너뛴다. */
export function josa(word: string, withFinal: string, without: string): string {
  const trimmed = word.replace(/[\s)\]}"'’”]+$/u, "");
  const last = trimmed.charCodeAt(trimmed.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) return (last - 0xac00) % 28 !== 0 ? withFinal : without;
  const ch = trimmed.slice(-1);
  if (/[013678]/.test(ch)) return withFinal; // 영·일·삼·육·칠·팔
  if (/[2459]/.test(ch)) return without; // 이·사·오·구
  return `${withFinal}(${without})`;
}

/**
 * 연결 하나를 문장으로. 이름만으로는 유형을 알기 어려워 **실제 활동 이름이 든 문장**을 함께 보인다.
 * 예: ‘업체 선정’이 끝나고 3일 뒤에야 ‘구매 품의’를 시작할 수 있습니다.
 */
export function describeLink(fromName: string, toName: string, type: LinkType, lag: number): string {
  const fromStart = type[0] === "S";
  const toStart = type[1] === "S";
  const a = `‘${fromName}’`;
  const b = `‘${toName}’`;
  const n = Math.abs(lag);
  const when =
    lag === 0
      ? fromStart ? "시작해야" : "끝나야"
      : lag > 0
        ? `${fromStart ? "시작하고" : "끝나고"} ${n}일 뒤에야`
        : `${fromStart ? "시작하기" : "끝나기"} ${n}일 전부터`;
  return `${a}${josa(fromName, "이", "가")} ${when} ${b}${josa(toName, "을", "를")} ${toStart ? "시작할" : "끝낼"} 수 있습니다`;
}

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
  /**
   * 프로젝트의 첫날 — 전방 패스의 기준(`project.anchor.start`). 예전 `착수일`(2026-11-30, 이슈 #1):
   * 실무에서 착수는 계약·공식 시작이라, 그 전의 PoC·사전 테스트를 일정에 넣을 자리가 없어 보였다.
   * 계약·착수는 마일스톤으로 둔다. 활동의 `착수 기한`·`착수 실적` 은 그대로(활동 착수는 자연스러운 말).
   */
  start: "시작일",
  startHint: "프로젝트의 첫 활동이 시작하는 날 — PoC·사전 테스트가 있으면 그 날. 계약·공식 착수는 마일스톤으로 둡니다. 바꾸면 일정 전체가 다시 계산됩니다",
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

/**
 * 화면 색·치수 토큰. 두 군데에서 같은 색을 손으로 적으면 언젠가 갈라진다.
 *
 * 단계 색은 문서(`Phase.color`)에 있고 여기 없다 — 프로젝트마다 다를 수 있기 때문이다.
 * 여기 있는 것은 상태와 바탕에 대한 색이다.
 */

export const T = {
  paper: "#EDF0F3",
  surface: "#FFFFFF",
  surfaceAlt: "#F6F8FA",
  rule: "#D4DAE1",
  ruleSoft: "#E7EBEF",
  ruleFaint: "#EFF2F5",
  ink: "#111A23",
  ink2: "#4C5A67",
  ink3: "#7F8D9B",
  /** 임계경로·지연·미결정. 이 앱에서 빨강은 "지금 눈이 가야 할 곳"이다. */
  critical: "#B3402F",
  warn: "#8F620A",
  ok: "#2E7D51",
  edge: "#8C99A6",
  ghost: "#B9C3CC",

  // ── 역할 색 (2026-11-27 검토안 2장 "색 언어") ──────────────────────────────
  // 색 하나에 뜻 하나. 단계 1의 파랑(#2B5FA8)은 **단계에만** 쓴다 — 예전에는 선택·버튼·적용에도 박혀
  // 있어 화면 전체가 한 색으로 읽혔다. `theme.test.ts` 가 view 에 그 값이 다시 박히는 것을 막는다.

  /** 청록 — 내가 조작하는 곳: 포커스, 선택한 활동, 주 버튼, 링크, ⊕ 손잡이, 현재 탭. */
  act: "#0B7285",
  actBg: "#E2F2F4",
  actLine: "#8CC6CE",
  /** 빨강 바탕 — `critical` 과 짝. 미정·지연 카드와 알림. */
  criticalBg: "#FBECE8",
  criticalLine: "#E8C2BA",
  /** 호박 바탕 — 비어 있음·기본값과 다름·해당없음 사유. 막지는 않는다. */
  warnBg: "#FFF3D4",
  warnLine: "#E6C66E",
  /** 초록 바탕 — 완료·적용·저장됨. */
  okBg: "#E5F3EA",
  okLine: "#A9D3B7",
  /** 회청 — 앱이 계산한 값(직접 고칠 수 없음). 입력 칸과 모양이 달라야 어디를 고칠지 헷갈리지 않는다. */
  calc: "#3D4E63",
  calcBg: "#EAEFF6",
  calcLine: "#C9D3E0",
  /** 진한 바탕 위 글자. */
  onStrong: "#FFFFFF",
} as const;

/** 입력 칸 — 흰 바탕 + 테두리. 계산값(회청 패널)과 모양으로 갈린다. */
export const FIELD: React.CSSProperties = {
  border: `1px solid ${T.rule}`,
  borderRadius: 6,
  padding: "4px 8px",
  font: "inherit",
  fontSize: 12.5,
  width: "100%",
  minWidth: 0,
  background: T.surface,
  color: T.ink,
  outlineColor: T.act,
};

/** 채우면 좋은 빈 칸 — 호박 점선. */
export const FIELD_EMPTY: React.CSSProperties = {
  border: `1px dashed ${T.warnLine}`,
  background: T.warnBg,
};

export const FONT =
  '"Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';

/** 머리글(월 눈금)이 차지하는 높이. */
export const HEADER_HEIGHT = 40;
export const GUTTER_WIDTH = 136;

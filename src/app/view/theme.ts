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
} as const;

export const FONT =
  '"Segoe UI Variable Text", "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';

/** 머리글(월 눈금)이 차지하는 높이. */
export const HEADER_HEIGHT = 40;
export const GUTTER_WIDTH = 136;

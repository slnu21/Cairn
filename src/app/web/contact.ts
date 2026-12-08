// 문의 창구 — 앱 전용 주소(Cloudflare 이메일 라우팅으로 운영자 메일로 전달). 순수 문자열이라 vitest 로 잰다.
// 제목에 [Cairn] 말머리를 붙여 받은편지함에서 다른 앱 문의와 가른다. 처리방침(PRIVACY.md)의 문의 주소와 같아야 한다.

export const CONTACT_EMAIL = "cairn@ondolworks.com";
export const MAIL_TAG = "[Cairn]";

/** mailto 링크 — 제목에 말머리를 붙이고 제목·본문은 인코딩한다. */
export function mailto(subject: string, body?: string): string {
  const params = [`subject=${encodeURIComponent(`${MAIL_TAG} ${subject}`)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${params.join("&")}`;
}

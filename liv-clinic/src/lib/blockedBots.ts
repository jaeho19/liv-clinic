// 사이트 전체를 막는 로봇. robots.txt(src/app/robots.ts)와 미들웨어 403(src/middleware.ts)이 이 목록을 같이 쓴다.
//
// 병원에 도움이 되는 유입은 없이 요청만 크게 쓰는 로봇만 넣는다(2026-12-22 Netlify 기준: Meta 두 종이 7일에 약 14만 건).
// robots.txt 만으로는 부족하다. 막혀 있던 /admin/login 을 meta-externalagent 가 7일에 3,992번 읽었다.
//
// 넣으면 안 되는 이름:
// - facebookexternalhit: 페이스북·인스타그램·카카오톡에 주소를 붙일 때 나오는 미리보기를 만든다.
// - 검색 로봇(Googlebot, Bingbot, Yeti 등)과 AI 검색·학습 로봇(OAI-SearchBot, GPTBot, ClaudeBot 등): 검색 노출에 쓴다.
export const BLOCKED_BOT_NAMES = [
  'meta-externalagent',
  'meta-webindexer',
  'Bytespider',
  'SERankingBacklinksBot',
  'serpstatbot',
] as const;

/** User-Agent 에 막는 로봇 이름이 들어 있는지(대소문자 구분 없음). */
export function isBlockedBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const ua = userAgent.toLowerCase();
  return BLOCKED_BOT_NAMES.some((name) => ua.includes(name.toLowerCase()));
}

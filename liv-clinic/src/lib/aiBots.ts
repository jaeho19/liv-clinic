// AI·검색 로봇 방문 기록(053_ai_bot_hits)에 남길 로봇 이름표.
// User-Agent 에 이 이름이 들어 있으면 그 로봇으로 센다(대소문자 구분 없음).
// 긴 이름을 먼저 둔다 — 짧은 이름이 긴 이름 안에 들어 있어도 긴 쪽으로 잡히게.
// meta-externalagent 는 2026-12-24부터 미들웨어가 403으로 막아(src/lib/blockedBots.ts) 더 세지 않는다. 옛 기록과 DB 목록에 맞춰 이름만 남긴다.
// 이름을 더하면 supabase/migrations 의 log_ai_bot_hit 허용 목록에도 더해야 기록된다.
export const AI_BOT_NAMES = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  'Perplexity-User',
  'PerplexityBot',
  'Google-Extended',
  'Googlebot',
  'Bingbot',
  'Yeti',
  'Applebot',
  'meta-externalagent',
  'Amazonbot',
] as const;

export type AiBotName = (typeof AI_BOT_NAMES)[number];

export function classifyAiBot(userAgent: string | null): AiBotName | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  return AI_BOT_NAMES.find((name) => ua.includes(name.toLowerCase())) ?? null;
}

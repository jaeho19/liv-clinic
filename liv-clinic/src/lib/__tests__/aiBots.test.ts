import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { AI_BOT_NAMES, classifyAiBot } from '@/lib/aiBots';

describe('AI 로봇 가려내기', () => {
  it.each([
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot', 'GPTBot'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot', 'OAI-SearchBot'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'ChatGPT-User'],
    ['Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'ClaudeBot'],
    ['Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)', 'Claude-SearchBot'],
    ['Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'PerplexityBot'],
    ['Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)', 'Perplexity-User'],
    ['Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)', 'Yeti'],
    ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Googlebot'],
    ['Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'Bingbot'],
  ])('%s → %s', (ua, name) => expect(classifyAiBot(ua)).toBe(name));

  it('사람 브라우저와 빈 값은 null', () => {
    expect(classifyAiBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')).toBeNull();
    expect(classifyAiBot('')).toBeNull();
    expect(classifyAiBot(null)).toBeNull();
  });

  it('DB 함수의 허용 목록과 이름표가 같다', () => {
    const sql = readFileSync(new URL('../../../supabase/migrations/053_ai_bot_hits.sql', import.meta.url), 'utf8');
    const allowed = sql.slice(sql.indexOf('p_bot not in ('), sql.indexOf(') then', sql.indexOf('p_bot not in (')));
    const names = [...allowed.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(names.sort()).toEqual([...AI_BOT_NAMES].sort());
  });
});

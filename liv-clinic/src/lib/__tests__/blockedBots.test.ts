import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, type NextFetchEvent } from 'next/server';
import middleware from '@/middleware';
import { BLOCKED_BOT_NAMES } from '@/lib/blockedBots';

const BLOCKED: [string, string][] = [
  ['meta-externalagent', 'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)'],
  ['meta-webindexer', 'meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)'],
  ['Bytespider', 'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)'],
  ['SERankingBacklinksBot', 'Mozilla/5.0 (compatible; SERankingBacklinksBot/1.0; +https://seranking.com/backlinks-crawler)'],
  ['serpstatbot', 'serpstatbot/2.1 (advanced backlink tracking bot; https://serpstatbot.com/; abuse@serpstatbot.com)'],
];

const ALLOWED: [string, string][] = [
  ['facebookexternalhit (공유 미리보기)', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'],
  ['Googlebot', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'],
  ['Bingbot', 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'],
  ['Yeti', 'Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)'],
  ['OAI-SearchBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot'],
  ['GPTBot', 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot'],
  ['ClaudeBot', 'Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)'],
  ['카카오톡 미리보기', 'facebookexternalhit/1.1; kakaotalk-scrap/1.0; +https://devtalk.kakao.com/t/scrap/33984'],
  ['PC 브라우저', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'],
  ['인스타그램 앱 안 브라우저', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 361.0.0.35.82'],
];

const waitUntil = vi.fn();
const visit = (userAgent: string | null, path = '/ko') =>
  middleware(
    new NextRequest(`https://liv-clinic.net${path}`, { headers: userAgent ? { 'user-agent': userAgent } : {} }),
    { waitUntil } as unknown as NextFetchEvent,
  );

describe('막는 로봇', () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    fetchMock.mockClear();
    waitUntil.mockClear();
  });

  it('이름표에 다섯 로봇이 모두 있다', () => {
    expect([...BLOCKED_BOT_NAMES].sort()).toEqual(BLOCKED.map(([name]) => name).sort());
  });

  it.each(BLOCKED)('%s 는 공개 화면에서 403', async (_name, ua) => {
    expect((await visit(ua)).status).toBe(403);
  });

  it.each(['/admin/login', '/', '/staff', '/book', '/zh-TW/lifting', '/wp-login.php'])(
    '막는 로봇은 %s 에서도 다른 처리보다 먼저 403',
    async (path) => {
      expect((await visit(BLOCKED[0][1], path)).status).toBe(403);
    },
  );

  it('막는 로봇의 방문은 DB 에 기록하지 않는다', async () => {
    await visit(BLOCKED[0][1]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(waitUntil).not.toHaveBeenCalled();
  });

  it('검색 로봇의 방문 기록은 그대로 남는다', async () => {
    await visit(ALLOWED[1][1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(ALLOWED)('%s 는 통과한다', async (_name, ua) => {
    expect((await visit(ua)).status).toBe(200);
  });

  it('User-Agent 가 없는 요청은 막지 않는다', async () => {
    expect((await visit(null)).status).toBe(200);
  });
});

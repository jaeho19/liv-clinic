import { describe, it, expect } from 'vitest';
import robots from '@/app/robots';
import { BLOCKED_BOT_NAMES } from '@/lib/blockedBots';

describe('robots.txt', () => {
  const result = robots();
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
  const disallowOf = (rule: (typeof rules)[number]) => ([] as string[]).concat(rule.disallow ?? []);
  const agentsOf = (rule: (typeof rules)[number]) => ([] as string[]).concat(rule.userAgent ?? []);
  const isBlockedRule = (rule: (typeof rules)[number]) =>
    agentsOf(rule).some((agent) => (BLOCKED_BOT_NAMES as readonly string[]).includes(agent));

  it('never blocks static assets or JSON for any crawler', () => {
    for (const rule of rules) {
      const disallow = disallowOf(rule);
      expect(disallow).not.toContain('/_next/');
      expect(disallow.some((d) => d.includes('.json'))).toBe(false);
    }
  });

  it('keeps admin and api blocked for every crawler that may read the site', () => {
    for (const rule of rules.filter((r) => !isBlockedRule(r))) {
      const disallow = disallowOf(rule);
      expect(disallow).toContain('/admin');
      expect(disallow).toContain('/api');
    }
  });

  it('blocks the whole site for the costly bots', () => {
    const blocked = rules.filter(isBlockedRule);
    expect(blocked.flatMap(agentsOf).sort()).toEqual([...BLOCKED_BOT_NAMES].sort());
    for (const rule of blocked) {
      expect(disallowOf(rule)).toEqual(['/']);
      expect(rule.allow).toBeUndefined();
    }
  });

  it('never blocks the whole site for anyone else', () => {
    for (const rule of rules.filter((r) => !isBlockedRule(r))) {
      expect(disallowOf(rule)).not.toContain('/');
    }
    for (const name of ['*', 'Googlebot', 'Bingbot', 'Yeti', 'OAI-SearchBot', 'GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended']) {
      const rule = rules.find((r) => agentsOf(r).includes(name));
      expect(rule?.allow).toBe('/');
    }
    expect(rules.flatMap(agentsOf)).not.toContain('facebookexternalhit');
  });

  it('states the policy for the remaining AI crawlers by name', () => {
    for (const name of ['Applebot-Extended', 'Amazonbot', 'Claude-SearchBot', 'PerplexityBot']) {
      const rule = rules.find((r) => agentsOf(r).includes(name));
      expect(rule?.allow).toBe('/');
      expect(rule && disallowOf(rule)).toEqual(['/admin', '/api', '/private/']);
    }
  });

  it('names Yandex explicitly for the ru locale', () => {
    expect(rules.some((r) => r.userAgent === 'YandexBot')).toBe(true);
  });

  it('points to the sitemap on the canonical host', () => {
    expect(result.sitemap).toBe('https://liv-clinic.net/sitemap.xml');
  });
});

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const toml = readFileSync(path.join(root, 'netlify.toml'), 'utf8').replace(/\r\n/g, '\n');

/** [[headers]] 묶음에서 for 가 일치하는 것의 Cache-Control */
function cacheControl(route: string): string | undefined {
  const block = toml.split('[[headers]]').find((b) => b.includes(`for = "${route}"`));
  return block && /Cache-Control = "([^"]+)"/.exec(block)?.[1];
}

describe('netlify.toml — 캐시', () => {
  it.each(['/fonts/*', '/images/*', '/videos/*'])('%s 는 1년 동안 다시 묻지 않는다', (route) => {
    expect(cacheControl(route)).toBe('public, max-age=31536000, immutable');
  });

  it('1년 캐시는 같은 이름으로 바뀐 파일을 막는 검사가 빌드 앞에 있을 때만 안전하다', () => {
    const { scripts } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(scripts.prebuild).toContain('npm run verify:assets');
    expect(scripts['verify:assets']).toBe('node scripts/verify-public-assets.mjs');
  });
});

describe('netlify.toml — 빌드 건너뛰기', () => {
  it('사이트에 쓰지 않는 파일만 바뀐 커밋은 빌드하지 않는다', () => {
    expect(toml).toMatch(/^\s*ignore = "node \.\/scripts\/netlify-ignore\.mjs"$/m);
  });
});

describe('예약 함수', () => {
  const dir = path.join(root, 'netlify/functions');
  const everyMin = (f: string) => Number(/schedule: '\*\/(\d+) \* \* \* \*'/.exec(readFileSync(path.join(dir, f), 'utf8'))?.[1]);

  it('한 번에 2초쯤 도는 chat-ops 는 15분보다 자주 돌지 않는다', () => {
    expect(readdirSync(dir).sort()).toEqual(['chat-ops.mts', 'keepwarm.mts', 'survey-weekly-report.mts']);
    expect(everyMin('chat-ops.mts')).toBeGreaterThanOrEqual(15);
  });

  it('keepwarm 은 5분마다 — 6분을 쉬면 서버가 식어 첫 응답이 6초로 늘고, Slack 은 3초만 기다린다', () => {
    expect(everyMin('keepwarm.mts')).toBeLessThanOrEqual(5);
  });

  it('만족도 주간 보고는 월요일 오전 9시대(서울)에만 네 번 돈다 — 스케줄은 UTC', () => {
    const source = readFileSync(path.join(dir, 'survey-weekly-report.mts'), 'utf8');
    expect(source).toContain("schedule: '0,15,30,45 0 * * 1'");
  });
});

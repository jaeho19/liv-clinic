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
  it('서버를 15분보다 자주 깨우는 예약 함수가 없다', () => {
    const dir = path.join(root, 'netlify/functions');
    const files = readdirSync(dir);
    expect(files).toEqual(['chat-ops.mts']);
    for (const f of files) {
      const every = /schedule: '\*\/(\d+) \* \* \* \*'/.exec(readFileSync(path.join(dir, f), 'utf8'))?.[1];
      expect(Number(every), f).toBeGreaterThanOrEqual(15);
    }
  });
});

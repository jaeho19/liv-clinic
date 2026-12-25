import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_HEADING_KEYS, headingChars } from '@/lib/homeHeadings';
import { HEADING_FONT_CHARS } from '@/lib/headingFontChars';
import ko from '@/messages/ko.json';

const src = path.resolve(__dirname, '..');
const css = readFileSync(path.join(src, 'app/globals.css'), 'utf8');

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : sources(p);
    // 자동으로 만든 자료 파일은 크고 화면 클래스가 없다
    return /\.tsx?$/.test(p) && !p.endsWith('.generated.ts') ? [readFileSync(p, 'utf8')] : [];
  });
}

describe('글자 크기 클래스', () => {
  // .text-h1 등은 Tailwind 가 아니라 globals.css 가 정한다. md:text-h1 도 거기에 적혀 있어야 먹는다.
  it('화면 폭별 변형(md:text-h1 등)은 쓰는 만큼 globals.css 에 있다', () => {
    const used = new Set(
      sources(src).flatMap((body) => body.match(/\b(?:sm|md|lg|xl|2xl):text-(?:display|h[1-4]|body|small)\b/g) ?? [])
    );
    expect(used.size).toBeGreaterThan(0);
    expect([...used].filter((c) => !css.includes(`.${c.replace(':', '\\:')}`)).sort()).toEqual([]);
  });
});

describe('한국어 구역 제목 글꼴', () => {
  it('홈 구역 제목의 글자가 글꼴 파일에 모두 들어 있다 — 빠졌으면 scripts/subset-heading-font.py 를 다시 돌린다', () => {
    expect(HOME_HEADING_KEYS.length).toBe(8);
    expect(headingChars(ko).filter((c) => !HEADING_FONT_CHARS.includes(c))).toEqual([]);
  });

  it('글꼴 파일은 30KB 이하다', () => {
    expect(readFileSync(path.join(src, '../public/fonts/gowun-batang-home.woff2')).length).toBeLessThanOrEqual(30 * 1024);
  });
});

describe('아랍어 글꼴', () => {
  // 공용 레이아웃이 쓰는 글꼴이라 preload 를 켜면 모든 언어의 첫 화면이 162KB 를 먼저 받는다
  it('미리 받기를 켜지 않는다', () => {
    const block = /Noto_Sans_Arabic\(\{[\s\S]*?\}\)/.exec(readFileSync(path.join(src, 'styles/fonts.ts'), 'utf8'))?.[0];
    expect(block).toContain('preload: false');
  });
});

describe('일본어·중국어 줄바꿈', () => {
  it('한국어용 keep-all 을 풀어 준다 — 띄어쓰기가 없어 글이 칸 밖으로 나간다', () => {
    expect(css).toMatch(/body:is\(:lang\(ja\), :lang\(zh\)\),[^{]*\{\s*word-break: normal;/);
  });
});

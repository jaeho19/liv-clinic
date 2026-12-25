import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_HEADING_KEYS, headingChars } from '@/lib/homeHeadings';
import { HEADING_FONT_CHARS, TREATMENT_FONT_CHARS } from '@/lib/headingFontChars';
import { TREATMENT_HEADING_KEYS, TREATMENT_HEADING_LITERALS } from '@/lib/treatmentHeadings';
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

  it('시술 페이지 제목의 글자가 두 글꼴 파일에 모두 들어 있다', () => {
    const text = TREATMENT_HEADING_KEYS.map((key) => {
      const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], ko);
      expect(typeof value, key).toBe('string');
      return value;
    }).join('') + TREATMENT_HEADING_LITERALS;
    expect([...new Set(text)].filter((c) => c.trim() && !(HEADING_FONT_CHARS + TREATMENT_FONT_CHARS).includes(c))).toEqual([]);
  });

  // 홈은 시술 쪽 파일을 받지 않아야 한다 — 겹치는 글자가 있으면 홈에서도 내려받는다
  it('시술 쪽 글꼴에는 홈 글꼴에 없는 글자만 있고, unicode-range 가 그 글자와 같다', () => {
    const face = readFileSync(path.join(src, 'styles/heading-treatment.css'), 'utf8');
    const range = [...face.matchAll(/U\+([0-9A-F]+)/g)].map((m) => String.fromCodePoint(parseInt(m[1], 16))).join('');
    expect([...TREATMENT_FONT_CHARS].filter((c) => HEADING_FONT_CHARS.includes(c))).toEqual([]);
    expect(range).toBe(TREATMENT_FONT_CHARS);
  });

  it('글꼴 파일은 30KB 이하다', () => {
    expect(readFileSync(path.join(src, '../public/fonts/gowun-batang-home.woff2')).length).toBeLessThanOrEqual(30 * 1024);
  });
});

describe('글꼴 파일', () => {
  const webfonts = readFileSync(path.join(src, 'styles/webfonts.css'), 'utf8');
  const layouts = ['app/[locale]/layout.tsx', 'app/(viewer)/[locale]/layout.tsx'].map((file) => readFileSync(path.join(src, file), 'utf8'));

  // 빌드가 구글에서 글꼴을 받으면 구글이 주소 형식을 바꿔 줄 때마다 배포가 실패한다(2026-12-18, 24, 25)
  it('빌드할 때 구글에서 받지 않는다', () => {
    expect(readFileSync(path.join(src, 'styles/fonts.ts'), 'utf8')).not.toContain('next/font/google');
    expect(css + webfonts).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });

  it('CSS 가 부르는 글꼴 파일이 모두 있다', () => {
    const treatment = readFileSync(path.join(src, 'styles/heading-treatment.css'), 'utf8');
    const files = [...(css + webfonts + treatment).matchAll(/url\('\/(fonts\/[^'?]+)/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThanOrEqual(17);
    for (const file of files) expect(existsSync(path.join(src, '../public', file)), file).toBe(true);
  });

  it('첫 화면 영문 글꼴만 미리 받고 162KB 인 아랍어 글꼴은 미리 받지 않는다', () => {
    const fonts = readFileSync(path.join(src, 'styles/fonts.ts'), 'utf8');
    expect([...fonts.matchAll(/preload\('([^']+)'/g)].map((m) => m[1])).toEqual(['/fonts/cormorant-garamond-latin.woff2']);
    for (const layout of layouts) {
      expect(layout).toContain('preloadHeadingFont();');
      expect(layout).not.toMatch(/rel="preload"[^>]*as="font"/);
    }
  });
});

describe('일본어·중국어 줄바꿈', () => {
  it('한국어용 keep-all 을 풀어 준다 — 띄어쓰기가 없어 글이 칸 밖으로 나간다', () => {
    expect(css).toMatch(/body:is\(:lang\(ja\), :lang\(zh\)\),[^{]*\{\s*word-break: normal;/);
  });
});

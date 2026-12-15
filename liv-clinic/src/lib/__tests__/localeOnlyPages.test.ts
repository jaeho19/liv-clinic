import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { localeOnlyPage } from '@/lib/localeOnlyPages';
import { buildSitemapPaths } from '@/lib/sitemapPaths';

describe('한 언어에만 있는 페이지', () => {
  it('병원 기본 정보는 한국어에만 있고 다른 언어에서는 리브 소개로 보낸다', () => {
    expect(localeOnlyPage('/about/facts')).toEqual({ locale: 'ko', fallback: '/about' });
    expect(localeOnlyPage('/about/facts/')).toEqual({ locale: 'ko', fallback: '/about' });
  });
  it('그 밖의 페이지는 해당 없음', () => {
    expect(localeOnlyPage('/about')).toBeUndefined();
    expect(localeOnlyPage('/')).toBeUndefined();
  });
  it('사이트맵에 한 언어로만 올린 정적 페이지와 어긋나지 않는다', () => {
    const facts = buildSitemapPaths().find((p) => p.path === '/about/facts');
    expect(facts?.locales).toEqual([localeOnlyPage('/about/facts')?.locale]);
  });
  it('맨 아래 언어 링크는 없는 언어판으로 잇지 않는다', () => {
    const footer = readFileSync(new URL('../../components/layout/Footer.tsx', import.meta.url), 'utf8');
    expect(footer).toContain('localeOnlyPage(pathname)');
  });
});

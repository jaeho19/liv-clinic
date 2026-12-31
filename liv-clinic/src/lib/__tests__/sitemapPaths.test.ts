import { describe, it, expect, vi, beforeEach } from 'vitest';
import { buildSitemapPaths } from '@/lib/sitemapPaths';
import { guideStore } from '@/lib/guides';
import { getIndexableReviewLocales } from '@/lib/reviewIndexing';

const { reviewRows } = vi.hoisted(() => ({ reviewRows: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ order: () => ({ range: reviewRows }) }) }) }) }),
}));

describe('review discovery policy', () => {
  beforeEach(() => reviewRows.mockReset());

  it('uses the same published locale set for sitemap and metadata', async () => {
    reviewRows.mockResolvedValue({ data: [{ locale: 'ja' }, { locale: 'ja' }, { locale: 'unsupported' }], error: null });
    expect(await getIndexableReviewLocales()).toEqual(['ko', 'ja']);
  });

  it('includes a locale beyond the database response limit', async () => {
    reviewRows.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, () => ({ locale: 'ko' })), error: null })
      .mockResolvedValueOnce({ data: [{ locale: 'en' }], error: null });
    expect(await getIndexableReviewLocales()).toEqual(['ko', 'en']);
    expect(reviewRows).toHaveBeenLastCalledWith(1000, 1999);
  });

  it('fails revalidation on a database error instead of publishing a false empty state', async () => {
    reviewRows.mockResolvedValue({ data: null, error: new Error('unavailable') });
    await expect(getIndexableReviewLocales()).rejects.toThrow('unavailable');
  });
});

describe('buildSitemapPaths', () => {
  const paths = buildSitemapPaths();
  const byPath = Object.fromEntries(paths.map((p) => [p.path, p]));

  it('includes pages that were missing from the sitemap', () => {
    for (const p of ['/antiaging/hilowave', '/events/first-visit', '/consult-prep', '/terms']) {
      expect(byPath[p], p).toBeDefined();
    }
  });

  it('excludes private lookup pages from discovery', () => {
    expect(byPath['/inquiry']).toBeUndefined();
    expect(paths.some(({ path }) => path.startsWith('/admin') || path.startsWith('/api'))).toBe(false);
  });

  it('lists reviews only in locales with indexable content', () => {
    expect(byPath['/reviews'].locales).toEqual(['ko']);
    const review = buildSitemapPaths(['ko', 'ja']).find(({ path }) => path === '/reviews');
    expect(review?.locales).toEqual(['ko', 'ja']);
  });

  it('still includes the home page and every treatment detail', () => {
    expect(byPath['']).toBeDefined();
    for (const p of ['/lifting/ulthera', '/lifting/thermage', '/antiaging/botox', '/laser/hair-removal']) {
      expect(byPath[p], p).toBeDefined();
    }
  });

  it('힐로웨이브 글자판(v2)은 본 페이지가 대표 주소라 사이트맵에 넣지 않는다', () => {
    expect(byPath['/antiaging/hilowave-v2']).toBeUndefined();
  });

  it('병원 기본 정보는 한국어에만 있다', () => {
    expect(byPath['/about/facts'].locales).toEqual(['ko']);
  });

  it('keeps the WeChat page zh-only', () => {
    expect(byPath['/wechat'].locales).toEqual(['zh']);
  });

  it('has no duplicates and every path is root-relative', () => {
    expect(new Set(paths.map((p) => p.path)).size).toBe(paths.length);
    expect(paths.every((p) => p.path === '' || p.path.startsWith('/'))).toBe(true);
    expect(paths.every((p) => !p.path.endsWith('/'))).toBe(true);
  });

  it('칼럼과 가이드에는 원고에 적힌 수정일을 언어별로 싣는다', () => {
    const guides = paths.filter((p) => p.path.startsWith('/guides/'));
    expect(guides.length).toBeGreaterThan(0);
    for (const g of guides) {
      const slug = g.path.replace('/guides/', '');
      for (const locale of g.locales!) {
        expect(g.lastModified?.[locale], `${locale}${g.path}`).toBe(guideStore.getGuide(locale, slug)!.updated);
        expect(g.lastModified?.[locale]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it('허브의 수정일은 그 언어에서 가장 최근에 고친 글의 날짜다', () => {
    const hub = byPath['/guides'];
    for (const locale of hub.locales!) {
      const latest = guideStore.listGuides(locale).map((g) => g.updated).sort().at(-1);
      expect(hub.lastModified?.[locale], locale).toBe(latest);
    }
  });

  it('날짜를 알 수 없는 페이지에는 수정일을 넣지 않는다', () => {
    for (const p of ['', '/pricing', '/lifting/ulthera', '/about/facts']) {
      expect(byPath[p].lastModified, p).toBeUndefined();
    }
  });

  it('never lists /guides outside the article locales', () => {
    const guides = paths.filter((p) => p.path.startsWith('/guides'));
    for (const g of guides) {
      expect(g.locales, g.path).toBeDefined();
      for (const l of g.locales!) expect(['ko', 'en', 'ja', 'zh', 'zh-TW']).toContain(l);
    }
  });
});

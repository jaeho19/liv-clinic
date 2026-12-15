import { describe, it, expect } from 'vitest';
import { relatedColumns } from '@/lib/guides/related';
import { parseGuide } from '@/lib/guides/markdown';
import type { GuideIndexEntry } from '@/lib/guides/types';

describe('시술 페이지의 관련 칼럼', () => {
  it('울쎄라 페이지에는 울쎄라 칼럼', () => {
    expect(relatedColumns('/lifting/ulthera').map((g) => g.slug)).toContain('ulthera-results-timeline');
  });
  it('써마지 페이지에도 덴서티·써마지 비교 칼럼', () => {
    expect(relatedColumns('/lifting/thermage').map((g) => g.slug)).toContain('density-vs-thermage');
    expect(relatedColumns('/lifting/density').map((g) => g.slug)).toContain('density-vs-thermage');
  });
  it('칼럼이 없는 시술은 빈 목록', () => {
    expect(relatedColumns('/laser/vascular')).toEqual([]);
  });
  it('공개된 한국어 칼럼만 — 초안과 외국어 가이드는 내지 않는다', () => {
    const index: GuideIndexEntry[] = [
      { locale: 'ko', slug: 'a', status: 'published', title: 'A', category: 'treatment', treatment: '/lifting/ulthera' },
      { locale: 'ko', slug: 'b', status: 'draft', title: 'B', category: 'treatment', treatment: '/lifting/ulthera' },
      { locale: 'en', slug: 'c', status: 'published', title: 'C', category: 'price', treatment: '/lifting/ulthera' },
      { locale: 'ko', slug: 'd', status: 'published', title: 'D', category: 'comparison', treatment: '/lifting/density', also: ['/lifting/ulthera'] },
    ];
    expect(relatedColumns('/lifting/ulthera', index).map((g) => g.slug)).toEqual(['a', 'd']);
  });
});

describe('칼럼 머리말의 also(같이 잇는 시술 페이지)', () => {
  const head = (extra: string) =>
    `---\ntitle: T\ndescription: D\nkeywords:\n  - k\ncategory: comparison\nstatus: draft\nupdated: 2026-12-15\nreviewer: clinic\ntreatment: /lifting/density\n${extra}---\n\n본문\n`;
  it('목록으로 읽는다', () => {
    const doc = parseGuide(head('also:\n  - /lifting/thermage\n'), { locale: 'ko', slug: 'x' });
    expect(doc.also).toEqual(['/lifting/thermage']);
  });
  it('없으면 넣지 않는다', () => {
    expect(parseGuide(head(''), { locale: 'ko', slug: 'x' }).also).toBeUndefined();
  });
  it('경로 꼴이 아니면 막는다', () => {
    expect(() => parseGuide(head('also:\n  - thermage\n'), { locale: 'ko', slug: 'x' })).toThrow(/also/);
  });
});

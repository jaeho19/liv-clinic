/**
 * 칼럼·가이드 구조화 데이터 — 대표 이미지 지정.
 *
 * 구글은 검색 결과 썸네일을 스스로 고르지만 「이 페이지의 대표 그림」을 알려 주는 길이 세 가지 있다
 * (primaryImageOfPage · 본문 항목의 image · og:image). 뒤의 둘은 이미 있었는데도 팝업 그림이 뽑혀서
 * (2026-12-18) 첫 번째도 같은 그림으로 넣는다.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

import { buildGuideHubSchemas, buildGuideSchemas } from '../schema';
import { parseGuide } from '../markdown';
import { BASE_URL } from '@/lib/seo';

const source = (extra = '') => `---
title: "스킨보톡스 내성을 줄이려면?"
description: 스킨보톡스도 내성이 생길 수 있습니다. 내성이 생기는 주요 원인과 권장 시술 간격을 리브성형외과 기준으로 정리했습니다.
keywords:
  - 스킨보톡스 내성
category: treatment
status: draft
updated: 2026-12-14
reviewer: clinic
${extra}---

첫 문단입니다.
`;

type Schema = Record<string, unknown>;
const webPageOf = async (src: string) => {
  const schemas = (await buildGuideSchemas(parseGuide(src, { locale: 'ko', slug: 'skin-botox-resistance' }))) as Schema[];
  const page = schemas.find((s) => s['@type'] === 'MedicalWebPage');
  if (!page) throw new Error('MedicalWebPage 가 없다');
  return { page, article: schemas.find((s) => s['@type'] === 'Article') as Schema };
};

describe('buildGuideSchemas — 대표 이미지', () => {
  it('대표 사진이 있으면 MedicalWebPage.primaryImageOfPage 로 공유용 사진을 가리킨다', async () => {
    const { page } = await webPageOf(source('cover: /images/guides/skin-botox-cover.webp\ncoverAlt: 이마에 주입하는 모습\n'));
    expect(page.primaryImageOfPage).toBe(`${BASE_URL}/images/guides/skin-botox-cover-share.jpg`);
  });

  it('Article.image · og:image 와 같은 그림이다(구글에 서로 다른 후보를 주지 않는다)', async () => {
    const { page, article } = await webPageOf(source('cover: /images/guides/skin-botox-cover.webp\ncoverAlt: 이마에 주입하는 모습\n'));
    expect(page.primaryImageOfPage).toBe(article.image);
  });

  it('대표 사진이 없는 글에는 넣지 않는다', async () => {
    const { page } = await webPageOf(source());
    expect(page).not.toHaveProperty('primaryImageOfPage');
  });
});

describe('buildGuideSchemas — 공개일과 수정일', () => {
  it('날짜에 한국 시간대를 붙여 적는다(시간대 없는 날짜는 하루가 밀려 읽힐 수 있다)', async () => {
    const { page, article } = await webPageOf(source('published: 2026-12-10\n'));
    expect(article.datePublished).toBe('2026-12-10T00:00:00+09:00');
    expect(article.dateModified).toBe('2026-12-14T00:00:00+09:00');
    expect(page.datePublished).toBe(article.datePublished);
    expect(page.dateModified).toBe(article.dateModified);
  });

  it('공개일이 없으면 수정일을 공개일로 쓴다', async () => {
    const { article } = await webPageOf(source());
    expect(article.datePublished).toBe('2026-12-14T00:00:00+09:00');
  });

  it('원장 검수일(lastReviewed)은 날짜만 적는다', async () => {
    const { page } = await webPageOf(source().replace('reviewer: clinic', 'reviewer: dr-kim'));
    expect(page.lastReviewed).toBe('2026-12-14');
  });
});

describe('buildGuideHubSchemas — 칼럼 목록', () => {
  const guides = ['skin-botox-resistance', 'ulthera-results-timeline'].map((slug) => parseGuide(source(), { locale: 'ko', slug }));

  it('목록 페이지라는 것과 사이트 안의 자리를 알린다', async () => {
    const [page] = (await buildGuideHubSchemas('ko', guides)) as Schema[];
    expect(page['@type']).toBe('CollectionPage');
    expect(page.url).toBe(`${BASE_URL}/ko/guides`);
    const crumbs = (page.breadcrumb as { itemListElement: { item: string }[] }).itemListElement;
    expect(crumbs.map((c) => c.item)).toEqual([`${BASE_URL}/ko`, `${BASE_URL}/ko/guides`]);
  });

  it('글마다 순서와 제목과 주소를 싣는다', async () => {
    const list = ((await buildGuideHubSchemas('ko', guides)) as Schema[])[1];
    expect(list['@type']).toBe('ItemList');
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: guides[0].title, url: `${BASE_URL}/ko/guides/skin-botox-resistance` },
      { '@type': 'ListItem', position: 2, name: guides[1].title, url: `${BASE_URL}/ko/guides/ulthera-results-timeline` },
    ]);
  });

  it('글이 없는 언어에는 목록을 내지 않는다', async () => {
    expect(await buildGuideHubSchemas('ko', [])).toHaveLength(1);
  });
});

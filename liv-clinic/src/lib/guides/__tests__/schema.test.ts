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

import { buildGuideSchemas } from '../schema';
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

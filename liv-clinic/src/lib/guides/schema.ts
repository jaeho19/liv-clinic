import { getTranslations } from 'next-intl/server';
import { BASE_URL, generateFAQSchema, generateWebPageSchema, getSiteName } from '@/lib/seo';
import { LOCALE_META } from '@/i18n/locales-meta';
import { GUIDE_UI } from './ui';
import { guideDateTime, isDoctorAuthored } from './byline';
import { guideOgImage } from './ogImage';
import type { ArticleLocale, GuideDoc } from './types';

/**
 * Article(저자·검수·공개일·수정일) + MedicalWebPage(빵부스러기·검수) + FAQPage.
 * 검색엔진과 AI 검색(ChatGPT·Perplexity·Copilot 등)이 "누가 썼고, 언제 것이고, 무엇에 대한 글인지"를
 * 여기서 읽는다 — 화면에서 날짜를 뺀 한국어 칼럼도 날짜는 여기에 남긴다.
 *
 * 저자: 한국어 칼럼은 원장 Physician(@id는 /about/staff#dr-kim — 의료진 소개의 상세 정보와 이어진다),
 * 외국인 가이드는 병원(MedicalOrganization). reviewedBy·lastReviewed는 원장이 실제 검수한 편(reviewer=dr-kim)에만.
 */
export async function buildGuideSchemas(guide: GuideDoc): Promise<object[]> {
  const ui = GUIDE_UI[guide.locale];
  const path = `/guides/${guide.slug}`;
  const url = `${BASE_URL}/${guide.locale}${path}`;
  const siteName = getSiteName(guide.locale);
  const [tCommon, tSections] = await Promise.all([
    getTranslations({ locale: guide.locale, namespace: 'common' }),
    getTranslations({ locale: guide.locale, namespace: 'sections' }),
  ]);
  const organization = { '@type': 'MedicalOrganization', '@id': `${BASE_URL}/#organization`, name: siteName, url: BASE_URL };
  const physician = {
    '@type': ['Person', 'Physician'],
    '@id': `${BASE_URL}/about/staff#dr-kim`,
    name: tSections('doctors.kim.name'),
    alternateName: tSections('doctors.kim.nameEn'),
    jobTitle: tSections('doctors.kim.specialty'),
    medicalSpecialty: 'https://schema.org/PlasticSurgery',
    worksFor: { '@id': `${BASE_URL}/#organization` },
    url: `${BASE_URL}/${guide.locale}/about/staff`,
  };
  const reviewed = guide.reviewer === 'dr-kim';
  // 공개일·수정일은 한국 시간대를 붙여 적는다(시간대 없는 날짜는 하루가 밀려 읽힐 수 있다).
  // lastReviewed 는 schema.org 가 날짜만 받는 자리라 원고 값 그대로 둔다.
  const datePublished = guideDateTime(guide.published ?? guide.updated);
  const dateModified = guideDateTime(guide.updated);
  const article: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: guide.title,
    description: guide.description,
    inLanguage: LOCALE_META[guide.locale].htmlLang,
    datePublished,
    dateModified,
    author: isDoctorAuthored(guide) ? physician : organization,
    publisher: {
      '@type': 'Organization',
      name: siteName,
      url: BASE_URL,
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/images/logo.png` },
    },
    mainEntityOfPage: url,
    ...(guideOgImage(guide) ? { image: guideOgImage(guide)!.url } : {}),
    ...(reviewed ? { reviewedBy: physician } : {}),
    ...(guide.treatment
      ? { about: { '@type': 'MedicalProcedure', url: `${BASE_URL}/${guide.locale}${guide.treatment}` } }
      : {}),
  };
  const webPage = generateWebPageSchema({
    path,
    title: guide.title,
    description: guide.description,
    locale: guide.locale,
    type: 'MedicalWebPage',
    datePublished,
    dateModified,
    breadcrumbs: [
      { name: tCommon('home'), url: '/' },
      { name: ui.guides, url: '/guides' },
      { name: guide.title, url: path },
    ],
  });
  // 구글이 검색 결과 썸네일을 고를 때 참고하는 「이 페이지의 대표 그림」 표시 세 가지 가운데 하나.
  // 나머지 둘(Article.image · og:image)과 같은 그림을 가리킨다 — 팝업 그림이 대신 뽑힌 적이 있다(2026-12-18).
  const shareImage = guideOgImage(guide);
  const pageSchema = shareImage ? { ...webPage, primaryImageOfPage: shareImage.url } : webPage;
  // 의료 정보 페이지의 신뢰 표시: 누가 언제 검수했는지(MedicalWebPage.reviewedBy·lastReviewed)
  const schemas: object[] = [
    article,
    reviewed ? { ...pageSchema, reviewedBy: { '@id': physician['@id'] }, lastReviewed: guide.updated } : pageSchema,
  ];
  if (guide.faq.length > 0) {
    schemas.push(generateFAQSchema(guide.faq.map((f) => ({ question: f.q, answer: f.a }))));
  }
  return schemas;
}

/**
 * 칼럼·가이드 목록(허브)의 구조화 데이터: CollectionPage(빵부스러기 포함) + 글 목록 ItemList.
 * 목록에 어떤 글이 있는지를 검색엔진과 AI 검색이 화면을 풀지 않고 읽는다. 글이 없는 언어에는 목록을 내지 않는다.
 */
export async function buildGuideHubSchemas(locale: ArticleLocale, guides: readonly GuideDoc[]): Promise<object[]> {
  const ui = GUIDE_UI[locale];
  const tCommon = await getTranslations({ locale, namespace: 'common' });
  const page = generateWebPageSchema({
    path: '/guides',
    title: `${ui.hubTitle} | ${getSiteName(locale)}`,
    description: ui.hubIntro,
    locale,
    type: 'CollectionPage',
    breadcrumbs: [
      { name: tCommon('home'), url: '/' },
      { name: ui.guides, url: '/guides' },
    ],
  });
  if (guides.length === 0) return [page];
  const list = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: ui.hubTitle,
    numberOfItems: guides.length,
    itemListElement: guides.map((guide, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: guide.title,
      url: `${BASE_URL}/${locale}/guides/${guide.slug}`,
    })),
  };
  return [page, list];
}

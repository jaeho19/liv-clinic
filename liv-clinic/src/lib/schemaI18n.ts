/**
 * Server-side localization helpers for page-level JSON-LD.
 *
 * The pure schema generators in `./seo.ts` stay locale-agnostic (no
 * next-intl/server import, so they remain safe to import from client code).
 * This module wraps them with `getTranslations` so every leaf layout emits
 * structured data in the visitor's language: `inLanguage` (BCP-47), the
 * self-canonical `@id`/`url`, human-readable names/descriptions and
 * breadcrumb labels all follow `params.locale`.
 *
 * Localized sources reused here (already the source of the visible UI):
 *   - metaSeo.{pageKey}          → WebPage title/description (matches <title>)
 *   - treatments.{cat}.{id}      → procedure name/description
 *   - treatments.common          → "process"/"reservation" schema suffixes
 *   - getLocalizedTreatment()    → localized process steps, target areas…
 *   - visibleTreatmentFaqs()     → the Q&A the page actually shows (FAQPage)
 *   - nav / common.home          → breadcrumb labels
 */

import { getTranslations } from 'next-intl/server';
import {
  generateWebPageSchema,
  generateMedicalServiceSchema,
  generateHowToSchema,
  generateVoiceOptimizedFAQSchema,
  generateBreadcrumbSchema,
  generateFAQSchema,
  generateLocalBusinessSchema,
  BASE_URL,
} from './seo';
import { getLocalizedTreatment, type TreatmentL10n } from './treatmentsI18n';
import { visibleTreatmentFaqs } from './treatmentFaqs';
import { TREATMENT_PAGES, treatmentNameKey, treatmentPath, type LaserPageId, type TreatmentPage } from './treatmentPages';
import { treatmentFacts } from './treatmentFacts';

/** A breadcrumb node: the site root, a `nav`-namespace key, or a literal label. */
export type CrumbSpec =
  | { home: true }
  | { navKey: string; url: string }
  | { name: string; url: string };

async function resolveCrumbs(locale: string, specs: CrumbSpec[]) {
  const [tNav, tCommon] = await Promise.all([
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  return specs.map((s) =>
    'home' in s
      ? { name: tCommon('home'), url: '/' }
      : 'navKey' in s
        ? { name: tNav(s.navKey), url: s.url }
        : { name: s.name, url: s.url },
  );
}

/** Localized WebPage/MedicalWebPage/ProfilePage schema (title/description from metaSeo). */
export async function localizedWebPageSchema(opts: {
  locale: string;
  metaKey: string;
  path: string;
  type?: string;
  breadcrumbs: CrumbSpec[];
  mainEntity?: { '@id': string }[];
}) {
  const tMeta = await getTranslations({ locale: opts.locale, namespace: 'metaSeo' });
  const breadcrumbs = await resolveCrumbs(opts.locale, opts.breadcrumbs);
  return generateWebPageSchema({
    path: opts.path,
    title: tMeta(`${opts.metaKey}.title`),
    description: tMeta(`${opts.metaKey}.description`),
    locale: opts.locale,
    type: opts.type,
    breadcrumbs,
    mainEntity: opts.mainEntity,
  });
}

/** Standalone localized BreadcrumbList schema (category landing pages). */
export async function localizedBreadcrumbSchema(locale: string, specs: CrumbSpec[]) {
  return generateBreadcrumbSchema(await resolveCrumbs(locale, specs), locale);
}

/** Structural shape read from a TREATMENTS entry. */
interface TreatmentBase extends TreatmentL10n {
  id: string;
  category: string;
  nameEn: string;
}

/**
 * 시술 페이지 한 장의 문서 + 문답. 문답은 화면에 보이는 것만 FAQPage 로 내고, 문서는 그것을 가리키기만 한다
 * (같은 문답을 두 번 싣지 않는다). 화면에 문답이 없으면 FAQPage 도 없다.
 */
async function treatmentPageSchemas(opts: {
  locale: string;
  page: Pick<TreatmentPage, 'category' | 'id'>;
  metaKey: string;
  crumb: CrumbSpec;
}): Promise<object[]> {
  const { locale, page } = opts;
  const path = treatmentPath(page);
  const t = await getTranslations({ locale });
  const web = await localizedWebPageSchema({
    locale,
    metaKey: opts.metaKey,
    path,
    type: 'MedicalWebPage',
    breadcrumbs: [{ home: true }, { navKey: page.category, url: `/${page.category}` }, opts.crumb],
  });
  const faqs = visibleTreatmentFaqs(page, locale, (key) => t.raw(key));
  if (faqs.length === 0) return [web];

  const faq = generateFAQSchema(
    faqs.map(({ q, a }) => ({ question: q, answer: a })),
    { url: `${BASE_URL}/${locale}${path}`, inLanguage: web.inLanguage },
  );
  return [{ ...web, hasPart: { '@id': (faq as { '@id': string })['@id'] } }, faq];
}

/**
 * MedicalService (+ optional HowTo) + WebPage + FAQPage schemas for a treatment
 * leaf, fully localized. `category` is both the TREATMENTS group and the nav key.
 */
export async function buildTreatmentLeafSchemas(opts: {
  locale: string;
  base: TreatmentBase;
  category: 'lifting' | 'antiaging';
  howTo?: boolean;
}) {
  const { locale, base, category } = opts;
  const page = { category, id: base.id } as TreatmentPage;
  const id = page.id;

  const tT = await getTranslations({ locale, namespace: 'treatments' });
  const name = tT(`${category}.${id}.name`);
  const description = tT(`${category}.${id}.description`);
  const reservationWord = tT('common.consultationCta');
  const processWord = tT('common.process');

  const loc = getLocalizedTreatment(base, id, locale);
  const t = await getTranslations({ locale });
  const facts = treatmentFacts(page, locale, (key) => t.raw(key));

  const schemas: object[] = [
    generateMedicalServiceSchema(
      {
        id: base.id,
        category: base.category,
        name,
        nameEn: base.nameEn,
        description,
        duration: facts.duration ?? '',
        anesthesia: facts.anesthesia,
        recovery: facts.recovery,
        targetAreas: facts.areas,
      },
      { reservationWord, locale },
    ),
  ];

  if (opts.howTo) {
    const processData = {
      name,
      nameEn: base.nameEn,
      description,
      duration: loc.duration ?? '',
      process: (loc.process ?? []).map((p) => ({ step: p.step, title: p.title, desc: p.desc })),
    };
    schemas.push(generateHowToSchema(processData, { processWord }));
  }

  schemas.push(...(await treatmentPageSchemas({ locale, page, metaKey: id, crumb: { navKey: id, url: treatmentPath(page) } })));
  return schemas;
}

/** 레이저 페이지의 제목과 설명(metaSeo) 키 */
const LASER_META_KEY: Record<LaserPageId, string> = {
  pigmentation: 'laserPigmentation',
  vascular: 'laserVascular',
  skintone: 'laserSkintone',
  'hair-removal': 'laserHairRemoval',
};

/** 레이저 페이지(색소 · 혈관 · 피부결 · 제모)의 구조화 데이터 */
export async function buildLaserLeafSchemas({ locale, id }: { locale: string; id: LaserPageId }): Promise<object[]> {
  const t = await getTranslations({ locale });
  const page = TREATMENT_PAGES.find((p) => p.id === id)!;
  const metaKey = LASER_META_KEY[id];
  const name = t(treatmentNameKey(page, locale));
  const { duration, anesthesia, recovery, areas } = treatmentFacts(page, locale, (key) => t.raw(key));

  return [
    generateMedicalServiceSchema(
      {
        id,
        category: 'laser',
        name,
        nameEn: page.nameEn,
        description: t(`metaSeo.${metaKey}.description`),
        duration: duration ?? '',
        anesthesia,
        recovery,
        targetAreas: areas,
      },
      { reservationWord: t('treatments.common.consultationCta'), locale },
    ),
    ...(await treatmentPageSchemas({ locale, page, metaKey, crumb: { name, url: treatmentPath(page) } })),
  ];
}

/** 힐로웨이브 페이지의 구조화 데이터 */
export async function buildHilowaveSchemas(locale: string): Promise<object[]> {
  const t = await getTranslations({ locale });
  const page = TREATMENT_PAGES.find((p) => p.id === 'hilowave')!;
  return [
    generateMedicalServiceSchema(
      {
        id: page.id,
        category: page.category,
        name: t(treatmentNameKey(page, locale)),
        nameEn: page.nameEn,
        description: t('treatments.antiaging.hilowave.about.body'),
        duration: '',
      },
      { reservationWord: t('treatments.common.consultationCta'), locale },
    ),
    ...(await treatmentPageSchemas({ locale, page, metaKey: 'hilowave', crumb: { navKey: 'hilowave', url: treatmentPath(page) } })),
  ];
}

/** 모든 페이지에 나가는 병원 정보. 시술 목록은 시술 페이지와, 의료진은 의료진 소개와 같은 @id 로 잇는다. */
export async function buildClinicSchema(locale: string) {
  const t = await getTranslations({ locale });
  return generateLocalBusinessSchema(locale, {
    services: TREATMENT_PAGES.map((page) => ({
      '@type': 'MedicalProcedure',
      '@id': `${BASE_URL}${treatmentPath(page)}`,
      name: t(treatmentNameKey(page, locale)),
      url: `${BASE_URL}/${locale}${treatmentPath(page)}`,
    })),
    employee: {
      '@type': ['Person', 'Physician'],
      '@id': `${BASE_URL}/about/staff#dr-kim`,
      name: t('sections.doctors.kim.name'),
      jobTitle: t('sections.doctors.kim.title'),
      url: `${BASE_URL}/${locale}/about/staff`,
    },
  });
}

/** FAQ item shape as stored in the `medical.faq` message array. */
interface MedicalFaqMessage {
  id: string;
  category: string;
  question: string;
  questionVariants?: string[];
  shortAnswer?: string;
  answer: string;
  relatedTreatments?: string[];
  tags?: string[];
}

/**
 * Voice-optimized FAQPage + WebPage schemas for /medical, sourced from the
 * localized `medical.faq` message array (same data the UI renders). Item count
 * is read dynamically so appended questions flow through automatically.
 */
export async function buildMedicalSchemas(locale: string) {
  const [tMeta, messages] = await Promise.all([
    getTranslations({ locale, namespace: 'metaSeo' }),
    getTranslations({ locale, namespace: 'medical' }),
  ]);

  const rawFaq = messages.raw('faq');
  const faqItems: MedicalFaqMessage[] = Array.isArray(rawFaq) ? rawFaq : [];

  const faqData = faqItems.map((qa) => ({
    id: qa.id,
    category: qa.category,
    question: qa.question,
    questionVariants: qa.questionVariants,
    shortAnswer: qa.shortAnswer ?? '',
    answer: qa.answer,
    relatedTreatments: qa.relatedTreatments ?? [],
    tags: qa.tags ?? [],
  }));

  const faqSchema = generateVoiceOptimizedFAQSchema(faqData, {
    locale,
    name: tMeta('medical.title'),
    description: tMeta('medical.description'),
  });

  const pageSchema = await localizedWebPageSchema({
    locale,
    metaKey: 'medical',
    path: '/medical',
    type: 'WebPage',
    breadcrumbs: [{ home: true }, { navKey: 'medical', url: '/medical' }],
  });

  return [faqSchema, pageSchema];
}

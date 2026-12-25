import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createTranslator } from 'next-intl';

// 번역 파일 11개를 그대로 읽어 실제로 나갈 구조화 데이터를 만든다(번역을 흉내 내지 않는다).
const { messagesOf } = vi.hoisted(() => ({ messagesOf: { get: (_locale: string): Record<string, unknown> => ({}) } }));
vi.mock('next-intl/server', () => ({
  getTranslations: async ({ locale, namespace }: { locale: string; namespace?: string }) =>
    createTranslator({ locale, namespace, messages: messagesOf.get(locale) } as never),
}));

import { LOCALES } from '@/i18n/routing';
import { TREATMENTS } from '@/lib/constants';
import { TREATMENT_PAGES, treatmentPath } from '@/lib/treatmentPages';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { BASE_URL } from '@/lib/seo';
import { buildClinicSchema, buildHilowaveSchemas, buildLaserLeafSchemas, buildTreatmentLeafSchemas } from '@/lib/schemaI18n';

const cache = new Map<string, Record<string, unknown>>();
messagesOf.get = (locale) => {
  if (!cache.has(locale)) {
    cache.set(locale, JSON.parse(readFileSync(path.join(__dirname, `../../messages/${locale}.json`), 'utf8')));
  }
  return cache.get(locale)!;
};

type Node = Record<string, unknown>;
type Page = (typeof TREATMENT_PAGES)[number];

async function schemasFor(page: Page, locale: string): Promise<Node[]> {
  if (page.category === 'laser') return (await buildLaserLeafSchemas({ locale, id: page.id })) as Node[];
  if (page.id === 'hilowave') return (await buildHilowaveSchemas(locale)) as Node[];
  const base = (TREATMENTS[page.category] as unknown as Record<string, never>)[page.id];
  return (await buildTreatmentLeafSchemas({ locale, base, category: page.category })) as Node[];
}
const ofType = (schemas: Node[], type: string) => schemas.find((s) => s['@type'] === type);
const questions = (schemas: Node[]) => ((ofType(schemas, 'FAQPage')?.mainEntity ?? []) as { name: string }[]).map((q) => q.name);
const pageOf = (id: string) => TREATMENT_PAGES.find((p) => p.id === id)!;
const hangul = /[가-힣]/;

describe('시술 페이지 16개의 구조화 데이터', () => {
  it('목록은 사이트의 시술 페이지와 같다', () => {
    expect(TREATMENT_PAGES.map(treatmentPath)).toEqual([
      '/lifting/ulthera', '/lifting/thermage', '/lifting/density', '/lifting/onda', '/lifting/shurink', '/lifting/thread', '/lifting/aptos',
      '/antiaging/botox', '/antiaging/filler', '/antiaging/skinbooster', '/antiaging/skincare', '/antiaging/hilowave',
      '/laser/pigmentation', '/laser/vascular', '/laser/skintone', '/laser/hair-removal',
    ]);
  });

  it.each(TREATMENT_PAGES.map((p) => [treatmentPath(p), p] as const))('%s: 외국어판에 한글이 섞이지 않는다', async (_path, page) => {
    for (const locale of LOCALES.filter((l) => l !== 'ko')) {
      const leaked = (await schemasFor(page, locale)).map((s) => JSON.stringify(s)).filter((s) => hangul.test(s));
      expect(leaked, locale).toEqual([]);
    }
  });

  it.each(TREATMENT_PAGES.map((p) => [treatmentPath(p), p] as const))('%s: 11개 언어의 구성이 같다', async (_path, page) => {
    // 문답이 외국인 안내에만 있는 페이지(압토스)는 그 안내가 나오는 언어에만 FAQPage 가 있다 — 문답은 아래에서 따로 본다
    const shape = (schemas: Node[]) => schemas.map((s) => String(s['@type'])).filter((t) => t !== 'FAQPage');
    const ko = shape(await schemasFor(page, 'ko'));
    expect(ko).toContain('MedicalProcedure');
    expect(ko).toContain('MedicalWebPage');
    for (const locale of LOCALES) expect(shape(await schemasFor(page, locale)), locale).toEqual(ko);
  });

  it.each(TREATMENT_PAGES.map((p) => [treatmentPath(p), p] as const))('%s: 문답은 FAQPage 한 곳에만 나간다', async (_path, page) => {
    for (const locale of LOCALES) {
      const schemas = await schemasFor(page, locale);
      const web = ofType(schemas, 'MedicalWebPage')!;
      const faq = ofType(schemas, 'FAQPage');
      const url = `${BASE_URL}/${locale}${treatmentPath(page)}`;
      expect(JSON.stringify(web)).not.toContain('"Question"');
      expect(web.hasPart).toEqual(faq ? { '@id': `${url}#faq` } : undefined);
      if (faq) {
        expect(faq).toMatchObject({ '@id': `${url}#faq`, url, isPartOf: { '@id': url } });
        const names = questions(schemas);
        expect(names.length).toBeGreaterThan(0);
        expect(new Set(names).size).toBe(names.length);
      }
    }
  });
});

describe('FAQPage 는 그 페이지가 보여 주는 문답이다', () => {
  const messageFaqs = (locale: string, keys: string[]) =>
    (keys.reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messagesOf.get(locale)) as { q: string }[]).map((f) => f.q);

  it('보톡스는 번역 파일의 문답을 쓴다(화면과 같은 출처)', async () => {
    const shown = messageFaqs('ko', ['treatments', 'antiaging', 'botox', 'detail', 'faqs', 'items']);
    expect(questions(await schemasFor(pageOf('botox'), 'ko'))).toEqual(shown);
  });

  it('덴서티와 온다는 기본 문답 뒤에 추가 문답이 붙는다', async () => {
    for (const id of ['density', 'onda'] as const) {
      const shown = [
        ...getLocalizedTreatment(TREATMENTS.lifting[id], id, 'vi').faqs!.map((f) => f.q),
        ...messageFaqs('vi', ['treatments', 'lifting', id, 'detail', 'extendedFaqs']),
      ];
      expect(questions(await schemasFor(pageOf(id), 'vi'))).toEqual(shown);
    }
  });

  it('레이저 4개 페이지에도 문답이 나간다', async () => {
    const count = async (id: string, locale: string) => questions(await schemasFor(pageOf(id), locale)).length;
    expect(await count('pigmentation', 'ko')).toBe(5);
    expect(await count('vascular', 'ko')).toBe(4);
    expect(await count('skintone', 'ko')).toBe(5);
    expect(await count('hair-removal', 'ko')).toBe(6);
    // 영어·일본어·중국어판은 외국인 안내의 문답 2개가 화면에 더 있다
    expect(await count('hair-removal', 'en')).toBe(8);
  });

  it('화면에 문답이 없으면 만들지 않는다 — 압토스 한국어판, 힐로웨이브', async () => {
    expect(ofType(await schemasFor(pageOf('aptos'), 'ko'), 'FAQPage')).toBeUndefined();
    expect(questions(await schemasFor(pageOf('aptos'), 'ja'))).toHaveLength(2);
    expect(ofType(await schemasFor(pageOf('hilowave'), 'ko'), 'FAQPage')).toBeUndefined();
  });
});

describe('시술 정보의 값', () => {
  it('압토스의 마취와 회복 기간은 외국어판에서도 번역된 값으로 나간다', async () => {
    expect(TREATMENTS.lifting.aptos.anesthesia).toBe(TREATMENTS.lifting.thread.anesthesia);
    expect(TREATMENTS.lifting.aptos.recovery).toBe(TREATMENTS.lifting.thread.recovery);
    expect(TREATMENTS.lifting.aptos.cautions).toEqual(TREATMENTS.lifting.thread.cautions);
    const en = ofType(await schemasFor(pageOf('aptos'), 'en'), 'MedicalProcedure')!;
    const thread = getLocalizedTreatment(TREATMENTS.lifting.thread, 'thread', 'en');
    expect(en).toMatchObject({ preparation: thread.anesthesia, followup: thread.recovery });
  });

  it('증상 이름을 시술 부위(bodyLocation)로 내지 않는다', async () => {
    const pigmentation = ofType(await schemasFor(pageOf('pigmentation'), 'ko'), 'MedicalProcedure')!;
    const vascular = ofType(await schemasFor(pageOf('vascular'), 'ko'), 'MedicalProcedure')!;
    expect(pigmentation).not.toHaveProperty('bodyLocation');
    expect(vascular).not.toHaveProperty('bodyLocation');
    expect(pigmentation.followup).toBe('3-7일 (미세 딱지 가능)');
  });
});

describe('병원 정보(MedicalClinic)', () => {
  it.each(LOCALES)('%s: 시술 16개가 시술 페이지와 이어지고 원장과 연결된다', async (locale) => {
    const clinic = (await buildClinicSchema(locale)) as Node;
    const services = clinic.availableService as Node[];
    expect(services.map((s) => s.url)).toEqual(TREATMENT_PAGES.map((p) => `${BASE_URL}/${locale}${treatmentPath(p)}`));
    for (const [i, page] of TREATMENT_PAGES.entries()) {
      const procedure = ofType(await schemasFor(page, locale), 'MedicalProcedure')!;
      expect(services[i]['@id']).toBe(procedure['@id']);
      expect(services[i].name).toBe(procedure.name);
    }
    expect(clinic.employee).toMatchObject({ '@type': ['Person', 'Physician'], '@id': `${BASE_URL}/about/staff#dr-kim`, url: `${BASE_URL}/${locale}/about/staff` });
    if (locale !== 'ko') expect(hangul.test(JSON.stringify([services, clinic.employee]))).toBe(false);
  });

  it('진료시간과 좌표는 언어가 달라도 같다', async () => {
    const pick = async (l: string) => {
      const { openingHoursSpecification, geo } = (await buildClinicSchema(l)) as Node;
      return { openingHoursSpecification, geo };
    };
    const ko = await pick('ko');
    for (const locale of LOCALES) expect(await pick(locale)).toEqual(ko);
  });
});

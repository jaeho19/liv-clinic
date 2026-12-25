/**
 * 시술 페이지가 화면에 보여 주는 문답. 구조화 데이터(FAQPage)는 화면에 있는 문답만 실어야 하므로
 * 페이지마다 다른 출처를 여기 한 곳에 적는다. 상세 페이지의 문답 출처를 바꾸면 여기도 함께 고친다.
 */
import { getLocalizedTreatment, type TreatmentL10n } from './treatmentsI18n';
import { getTreatmentForeignFaqs, TREATMENT_FOREIGN_IDS, type TreatmentForeignId } from './treatmentsForeign';
import { TREATMENTS } from './constants';
import type { TreatmentPage, TreatmentPageId } from './treatmentPages';

export type VisibleFaq = { q: string; a: string };

type Source = {
  /** constants.ts / treatmentsI18n.ts 의 문답을 보여 준다 */
  base?: true;
  /** 번역 파일의 문답(그 뒤에 붙는다) */
  messages?: string;
};

const SOURCES: Record<TreatmentPageId, Source> = {
  ulthera: { base: true, messages: 'treatments.lifting.ulthera.detail.faq.extended' },
  thermage: { base: true, messages: 'treatments.lifting.thermage.detail.faq.extendedFaqs' },
  density: { base: true, messages: 'treatments.lifting.density.detail.extendedFaqs' },
  onda: { base: true, messages: 'treatments.lifting.onda.detail.extendedFaqs' },
  shurink: { base: true },
  thread: { base: true },
  // 압토스와 힐로웨이브 페이지에는 문답 구역이 없다
  aptos: {},
  hilowave: {},
  botox: { messages: 'treatments.antiaging.botox.detail.faqs.items' },
  filler: { messages: 'treatments.antiaging.filler.detail.faqs.items' },
  skinbooster: { messages: 'treatments.antiaging.skinbooster.detail.faqs.items' },
  skincare: { messages: 'treatments.antiaging.skincare.detail.faqs.items' },
  pigmentation: { messages: 'treatments.laser.pigmentation.detail.faq' },
  vascular: { messages: 'treatments.laser.vascular.detail.faq' },
  skintone: { messages: 'treatments.laser.skintone.detail.faq.items' },
  'hair-removal': { messages: 'treatments.laser.hairRemoval.detail.faq.items' },
};

const pick = (list: readonly VisibleFaq[] | undefined): VisibleFaq[] => (list ?? []).map(({ q, a }) => ({ q, a }));
const isForeignId = (id: string): id is TreatmentForeignId => (TREATMENT_FOREIGN_IDS as readonly string[]).includes(id);

/** raw: 번역 파일에서 키의 값을 그대로 꺼내는 함수(next-intl 의 t.raw 또는 JSON 을 읽는 함수) */
export function visibleTreatmentFaqs(
  page: Pick<TreatmentPage, 'category' | 'id'>,
  locale: string,
  raw: (key: string) => unknown,
): VisibleFaq[] {
  const source = SOURCES[page.id];
  const base = source.base ? (TREATMENTS[page.category] as Record<string, TreatmentL10n>)[page.id] : undefined;
  const fromMessages = source.messages ? raw(source.messages) : undefined;
  return [
    ...pick(base && getLocalizedTreatment(base, page.id, locale).faqs),
    ...pick(Array.isArray(fromMessages) ? (fromMessages as VisibleFaq[]) : undefined),
    // 외국인 안내 구역의 문답 2개 — en·ja·zh·zh-TW 에만 있고 나머지는 빈 배열
    ...(isForeignId(page.id) ? pick(getTreatmentForeignFaqs(page.id, locale)) : []),
  ];
}

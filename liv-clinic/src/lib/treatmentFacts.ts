/**
 * 시술 시간 · 마취 · 회복 · 주의사항 — 화면에 나가는 값을 그 언어로 모은다.
 * 구조화 데이터(schemaI18n.ts)와 AI용 안내 파일(llms/full.ts)이 함께 쓴다.
 * 번역되지 않은 한국어 값은 외국어판에 내지 않는다(틀린 언어보다 빈 칸이 낫다).
 */
import { TREATMENTS } from './constants';
import type { TreatmentPage } from './treatmentPages';
import { getLocalizedTreatment, type TreatmentL10n } from './treatmentsI18n';

export interface TreatmentFacts {
  duration?: string;
  anesthesia?: string;
  recovery?: string;
  /** 시술 부위. 증상 이름은 넣지 않는다 */
  areas: string[];
  cautions: string[];
}

type Raw = (key: string) => unknown;
type Loose = { duration?: string; anesthesia?: string; recovery?: string; areas?: readonly string[]; cautions?: readonly string[] };

function looseFacts(page: Pick<TreatmentPage, 'category' | 'id'>, locale: string, raw: Raw): Loose {
  const laser = 'treatments.laser';
  switch (page.id) {
    case 'hilowave':
      return {};
    case 'pigmentation':
      // 시술 시간은 장비마다 달라 한 값으로 적지 않는다
      return { recovery: raw(`${laser}.pigmentation.detail.equipmentCards.lucas.recovery`) as string };
    case 'vascular':
      return {
        duration: raw(`${laser}.vascular.detail.clarity.duration`) as string,
        anesthesia: raw(`${laser}.vascular.detail.clarity.anesthesia`) as string,
        recovery: raw(`${laser}.vascular.detail.clarity.recovery`) as string,
      };
    case 'skintone':
      return { recovery: (raw(`${laser}.skintone.detail.advantagesSection.items`) as { desc: string }[])[0].desc };
    case 'hair-removal':
      return { areas: (raw(`${laser}.hairRemoval.detail.bodyAreas.items`) as { area: string }[]).map((item) => item.area) };
  }
  const base = (TREATMENTS[page.category] as Record<string, TreatmentL10n>)[page.id];
  const loc = getLocalizedTreatment(base, page.id, locale);
  const shared = { areas: loc.targetAreas, cautions: loc.cautions };
  if (page.id === 'skincare') {
    const { duration, anesthesia, recovery } = raw('treatments.antiaging.skincare.detail.treatmentValues') as Loose;
    return { ...shared, duration, anesthesia, recovery };
  }
  // 압토스는 번역이 없다. 시간 · 마취 · 회복 · 주의사항이 실리프팅과 같아(테스트로 확인) 그 번역을 쓴다
  const { duration, anesthesia, recovery, cautions } =
    page.id === 'aptos' ? getLocalizedTreatment(TREATMENTS.lifting.thread as TreatmentL10n, 'thread', locale) : loc;
  return { ...shared, duration, anesthesia, recovery, cautions };
}

/** raw: 번역 파일에서 키의 값을 그대로 꺼내는 함수(next-intl 의 t.raw 또는 JSON 을 읽는 함수) */
export function treatmentFacts(page: Pick<TreatmentPage, 'category' | 'id'>, locale: string, raw: Raw): TreatmentFacts {
  const own = (value: string | undefined) => (value && (locale === 'ko' || !/[가-힣]/.test(value)) ? value : undefined);
  const ownList = (list: readonly string[] | undefined) => (list ?? []).filter((value) => own(value));
  const facts = looseFacts(page, locale, raw);
  return {
    duration: own(facts.duration),
    anesthesia: own(facts.anesthesia),
    recovery: own(facts.recovery),
    areas: ownList(facts.areas),
    cautions: ownList(facts.cautions),
  };
}

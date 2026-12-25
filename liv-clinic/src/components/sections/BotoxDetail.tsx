'use client';

import { useLocale, useTranslations } from 'next-intl';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { TREATMENTS } from '@/lib/constants';
import { PriceTable } from '@/components/ui';
import {
  EffectTimeline, InfoColumns, ProcessSteps, RelatedTreatments, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import AreaPicker from '@/components/treatment/AreaPicker';
import InternationalNotice from './InternationalNotice';
import RelatedColumns from './RelatedColumns';
import TreatmentSummary from './TreatmentSummary';

type AreaKey = 'forehead' | 'glabella' | 'crowsFeet' | 'masseter' | 'mouthCorners' | 'trapezius' | 'calves';

// 부위 묶음과 그림 위 자리(%). 종아리는 그림 오른쪽 아래의 작은 다리 그림에 찍는다.
const AREA_GROUPS: { key: 'expressionWrinkles' | 'contouring' | 'body'; areas: { key: AreaKey; points: [number, number][] }[] }[] = [
  {
    key: 'expressionWrinkles',
    areas: [
      { key: 'forehead', points: [[41.1, 30.1], [46.9, 30.1], [52.7, 30.1]] },
      { key: 'glabella', points: [[46.9, 38.5]] },
      { key: 'crowsFeet', points: [[30.9, 44.4], [62.6, 44.2]] },
      { key: 'mouthCorners', points: [[39.3, 63], [54.5, 63]] },
    ],
  },
  {
    key: 'contouring',
    areas: [
      { key: 'masseter', points: [[35.8, 67], [57.9, 67]] },
      { key: 'trapezius', points: [[24.2, 88.9], [69.1, 88.9]] },
    ],
  },
  { key: 'body', areas: [{ key: 'calves', points: [[90.8, 84.5]] }] },
];

export default function BotoxDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.antiaging.botox, 'botox', locale);
  const d = (key: string) => t(`antiaging.botox.detail.${key}`);
  const raw = <T,>(key: string) => t.raw(`antiaging.botox.detail.${key}`) as T;

  const values = raw<Record<'duration' | 'anesthesia' | 'recovery' | 'results', string>>('treatmentValues');
  const facts = (['duration', 'anesthesia', 'recovery', 'results'] as const).map((key) => ({ label: d(`treatmentInfoLabels.${key}`), value: values[key] }));
  const benefits = raw<{ title: string; desc: string }[]>('benefits.items');
  const timeline = raw<{ time: string; title: string; desc: string }[]>('timeline.items');
  const name = t('antiaging.botox.name');
  const description = t('antiaging.botox.description');

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging', href: '/antiaging' }, { navKey: 'botox' }]}
        title={name}
        nameEn={t('antiaging.botox.fullName')}
        description={description}
        media={{ kind: 'photo', src: '/images/treatments/botox-products.webp', alt: `${name} - ${description}` }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={d('hero.description')} facts={facts} priceId="botox" />

      <PriceTable treatmentId="botox" />

      {/* 장점 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid gap-6 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('benefits.title')} eyebrow="Benefits" />
          <RowList rows={benefits.map((item) => ({ title: item.title, body: item.desc }))} />
        </div>
      </section>

      {/* 시술 부위 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={t('common.targetAreas')} lead={d('targetAreasDescription')} className="mb-8 md:mb-12" />
          <AreaPicker
            image={{ src: '/images/treatments/botox-areas.webp', alt: t('antiaging.botox.ui.imageAlt'), width: 940, height: 875 }}
            groups={AREA_GROUPS.map((group) => ({
              title: t(`antiaging.botox.ui.${group.key}`),
              areas: group.areas.map(({ key, points }) => ({
                id: key,
                name: d(`treatmentAreasLabels.${key}`),
                description: d(`treatmentAreasDescriptions.${key}`),
                points,
              })),
            }))}
            groupLabel={t('antiaging.botox.ui.category')}
            hint={t('antiaging.botox.ui.interactionHint')}
          />
        </div>
      </section>

      {/* 시술 과정과 효과 시기 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} className="mb-6 md:mb-10" />
          <ProcessSteps steps={raw<{ title: string; desc: string }[]>('process.items')} />

          <SectionHeading title={t('common.timeline')} className="mb-8 mt-14 md:mb-12 md:mt-24" />
          <EffectTimeline items={timeline.map(({ time, title, desc }) => ({ time, effect: title, desc }))} />
        </div>
      </section>

      {/* 시술 정보 — 시간·마취·회복·효과 지속은 첫 화면에 있다 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} eyebrow="Information" />
          <InfoColumns
            className="mt-8 md:mt-12"
            columns={[
              { title: t('common.recommended'), items: raw<string[]>('idealFor.items') },
              { title: t('common.precautions'), items: raw<string[]>('cautions.items') },
            ]}
          />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/antiaging/botox" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="botox" />

      <TreatmentFaq title={d('faq.title')} eyebrow="FAQ" items={raw<{ q: string; a: string }[]>('faqs.items')} idPrefix="botox" />

      <TreatmentCta title={d('cta.title')} eyebrow="Consultation" description={d('cta.description')} bookLabel={t('common.onlineConsultation')} />

      <RelatedTreatments title={tCommon('relatedTreatments')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

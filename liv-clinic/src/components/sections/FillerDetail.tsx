'use client';

import { useLocale, useTranslations } from 'next-intl';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { TREATMENTS } from '@/lib/constants';
import {
  InfoColumns, ProcessSteps, RelatedTreatments, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import AreaPicker, { type PickerArea } from '@/components/treatment/AreaPicker';
import { GuidePriceSection } from './GuidePriceTable';
import InternationalNotice from './InternationalNotice';
import RelatedColumns from './RelatedColumns';
import TreatmentSummary from './TreatmentSummary';

type Point = readonly [number, number];
type Area = { id: number; name: string; description: string; detail?: string };

// 부위 id(번역 파일의 순서) → 묶음과 그림 위 자리(%). 첫 묶음의 첫 부위가 처음 골라져 있다.
const FACE_GROUPS = [
  { key: 'wrinkles', ids: [1, 5] },
  { key: 'volume', ids: [2, 4, 6, 8, 9] },
  { key: 'contour', ids: [3, 7] },
  { key: 'lifting', ids: [10] },
] as const;
const FACE_POINTS: Record<number, readonly Point[]> = {
  1: [[37.5, 30.2]],
  2: [[68.9, 44.3]],
  3: [[35.6, 54.3]],
  4: [[23.1, 59]],
  5: [[28.2, 66.3], [48.4, 66.6]],
  6: [[65.3, 67.2]],
  7: [[38.2, 83.4]],
  8: [[53.1, 52.4]],
  9: [[38.2, 76.4]],
  10: [[24, 39.3]],
};
const BODY_POINTS: Record<number, readonly Point[]> = {
  1: [[72.8, 17.4]],
  2: [[37.1, 74.4]],
  3: [[68.8, 63.9]],
  4: [[71.2, 77.8]],
};

export default function FillerDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.antiaging.filler, 'filler', locale);
  const d = (key: string) => t(`antiaging.filler.detail.${key}`);
  const raw = <T,>(key: string) => t.raw(`antiaging.filler.detail.${key}`) as T;

  const values = raw<Record<'duration' | 'anesthesia' | 'recovery' | 'results', string>>('treatmentValues');
  const facts = (['duration', 'anesthesia', 'recovery', 'results'] as const).map((key) => ({ label: d(`treatmentInfo.${key}`), value: values[key] }));
  const benefits = raw<{ title: string; desc: string }[]>('benefits.items');
  const faceAreas = raw<Area[]>('targetAreas.areas');
  const bodyAreas = raw<Area[]>('bodyAreas.areas');
  const types = raw<{ type: string; areas: string; desc: string }[]>('fillerTypes.types');

  const toPicker = (area: Area, points: Record<number, readonly Point[]>): PickerArea => ({ ...area, id: String(area.id), points: points[area.id] });

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging', href: '/antiaging' }, { navKey: 'filler' }]}
        title={t('antiaging.filler.name')}
        nameEn={t('antiaging.filler.fullName')}
        tagline={t('antiaging.filler.tagline')}
        description={t('antiaging.filler.description')}
        media={{ kind: 'photo', src: '/images/treatments/filler-products.webp', alt: d('heroImageAlt') }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={d('hero.description')} facts={facts} />

      {/* 필러 금액은 가격 안내의 필러 줄을 그대로 보여 준다(금액 원본 한 곳). 모양은 다른 시술의 PriceTable 과 같게 맞춘다. */}
      <GuidePriceSection categoryId="filler" />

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
          <SectionHeading title={t('common.targetAreas')} lead={d('targetAreas.subtitle')} className="mb-8 md:mb-12" />
          <AreaPicker
            image={{ src: '/images/treatments/filler-areas.webp', alt: t('antiaging.filler.ui.imageAlt'), width: 1200, height: 1435 }}
            groups={FACE_GROUPS.map(({ key, ids }) => ({
              title: t(`antiaging.filler.ui.${key}`),
              areas: ids.flatMap((id) => faceAreas.filter((area) => area.id === id)).map((area) => toPicker(area, FACE_POINTS)),
            }))}
            hint={t('antiaging.filler.ui.interactionHint')}
          />
        </div>
      </section>

      {/* 바디 필러 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('bodyAreas.title')} eyebrow="Body Filler" lead={d('bodyAreas.subtitle')} className="mb-8 md:mb-12" />
          <AreaPicker
            image={{ src: '/images/treatments/filler-body-areas.webp', alt: d('bodyAreas.imageAlt'), width: 1000, height: 1228 }}
            groups={[{ areas: bodyAreas.map((area) => toPicker(area, BODY_POINTS)) }]}
            note={d('bodyAreas.notice')}
            hint={t('antiaging.filler.ui.interactionHint')}
          />
        </div>
      </section>

      {/* 부위별 경도와 녹일 수 있다는 점 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <div className="grid gap-6 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <SectionHeading title={d('fillerTypes.title')} lead={d('fillerTypes.subtitle')} />
            <ul>
              {types.map((item, i) => (
                <li key={item.type} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 border-t border-secondary/15 py-5 last:border-b sm:grid-cols-[8rem_7rem_1fr_1fr] md:py-6">
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{item.type}</h3>
                  {/* 뒤로 갈수록 단단하다 */}
                  <span aria-hidden="true" className="flex gap-1">
                    {types.map((_, bar) => (
                      <span key={bar} className={`h-2 w-7 rounded-full ${bar <= i ? 'bg-primary-ink' : 'bg-secondary/15'}`} />
                    ))}
                  </span>
                  <span className="col-span-2 text-body font-bold text-mono sm:col-span-1">{item.areas}</span>
                  <span className="col-span-2 text-body text-mono sm:col-span-1">{item.desc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-14 grid gap-6 md:mt-24 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <SectionHeading title={d('safety.title')} lead={d('safety.subtitle')} />
            <ProcessSteps steps={raw<{ title: string; desc: string }[]>('safety.steps')} />
          </div>
        </div>
      </section>

      {/* 시술 과정 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} className="mb-6 md:mb-10" />
          <ProcessSteps steps={raw<{ title: string; desc: string }[]>('process.items')} />
        </div>
      </section>

      {/* 시술 정보 — 시간·마취·회복·지속 기간은 첫 화면에 있다 */}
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
      <RelatedColumns path="/antiaging/filler" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="filler" />

      <TreatmentFaq title={d('faq.title')} eyebrow="FAQ" items={raw<{ q: string; a: string }[]>('faqs.items')} idPrefix="filler" />

      <TreatmentCta title={d('cta.title')} eyebrow="Consultation" description={d('cta.description')} bookLabel={t('common.onlineConsultation')} />

      <RelatedTreatments title={tCommon('relatedTreatments')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

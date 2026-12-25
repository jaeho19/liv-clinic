'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Link } from '@/i18n/routing';
import { TREATMENTS } from '@/lib/constants';
import { PriceTable } from '@/components/ui';
import {
  InfoColumns, ProcessSteps, RelatedTreatments, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

interface CourseTimelineItem {
  session: string;
  week: string;
  effect: number;
  desc: string;
}

interface ProductItem {
  name: string;
  desc: string;
  feature: string;
}

interface TitleDesc {
  title: string;
  desc: string;
}

interface TreatmentValues {
  duration: string;
  anesthesia: string;
  recovery: string;
  results: string;
}

/** 회차별 효과 — 막대 길이가 번역 파일에 적힌 값(%)이다 */
const CourseBars = ({ items }: { items: CourseTimelineItem[] }) => (
  <ol>
    {items.map((item, i) => (
      <li key={i} className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-x-3 border-t border-border py-4 last:border-b sm:grid-cols-[8rem_1fr_5rem] sm:gap-x-6 md:py-5">
        <span>
          <span className="block font-bold text-secondary md:text-lg">{item.session}</span>
          <span className="block text-small text-mono-light">{item.week}</span>
        </span>
        <span>
          <span className="block text-body text-mono">{item.desc}</span>
          <span aria-hidden="true" className="mt-2 block h-2 overflow-hidden rounded-full bg-linen">
            <motion.span
              className="block h-full rounded-full bg-primary-ink"
              initial={{ width: 0 }}
              whileInView={{ width: `${item.effect}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: i * 0.15, ease: 'easeOut' }}
            />
          </span>
        </span>
        <span dir="ltr" className="text-end text-lg font-bold text-secondary md:text-2xl">{`${item.effect}%`}</span>
      </li>
    ))}
  </ol>
);

export default function SkinboosterDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.antiaging.skinbooster, 'skinbooster', locale);
  const d = (key: string) => t(`antiaging.skinbooster.detail.${key}`);

  const benefits = t.raw('antiaging.skinbooster.detail.benefits.items') as TitleDesc[];
  const effects = t.raw('antiaging.skinbooster.detail.effects.items') as TitleDesc[];
  const products = t.raw('antiaging.skinbooster.detail.products.items') as ProductItem[];
  const steps = t.raw('antiaging.skinbooster.detail.process.items') as TitleDesc[];
  const course = t.raw('antiaging.skinbooster.detail.courseTimeline.items') as CourseTimelineItem[];
  const idealFor = t.raw('antiaging.skinbooster.detail.idealFor.items') as string[];
  const cautions = t.raw('antiaging.skinbooster.detail.cautions.items') as string[];
  const faqs = t.raw('antiaging.skinbooster.detail.faqs.items') as { q: string; a: string }[];
  const values = t.raw('antiaging.skinbooster.detail.treatmentValues') as TreatmentValues;
  const facts = (['duration', 'anesthesia', 'recovery', 'results'] as const).map((key) => ({
    label: d(`treatmentInfo.labels.${key}`),
    value: values[key],
  }));

  const medicalQA = useLocalizedMedicalQA();
  const relatedQA = medicalQA.find((qa) => qa.relatedTreatments?.some((id) => (id as string) === 'skinbooster'));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging', href: '/antiaging' }, { navKey: 'skinbooster' }]}
        title={t('antiaging.skinbooster.name')}
        nameEn={t('antiaging.skinbooster.fullName')}
        tagline={t('antiaging.skinbooster.tagline')}
        description={t('antiaging.skinbooster.description')}
        media={{
          kind: 'photo',
          src: '/images/Gemini_Generated_Image_a2ghqha2ghqha2gh.png',
          alt: d('heroImageAlt'),
          // 1.1배는 사진 오른쪽 아래 끝의 생성 표시(별 모양)를 칸 밖으로 보내려는 것 — 예전 세로 칸에서도 잘려 있었다
          focus: 'object-[60%_35%] origin-top-left scale-110',
        }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={t('antiaging.skinbooster.description')} facts={facts} priceId="skinbooster" />

      <PriceTable treatmentId="skinbooster" />

      {/* 장점과 효과 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <SectionHeading title={d('benefits.title')} />
            <RowList rows={benefits.map((item) => ({ title: item.title, body: item.desc }))} />
          </div>

          <h3 className="mb-4 mt-10 text-lg font-bold text-primary-ink md:mt-14">{d('effects.title')}</h3>
          <dl className="grid border-border md:grid-cols-3 md:gap-x-10 md:border-t">
            {effects.map((item) => (
              <div key={item.title} className="border-t border-border py-4 md:border-t-0 md:py-6">
                <dt className="text-lg font-bold text-secondary">{item.title}</dt>
                <dd className="mt-0.5 text-body text-mono">{item.desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 제품 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('products.title')} lead={d('products.subtitle')} />
          <ul>
            {products.map((product) => (
              <li key={product.name} className="grid gap-x-6 gap-y-1 border-t border-secondary/15 py-5 last:border-b sm:grid-cols-3 sm:items-baseline md:py-6">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{product.name}</h3>
                <p className="text-body text-mono">{product.desc}</p>
                <p className="text-body font-bold text-primary-ink">{product.feature}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 시술 과정과 코스 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} className="mb-6 md:mb-10" />
          <ProcessSteps steps={steps} />

          <div className="mt-14 grid gap-8 md:mt-24 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <SectionHeading title={d('treatmentCourse.title')} lead={d('treatmentCourse.subtitle')} size="h2" />
            <div>
              <CourseBars items={course} />
              <p className="mt-4 text-body font-bold text-secondary md:mt-6">{d('treatmentCourse.maintenanceNote')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 시술 정보 — 시간·마취·회복·효과는 첫 화면 아래 줄에 있다 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} />
          <InfoColumns
            className="mt-8 md:mt-12"
            columns={[
              { title: t('common.recommended'), items: idealFor },
              { title: t('common.precautions'), items: cautions },
            ]}
          />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/antiaging/skinbooster" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="skinbooster" />

      <TreatmentFaq title={d('faqTitle')} items={faqs} idPrefix="skinbooster">
        {relatedQA && (
          <Link
            href={`/medical#${relatedQA.id}`}
            className="mt-6 inline-flex min-h-11 items-center gap-2 text-body font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
          >
            {relatedQA.question}
          </Link>
        )}
      </TreatmentFaq>

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={d('cta.buttonOnline')} />

      <RelatedTreatments title={tCommon('relatedTreatments')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

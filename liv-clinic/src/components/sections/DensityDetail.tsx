'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Link } from '@/i18n/routing';
import { PriceTable } from '@/components/ui';
import {
  ComparisonTable, DeviceStage, EffectTimeline, Figures, InfoColumns, PhotoBand, ProcessSteps, RelatedTreatments, RowList, SectionHeading,
  TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

type LayerLabels = Record<'epidermis' | 'dermis' | 'subcutaneous' | 'smas', string>;

// 고주파가 닿는 자리. 진피층에 같은 간격으로 고르게 놓는다.
const HEAT_POINTS = [90, 130, 170, 210, 250];

// 피부 단면 그림. 색과 크기는 울쎄라 페이지의 깊이 그림과 같다.
const HeatLayerDiagram = ({ labels }: { labels: LayerLabels }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="-16 20 376 260" className="h-auto w-full" direction="ltr">
    <rect x="55" y="30" width="300" height="40" fill="#f5e6df" />
    <rect x="55" y="70" width="300" height="70" fill="#e8d4c8" />
    <rect x="55" y="140" width="300" height="60" fill="#d4b8a8" />
    <rect x="55" y="200" width="300" height="70" fill="#b4988d" />

    {[
      { y: 54, text: labels.epidermis },
      { y: 109, text: labels.dermis },
      { y: 174, text: labels.subcutaneous },
      { y: 239, text: labels.smas },
    ].map((layer) => (
      <text key={layer.y} x="343" y={layer.y} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{layer.text}</text>
    ))}

    <path d="M50 71 H44 V139 H50" fill="none" stroke="#8a6656" strokeWidth="1" />
    <text x="36" y="109" className="text-xs font-medium" fill="#8a6656" textAnchor="end">RF</text>

    {HEAT_POINTS.map((x, i) => (
      <g key={x}>
        <motion.line
          x1={x} y1="30" x2={x} y2="105"
          stroke="#a8641c"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: i * 0.12, ease: 'easeOut' }}
        />
        <motion.circle
          cx={x} cy="105" r="8"
          fill="#f3b562"
          stroke="#a8641c"
          strokeWidth="1.5"
          initial={{ scale: 0.4, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.5 + i * 0.12 }}
        />
      </g>
    ))}
  </svg>
);

interface TimelineItem {
  time: string;
  effect: string;
  desc: string;
}

type ComparisonRow = Record<'feature' | 'density' | 'ulthera' | 'thermage', string>;

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** 번역 문구의 <br /> 을 줄바꿈으로 바꾼다(첫 화면과 상담 안내는 글자만 받는다) */
const lines = (html: string) => html.replace(/\s*<br\s*\/?>\s*/g, '\n');

export default function DensityDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.density, 'density', locale);
  const d = (key: string) => t(`lifting.density.detail.${key}`);
  const raw = (key: string) => t.raw(`lifting.density.detail.${key}`) as string;

  const layerLabels = t.raw('lifting.density.detail.illustrations.diagram') as LayerLabels;
  const timelineItems = t.raw('lifting.density.detail.timeline.items') as TimelineItem[];
  const comparisonHeaders = t.raw('lifting.density.detail.comparison.headers') as ComparisonRow;
  const comparisonRows = t.raw('lifting.density.detail.comparison.rows') as ComparisonRow[];
  const faqs = [...treatment.faqs, ...(t.raw('lifting.density.detail.extendedFaqs') as { q: string; a: string }[])];
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const hasMedicalQA = medicalQA.some((qa) => qa.relatedTreatments?.some((id) => (id as string) === 'density'));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'density' }]}
        title={d('hero.title')}
        nameEn="Density"
        tagline={d('hero.badge')}
        description={lines(raw('hero.description'))}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_density.png', alt: d('hero.title') }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={raw('about.description')} facts={facts} priceId="density" />

      <PriceTable treatmentId="density" />

      {/* 덴서티란? — 네 층 그림과 고주파의 원리 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={raw('about.description')} />
          </p>

          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <figure>
              <HeatLayerDiagram labels={layerLabels} />
              <figcaption className="mt-3 pl-[19%] text-small text-mono">
                <span className="font-bold text-secondary">{d('hero.stats.layers.value')}</span> {d('hero.stats.layers.label')}
              </figcaption>
            </figure>
            <div>
              <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.rfPrinciple.title')}</p>
              <RowList
                rows={(['rf', 'uniform', 'synergy'] as const).map((key) => ({
                  title: d(`about.rfPrinciple.cards.${key}.title`),
                  body: d(`about.rfPrinciple.cards.${key}.desc`),
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 왜 덴서티인가 — 본체는 첫 화면에 있으므로 여기에는 손에 쥐는 핸드피스를 둔다 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <div className="grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <DeviceStage
              src="/images/equipment/density-front2.png"
              alt={treatment.name}
              floor={false}
              sizes="(min-width: 1024px) 460px, 100vw"
              // 사진의 오른쪽 끝에서 선이 잘려 있다 — 칸 끝에 붙여야 화면 밖으로 이어져 보인다
              className="aspect-[4/3] rounded-2xl lg:aspect-[4/5] [&_img]:pr-0 [&_img]:object-right"
            />
            <div>
              <SectionHeading title={d('whyDensity.title')} eyebrow={d('whyDensity.sectionLabel')} lead={t('lifting.density.tagline')} className="mb-6 md:mb-10" />
              <RowList
                rows={(['rf', 'affordable', 'cooling'] as const).map((key) => ({
                  title: d(`whyDensity.cards.${key}.title`),
                  body: <Rich html={raw(`whyDensity.cards.${key}.desc`)} />,
                }))}
              />
            </div>
          </div>

          <h3 className="mb-4 mt-10 text-lg font-bold text-primary-ink md:mt-14">{d('whyDensity.clinicalBanner.label')}</h3>
          {/* 아랍어에서 RF·2.45GHz 같은 로마자 값이 이름표와 반대쪽으로 가지 않게 오른쪽에 맞춘다 */}
          <Figures
            className="rtl:[&_dd]:text-right"
            items={(['energy', 'precision', 'duration', 'effect'] as const).map((key) => ({
              label: d(`whyDensity.clinicalBanner.stats.${key}.label`),
              value: d(`whyDensity.clinicalBanner.stats.${key}.value`),
            }))}
          />
        </div>
      </section>

      {/* 장비 비교 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('compare.title')} eyebrow={d('compare.sectionLabel')} lead={d('compare.subtitle')} className="mb-8 md:mb-12" />
          <ComparisonTable
            headers={(['feature', 'density', 'ulthera', 'thermage'] as const).map((key) => comparisonHeaders[key])}
            rows={comparisonRows.map((row) => [row.feature, row.density, row.ulthera, row.thermage])}
          />

          <div className="mt-8 grid gap-2 md:mt-10 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <h3 className="text-lg font-bold text-secondary md:text-xl">{d('compare.combinationNote.title')}</h3>
            <p className="text-body leading-relaxed text-mono">{d('compare.combinationNote.desc')}</p>
          </div>
        </div>
      </section>

      {/* 리브성형외과의 덴서티 — 얼굴선을 짚으며 상담하는 사진 */}
      <PhotoBand
        title={d('livDifference.title')}
        eyebrow={d('livDifference.sectionLabel')}
        image="/images/home/value-natural.webp"
        rows={(['custom', 'genuine', 'specialist'] as const).map((key) => ({
          title: d(`livDifference.cards.${key}.title`),
          body: d(`livDifference.cards.${key}.desc`),
        }))}
      />

      {/* 시술 과정과 효과 시기 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={tCommon('process')} eyebrow={d('processSection.sectionLabel')} className="mb-6 md:mb-10" />
          <ProcessSteps steps={treatment.process} />

          <SectionHeading
            title={tCommon('timeline')}
            eyebrow={d('timelineSection.sectionLabel')}
            lead={d('timelineSection.subtitle')}
            className="mb-6 mt-14 md:mb-10 md:mt-20"
          />
          <EffectTimeline items={timelineItems} />
        </div>
      </section>

      {/* 시술 정보 — 부위, 추천, 주의사항 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} eyebrow={d('treatmentInfo.sectionLabel')} />
          <InfoColumns
            className="mt-8 md:mt-12"
            columns={[
              { title: t('common.targetAreas'), items: [treatment.targetAreas.join(' · ')] },
              { title: t('common.recommended'), items: treatment.idealFor },
              { title: t('common.precautions'), items: treatment.cautions },
            ]}
          />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/density" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="density" />

      <TreatmentFaq title={d('faq.title')} eyebrow={d('faq.sectionLabel')} items={faqs} idPrefix="density">
        {hasMedicalQA && (
          <p className="mt-6 flex flex-wrap items-center gap-x-4 text-body text-mono">
            {d('faq.moreInfo')}
            <Link
              href="/medical"
              className="inline-flex min-h-11 items-center font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
            >
              {d('faq.viewMedicalQA')}
            </Link>
          </p>
        )}
      </TreatmentFaq>

      <TreatmentCta
        title={d('cta.title')}
        eyebrow={d('cta.sectionLabel')}
        description={lines(raw('cta.description'))}
        bookLabel={d('cta.bookConsultation')}
        hours={`${d('cta.businessHours')} · ${d('cta.location')}`}
      />

      <RelatedTreatments title={d('related.title')} eyebrow={d('related.sectionLabel')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

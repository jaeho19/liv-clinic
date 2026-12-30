'use client';

import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { PriceTable } from '@/components/ui';
import {
  ComparisonTable, InfoColumns, ProcessSteps, RelatedTreatments, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';
import ShurinkDepths from './ShurinkDepths';

/** 1초 동안의 샷 수를 점으로 견준다 */
const SPEEDS = [
  { name: 'legacyHifu', shots: 'shotsLegacy', time: 'timeLegacy', dots: 2, dot: 'bg-primary' },
  { name: 'shurinkLabel', shots: 'shotsShurink', time: 'timeShurink', dots: 7, dot: 'bg-primary-ink' },
] as const;

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

const stripTags = (html: string) => html.replace(/<[^>]+>/g, '');

export default function ShurinkDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.shurink, 'shurink', locale);
  const d = (key: string) => t(`lifting.shurink.detail.${key}`);
  const ui = (key: string) => t(`lifting.shurink.ui.${key}`);
  const raw = (key: string) => t.raw(`lifting.shurink.detail.${key}`) as string;

  const comparisonRows = t.raw('lifting.shurink.detail.comparison.rows') as { item: string; ulthera: string; shurink: string }[];
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const relatedQA = medicalQA
    .filter((qa) => qa.relatedTreatments?.some((id) => (id as string) === 'shurink' || (id as string) === 'ulthera'))
    .slice(0, 3);

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'shurink' }]}
        title={d('hero.title')}
        nameEn="Shurink"
        tagline={treatment.tagline}
        description={stripTags(raw('hero.description'))}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_shurink.png', alt: treatment.name }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={raw('about.description')} facts={facts} priceId="shurink" />

      <PriceTable treatmentId="shurink" />

      {/* 슈링크란? — HIFU 원리 세 단계와 카트리지 네 가지를 한 모형으로 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={raw('about.description')} />
          </p>

          <ShurinkDepths />
        </div>
      </section>

      {/* 슈링크의 장점 — 장비 윗부분을 가까이 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          {/* 아래가 잘린 확대 사진이라 바닥이나 안여백이 있는 DeviceStage 대신 칸 아래에 붙인다 */}
          <div className="device-stage-plain relative isolate aspect-square overflow-hidden rounded-2xl md:aspect-[3/2] lg:aspect-[4/5]">
            <Image
              src="/images/treatments/shurink-closeup.webp"
              alt={treatment.name}
              fill
              sizes="(min-width: 1024px) 480px, 100vw"
              className="object-contain object-bottom mix-blend-multiply"
            />
          </div>
          <div>
            <SectionHeading title={d('advantages.titlePlain')} lead={d('advantages.subtitle')} className="mb-6 md:mb-10" />
            <RowList rows={treatment.benefits.map((benefit) => ({ title: benefit.title, body: benefit.desc }))} />
          </div>
        </div>
      </section>

      {/* 고속 연사 — 1초에 몇 샷인지 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('rapidShotSection.titlePlain')} lead={d('rapidShotSection.subtitle')} />

          <ul className="mt-8 md:mt-12">
            {SPEEDS.map((speed) => (
              <li key={speed.name} className="grid gap-3 border-t border-secondary/15 py-5 last:border-b md:grid-cols-[4fr_8fr] md:items-center md:gap-10 md:py-7 lg:gap-16">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{ui(speed.name)}</h3>
                <div>
                  <div aria-hidden="true" className="flex h-9 items-center justify-around rounded-full bg-white px-3">
                    {Array.from({ length: speed.dots }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full ${speed.dot}`} />)}
                  </div>
                  <p className="mt-3 flex flex-wrap gap-x-6 text-body text-mono">
                    <span className="font-bold text-secondary">{ui(speed.shots)}</span>
                    <span>{ui(speed.time)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <dl className="mt-8 grid gap-x-10 sm:grid-cols-3 md:mt-12">
            {(['duration', 'shotsPerSec', 'cartridges'] as const).map((key) => (
              <div key={key} className="flex flex-col py-3">
                <dt className="order-2 mt-1 font-bold text-secondary">{d(`rapidShotSection.stats.${key}.label`)}</dt>
                <dd dir="auto" className="order-1 text-start text-3xl text-secondary md:text-4xl">{d(`rapidShotSection.stats.${key}.value`)}</dd>
                {key !== 'duration' && <dd className="order-3 text-small text-mono">{d(`rapidShotSection.stats.${key}.desc`)}</dd>}
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 울쎄라피 프라임과 비교 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('comparison.titlePlain')} lead={d('comparison.subtitle')} className="mb-8 md:mb-12" />
          <ComparisonTable
            highlight={2}
            headers={[d('comparison.headers.feature'), d('comparison.headers.ulthera'), d('comparison.headers.shurink')]}
            rows={comparisonRows.map((row) => [row.item, row.ulthera, row.shurink])}
          />
        </div>
      </section>

      {/* 시술 과정 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} className="mb-8 md:mb-12" />
          <ProcessSteps steps={treatment.process} />
        </div>
      </section>

      {/* 시술 부위 — 그림의 점과 동그라미가 아래 다섯 부위를 가리킨다 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div>
            <SectionHeading title={d('targetAreas.title')} lead={d('targetAreas.subtitle')} />
            <p className="mt-6 border-y border-border py-5 text-lg font-bold text-secondary md:mt-10 md:text-xl">{treatment.targetAreas.join(' · ')}</p>
          </div>
          <Image
            src="/images/treatments/shurink-areas.webp"
            alt={ui('diagramAlt')}
            width={680}
            height={1040}
            sizes="(min-width: 1024px) 380px, 70vw"
            className="mx-auto h-auto w-full max-w-[260px] md:max-w-[340px] lg:max-w-[380px]"
          />
        </div>
      </section>

      {/* 시술 정보 — 추천, 주의사항(시간·마취·회복·지속은 첫 화면에 있다) */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.titlePlain')} />
          <InfoColumns
            className="mt-8 md:mt-12"
            columns={[
              { title: t('common.recommended'), items: treatment.idealFor },
              { title: d('cautions.titlePlain'), items: treatment.cautions },
            ]}
          />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/shurink" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="shurink" />

      <TreatmentFaq title={d('faq.titlePlain')} items={treatment.faqs} idPrefix="shurink">
        {relatedQA.length > 0 && (
          <div className="mt-10 md:mt-14">
            <h3 className="mb-4 text-lg font-bold text-primary-ink">{d('faq.relatedQa')}</h3>
            <div className="border-t border-border">
              {relatedQA.map((qa) => (
                <details key={qa.id} className="group border-b border-border">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-5 text-base font-bold text-secondary transition-colors hover:text-primary-ink md:text-lg [&::-webkit-details-marker]:hidden">
                    <span>{qa.question}</span>
                    <svg className="mt-1.5 h-4 w-4 shrink-0 text-primary-ink transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </summary>
                  <p className="pb-6 pe-8 text-body leading-relaxed text-mono">{qa.answer}</p>
                </details>
              ))}
            </div>
            <Link
              href="/medical"
              className="mt-6 inline-flex min-h-11 items-center gap-2 text-body font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
            >
              {d('faq.moreLink')}
            </Link>
          </div>
        )}
      </TreatmentFaq>

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={d('cta.onlineButton')} />

      <RelatedTreatments title={tCommon('relatedTreatments')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

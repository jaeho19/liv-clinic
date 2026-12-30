'use client';

import { useLocale, useTranslations } from 'next-intl';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { Link } from '@/i18n/routing';
import { StickyCtaBar, PriceTable } from '@/components/ui';
import {
  ComparisonTable, DeviceStage, EffectTimeline, Figures, InfoColumns, PhotoBand, ProcessSteps, RelatedTreatments, RowList, SectionHeading,
  TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentGuideLinks from './TreatmentGuideLinks';
import TreatmentReferences from './TreatmentReferences';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';
import UltheraDepths from './UltheraDepths';

interface TimelineItem {
  time: string;
  effect: string;
  desc: string;
}

type ComparisonRow = Record<'feature' | 'ulthera' | 'shurink' | 'thermage', string>;

const RECOMMENDED_LINES = [
  { key: 'upperFace', lines: '250-400' },
  { key: 'lowerFace', lines: '~600' },
  { key: 'fullFace', lines: '800-1,100' },
  { key: 'fullFaceNeck', lines: '~1,200' },
] as const;

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

export default function UltheraDetail() {
  const t = useTranslations('treatments');
  const tNav = useTranslations('nav');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.ulthera, 'ulthera', locale);
  const d = (key: string) => t(`lifting.ulthera.detail.${key}`);

  const timelineItems = t.raw('lifting.ulthera.detail.timeline.items') as TimelineItem[];
  const comparisonHeaders = t.raw('lifting.ulthera.detail.comparison.headers') as ComparisonRow;
  const comparisonRows = t.raw('lifting.ulthera.detail.comparison.rows') as ComparisonRow[];
  const faqs = [...treatment.faqs, ...(t.raw('lifting.ulthera.detail.faq.extended') as { q: string; a: string }[])];
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const infoColumns: { title: string; items: readonly string[] }[] = [
    { title: t('common.targetAreas'), items: [treatment.targetAreas.join(' · ')] },
    { title: t('common.recommended'), items: treatment.idealFor },
    { title: t('common.precautions'), items: treatment.cautions },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const relatedQA = medicalQA.find((qa) => qa.relatedTreatments?.some((id) => id === 'ulthera'));

  return (
    <>
      {/* Sticky CTA Bar (Mobile Only) */}
      <StickyCtaBar phoneNumber="02-797-2773" />

      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'ulthera' }]}
        title={d('hero.title')}
        nameEn="Ultherapy Prime"
        tagline={d('hero.badge')}
        description={d('hero.description')}
        media={{ kind: 'photo', src: '/images/lifting/ulthera/hero-treatment.webp', alt: d('hero.title'), focus: 'object-[38%_40%]' }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={d('about.description')} facts={facts} priceId="ulthera" />

      <PriceTable treatmentId="ulthera">
        <TreatmentGuideLinks treatmentId="ulthera" />
      </PriceTable>

      {/* 울쎄라란? — 깊이를 고르는 모형, 층별 설명, 트랜스듀서 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={d('about.description')} />
          </p>

          <UltheraDepths />
        </div>
      </section>

      {/* 왜 울쎄라피 프라임인가 — 장비 사진 하나와 세 가지 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <div className="grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <DeviceStage
              src="/images/lifting/ulthera/equipment/control-unit-stage.webp"
              alt={treatment.name}
              whiteBackground
              sizes="(min-width: 1024px) 460px, 100vw"
              className="aspect-[4/3] rounded-2xl lg:aspect-[4/5]"
            />
            <div>
              <SectionHeading title={d('whyUlthera.title')} eyebrow={d('whyUlthera.labelEn')} className="mb-6 md:mb-10" />
              <RowList
                rows={[
                  {
                    title: d('whyUlthera.cards.fda.title'),
                    body: (
                      <a
                        href="https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?id=K233996"
                        className="inline-flex items-center underline underline-offset-4 hover:text-primary-ink"
                      >
                        {d('whyUlthera.cards.fda.description')}
                      </a>
                    ),
                  },
                  { title: d('whyUlthera.cards.deepSee.title'), body: <Rich html={t.raw('lifting.ulthera.detail.whyUlthera.cards.deepSee.description') as string} /> },
                  { title: d('whyUlthera.cards.smas.title'), body: <Rich html={t.raw('lifting.ulthera.detail.whyUlthera.cards.smas.description') as string} /> },
                ]}
              />
            </div>
          </div>

          <TreatmentReferences treatmentId="ulthera" />
        </div>
      </section>

      {/* 장비 비교 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('lifting.ulthera.ui.comparisonTitle')} lead={t('lifting.ulthera.ui.comparisonSubtitle')} className="mb-8 md:mb-12" />
          <ComparisonTable
            headers={(['feature', 'ulthera', 'shurink', 'thermage'] as const).map((key) => comparisonHeaders[key])}
            rows={comparisonRows.map((row) => [row.feature, row.ulthera, row.shurink, row.thermage])}
          />

          <div className="mt-8 grid gap-2 md:mt-10 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <h3 className="text-lg font-bold text-secondary md:text-xl">{d('comparison.synergy.title')}</h3>
            <p className="text-body leading-relaxed text-mono">{d('comparison.synergy.description')}</p>
          </div>
        </div>
      </section>

      {/* 리브성형외과의 울쎄라피 프라임 — 원장이 장비 화면을 확인하는 사진(홈 "안전과 윤리"와 같은 파일) */}
      <PhotoBand
        title={d('livDifference.title')}
        eyebrow={d('livDifference.labelEn')}
        image="/images/home/value-safety.webp"
        rows={[
          { title: d('livDifference.cards.genuine.title'), body: d('livDifference.cards.genuine.description') },
          { title: d('livDifference.cards.transparency.title'), body: d('livDifference.cards.transparency.description') },
          {
            title: <Link href="/about/staff" className="inline-flex items-center underline underline-offset-4 hover:text-lamp">{tNav('aboutStaff')}</Link>,
            body: t('common.references.clinicianNote'),
          },
        ]}
      />

      {/* 시술 여정 — 탭으로 나뉘어 있던 과정과 효과 시기를 함께 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('journey.title')} />

          <h3 className="mb-4 mt-8 text-lg font-bold text-primary-ink md:mt-12">{t('common.process')}</h3>
          <ProcessSteps steps={treatment.process} />

          <h3 className="mb-4 mt-10 text-lg font-bold text-primary-ink md:mt-14">{t('common.timeline')}</h3>
          <EffectTimeline items={timelineItems} />
          <p className="mt-6 text-small text-mono-light md:mt-8">{d('timeline.note')}</p>
        </div>
      </section>

      {/* 시술 정보 — 권장 라인 수, 부위, 추천, 주의사항 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} eyebrow={d('treatmentInfo.labelEn')} />

          <h3 className="mb-4 mt-8 text-lg font-bold text-primary-ink md:mt-12">{d('treatmentInfo.recommendedLines.title')}</h3>
          <Figures items={RECOMMENDED_LINES.map(({ key, lines }) => ({ label: d(`treatmentInfo.recommendedLines.${key}`), value: lines }))} />

          <InfoColumns className="mt-10 md:mt-14" columns={infoColumns} />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/ulthera" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="ulthera" />

      <TreatmentFaq
        title={d('faq.title')}
        eyebrow={d('faq.sectionLabel')}
        items={faqs}
        idPrefix="ulthera"
        moreText={`${faqs.length - 3}${d('faq.moreButton')}`}
      >
        {relatedQA && (
          <Link
            href={`/medical#${relatedQA.id}`}
            className="mt-6 inline-flex min-h-11 items-center gap-2 text-body font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
          >
            {relatedQA.question}
          </Link>
        )}
      </TreatmentFaq>

      <TreatmentCta
        title={d('cta.title')}
        eyebrow={d('cta.labelEn')}
        description={d('cta.description')}
        bookLabel={d('cta.bookButton')}
        hours={d('cta.hours')}
      />

      <RelatedTreatments title={d('related.title')} eyebrow={d('related.labelEn')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

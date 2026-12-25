'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Link } from '@/i18n/routing';
import {
  ComparisonTable, Figures, InfoColumns, PhotoBand, ProcessSteps, RelatedTreatments, RowList, SectionHeading, TreatmentCta, TreatmentFaq,
  TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

type EnergyLayer = { label: string; value: string; desc: string };

/** 위에서 내려오는 마이크로웨이브 한 토막. 층마다 이어 그려 한 줄로 보인다. */
const Beam = ({ order, className = 'h-full' }: { order: number; className?: string }) => (
  <motion.span
    className={`absolute end-10 top-0 w-0.5 origin-top bg-[#a8641c] ${className}`}
    initial={{ scaleY: 0 }}
    whileInView={{ scaleY: 1 }}
    viewport={{ once: true }}
    transition={{ duration: 0.35, delay: order * 0.35, ease: 'linear' }}
  />
);

/** 에너지가 닿는 자리. 피하지방층의 점이 진피층보다 크다(약 80%와 약 20%). */
const HeatPoint = ({ order, className }: { order: number; className: string }) => (
  <motion.span
    className={`absolute top-1/2 rounded-full border-[1.5px] border-[#a8641c] bg-[#f3b562] ${className}`}
    initial={{ opacity: 0 }}
    whileInView={{ opacity: 1 }}
    viewport={{ once: true }}
    transition={{ duration: 0.4, delay: order * 0.35 }}
  />
);

/**
 * 에너지가 두 층에 나뉘는 그림. 색은 울쎄라 페이지의 피부 단면과 같다.
 * 층 안의 글이 언어마다 길이가 크게 달라(프랑스어는 한국어의 세 배) SVG 글자 대신 줄이 바뀌는 글로 둔다.
 */
const EnergySplitDiagram = ({ dermis, fat }: { dermis: EnergyLayer; fat: EnergyLayer }) => (
  <div className="text-[#3b2a23]">
    {/* 표피 — 접촉 냉각으로 보호하는 층 */}
    <div className="relative flex h-10 items-center gap-6 bg-[#f5e6df] px-5 md:px-7">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="h-2 w-2 rounded-full border border-[#b4988d] bg-white" />
      ))}
      <Beam order={0} />
    </div>
    <div className="relative bg-[#e8d4c8] py-5 pe-20 ps-5 md:py-6 md:ps-7">
      <p className="text-lg font-bold">{`${dermis.label} · ${dermis.value}`}</p>
      <p className="mt-0.5 text-small">{dermis.desc}</p>
      <Beam order={1} />
      <HeatPoint order={2} className="end-9 h-2.5 w-2.5 -translate-y-1/2" />
    </div>
    <div className="relative bg-[#d4b8a8] pb-6 pe-20 ps-5 pt-6 md:pb-8 md:ps-7 md:pt-8">
      <p className="text-lg font-bold">{`${fat.label} · ${fat.value}`}</p>
      <p className="mt-0.5 text-small">{fat.desc}</p>
      {/* 지방세포 */}
      <div className="mt-6 flex gap-4 md:mt-8 md:gap-5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-9 w-9 rounded-full border border-[#8a6656] bg-[#e8d4c8] md:h-11 md:w-11" />
        ))}
      </div>
      <Beam order={2} className="h-1/2" />
      <HeatPoint order={3} className="end-[1.6875rem] h-7 w-7 -translate-y-1/2" />
    </div>
  </div>
);

type ComparisonRow = Record<'feature' | 'onda' | 'hifu' | 'rf', string>;

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** 번역 문구의 <br /> 을 줄바꿈으로 바꾼다(첫 화면과 상담 안내는 글자만 받는다) */
const lines = (html: string) => html.replace(/\s*<br\s*\/?>\s*/g, '\n');

/** 휴대폰의 좁은 칸에서 '마이크로웨이/브'로 끊기지 않게 줄이 바뀔 자리를 알려 준다 */
const breakable = (text: string) => text.replace('마이크로웨이브', '마이크로\u200b웨이브');

export default function OndaDetail() {
  const t = useTranslations('treatments');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.onda, 'onda', locale);
  const d = (key: string) => t(`lifting.onda.detail.${key}`);
  const raw = (key: string) => t.raw(`lifting.onda.detail.${key}`) as string;

  const mechanismSteps = t.raw('lifting.onda.detail.mechanism.steps') as { title: string; desc: string }[];
  const energySplit = t.raw('lifting.onda.detail.mechanism.energySplit') as Record<'dermis' | 'fat', EnergyLayer>;
  const comparisonColumns = t.raw('lifting.onda.detail.positioning.comparison.columns') as Record<'onda' | 'hifu' | 'rf', string>;
  const comparisonRows = Object.values(t.raw('lifting.onda.detail.positioning.comparison.rows') as Record<string, ComparisonRow>);
  const areaTimes = t.raw('lifting.onda.detail.durationByArea.items') as { area: string; time: string }[];
  const faqs = [...treatment.faqs, ...(t.raw('lifting.onda.detail.extendedFaqs') as { q: string; a: string }[])];
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const hasMedicalQA = medicalQA.some((qa) => qa.relatedTreatments?.some((id) => (id as string) === 'onda'));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'onda' }]}
        title={d('hero.title')}
        nameEn="ONDA"
        tagline={d('hero.badge')}
        description={lines(raw('hero.description'))}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_onda.png', alt: d('hero.deviceImageAlt') }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={raw('about.description')} facts={facts} />

      {/* 부위별 시술 시간 — 온다는 가격표가 없어 그 자리에 둔다. 한눈에 보기와 '온다란?'이 같은 문장이라 바로 붙지 않게 하는 구실도 한다. */}
      <section className="bg-background py-12 md:py-20">
        <div className="container-custom grid gap-6 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('durationByArea.title')} eyebrow={d('durationByArea.sectionLabel')} size="h2" />
          <div>
            <Figures className="md:grid-cols-2!" items={areaTimes.map((item) => ({ label: item.area, value: item.time }))} />
            <p className="mt-4 text-small text-mono-light">{d('durationByArea.note')}</p>
          </div>
        </div>
      </section>

      {/* 온다란? — 에너지가 나뉘는 그림과 작용 원리 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={raw('about.description')} />
          </p>

          <div className="mt-14 grid gap-8 md:mt-20 lg:grid-cols-2 lg:gap-16">
            <div>
              <SectionHeading title={d('mechanism.title')} eyebrow={d('mechanism.sectionLabel')} lead={d('mechanism.subtitle')} size="h2" className="mb-6 md:mb-8" />
              <EnergySplitDiagram dermis={energySplit.dermis} fat={energySplit.fat} />
              <p className="mt-5 text-small text-mono">
                <span className="block font-bold text-secondary">{d('mechanism.cooling.title')}</span>
                {d('mechanism.cooling.desc')}
              </p>
            </div>
            <RowList
              className="self-end"
              rows={mechanismSteps.map((step, i) => ({
                title: (
                  <span className="flex items-baseline gap-3">
                    <span className="font-serif text-2xl font-normal text-primary-ink lining-nums">{i + 1}</span>
                    {step.title}
                  </span>
                ),
                body: step.desc,
              }))}
            />
          </div>
        </div>
      </section>

      {/* 어떤 경우에 온다인가요? — 두 경우와 에너지 비교 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <div className="grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <SectionHeading title={d('positioning.title')} eyebrow={d('positioning.sectionLabel')} lead={d('positioning.subtitle')} />
            <RowList
              rows={(['onda', 'hifuRf'] as const).map((key) => ({
                title: d(`positioning.cards.${key}.title`),
                body: d(`positioning.cards.${key}.desc`),
              }))}
            />
          </div>

          <div className="mt-10 md:mt-14">
            <ComparisonTable
              headers={[d('positioning.comparison.header'), comparisonColumns.onda, comparisonColumns.hifu, comparisonColumns.rf]}
              rows={comparisonRows.map((row) => [row.feature, breakable(row.onda), row.hifu, row.rf])}
            />
            <p className="mt-6 max-w-4xl text-small text-mono-light">{d('positioning.comparison.note')}</p>
          </div>
        </div>
      </section>

      {/* 리브성형외과의 온다 — 원장이 진료 기록을 보는 사진 */}
      <PhotoBand
        title={d('livDifference.title')}
        eyebrow={d('livDifference.sectionLabel')}
        image="/images/home/program-antiaging.webp"
        focus="object-[56%_40%]"
        rows={(['specialist', 'custom', 'safety'] as const).map((key) => ({
          title: d(`livDifference.cards.${key}.title`),
          body: d(`livDifference.cards.${key}.desc`),
        }))}
      />

      {/* 시술 과정 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} eyebrow={d('processSection.sectionLabel')} className="mb-6 md:mb-10" />
          <ProcessSteps steps={treatment.process} />
        </div>
      </section>

      {/* 시술 정보 — 첫 화면에 있던 세 값, 부위, 추천, 주의사항 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} eyebrow={d('treatmentInfo.sectionLabel')} className="mb-8 md:mb-12" />
          {/* 아랍어에서 RF·2.45GHz 같은 로마자 값이 이름표와 반대쪽으로 가지 않게 오른쪽에 맞춘다 */}
          <Figures
            className="rtl:[&_dd]:text-right"
            items={(['frequency', 'anesthesia', 'downtime'] as const).map((key) => ({
              label: d(`hero.stats.${key}.label`),
              value: d(`hero.stats.${key}.value`),
            }))}
          />
          <InfoColumns
            className="mt-10 md:mt-14"
            columns={[
              { title: t('common.targetAreas'), items: [treatment.targetAreas.join(' · ')] },
              { title: t('common.recommended'), items: treatment.idealFor },
              { title: t('common.precautions'), items: treatment.cautions },
            ]}
          />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/onda" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="onda" />

      <TreatmentFaq title={d('faq.title')} eyebrow={d('faq.sectionLabel')} items={faqs} idPrefix="onda">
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

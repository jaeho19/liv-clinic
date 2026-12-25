'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { PriceTable } from '@/components/ui';
import {
  ComparisonTable, EffectTimeline, Figures, InfoColumns, PhotoBand, ProcessSteps, RelatedTreatments, RowList, SectionHeading,
  TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentGuideLinks from './TreatmentGuideLinks';
import TreatmentReferences from './TreatmentReferences';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

const LAYERS = [
  { key: 'epidermis', y: 80, height: 36, fill: '#f5e6df' },
  { key: 'dermis', y: 116, height: 84, fill: '#e8d4c8' },
  { key: 'subcutaneous', y: 200, height: 60, fill: '#d4b8a8' },
  { key: 'fascia', y: 260, height: 50, fill: '#b4988d' },
] as const;

/** 진피층의 콜라겐 결 */
const FIBERS = [140, 158, 176];

/** 고주파가 진피층을 데우는 그림. 온도 눈금은 왼쪽 바깥, 층 이름은 층 안 오른쪽에 둔다. */
const RfDiagram = ({ skinLayers }: { skinLayers: Record<string, string> }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="-16 4 376 316" className="mx-auto h-auto w-full max-w-xl lg:max-w-none" direction="ltr">
    <rect x="115" y="14" width="90" height="44" rx="10" fill="#8a6656" />
    <rect x="128" y="58" width="64" height="20" rx="4" fill="#3b2a23" />

    {LAYERS.map((layer) => (
      <g key={layer.key}>
        <rect x="55" y={layer.y} width="300" height={layer.height} fill={layer.fill} />
        <text x="343" y={layer.y + layer.height / 2 + 4} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{skinLayers[layer.key]}</text>
      </g>
    ))}

    <motion.g initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8 }}>
      <path d="M128 80 L192 80 L214 128 L106 128 Z" fill="#f3b562" fillOpacity="0.35" />
      <ellipse cx="160" cy="158" rx="82" ry="34" fill="#f3b562" fillOpacity="0.45" />
      <ellipse cx="160" cy="158" rx="54" ry="22" fill="#f3b562" fillOpacity="0.65" />
    </motion.g>
    {FIBERS.map((y, i) => (
      <motion.path
        key={y}
        d={`M92 ${y} q17 -8 34 0 t34 0 t34 0 t34 0`}
        fill="none"
        stroke="#a8641c"
        strokeWidth="2"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay: 0.4 + i * 0.2, ease: 'easeOut' }}
      />
    ))}

    <line x1="44" y1="158" x2="80" y2="158" stroke="#8a6656" strokeWidth="1" strokeDasharray="2 3" />
    <text x="40" y="162" className="text-xs font-medium" fill="#8a6656" textAnchor="end">65-75°C</text>
  </svg>
);

interface TimelineItem {
  time: string;
  effect: string;
  desc: string;
}

type ComparisonRow = Record<'feature' | 'flx' | 'cpt' | 'nxt', string>;

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** 공용 첫 화면·상담 안내는 글자만 받는다(줄바꿈은 whitespace-pre-line 으로 산다) */
const brToNewline = (html: string) => html.replace(/<br\s*\/?>/gi, '\n');

/** '900/600/400'이 좁은 칸에서 숫자 가운데가 아니라 빗금 뒤에서 꺾이게 한다 */
const breakable = (text: string) => text.replaceAll('/', '/\u200b');

export default function ThermageDetail() {
  const t = useTranslations('treatments');
  const tNav = useTranslations('nav');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.thermage, 'thermage', locale);
  const d = (key: string) => t(`lifting.thermage.detail.${key}`);
  const raw = (key: string) => t.raw(`lifting.thermage.detail.${key}`) as string;

  const skinLayers = t.raw('lifting.thermage.detail.skinLayers') as Record<string, string>;
  const rfSteps = t.raw('lifting.thermage.detail.about.rfPrinciple.steps') as { num: string; title: string; desc: string }[];
  const tipItems = t.raw('lifting.thermage.detail.tips.items') as { shots: string; area: string; desc: string }[];
  const eyeBenefits = t.raw('lifting.thermage.detail.tipsSection.eye.benefits') as string[];
  const comparisonHeaders = t.raw('lifting.thermage.detail.comparison.headers') as ComparisonRow;
  const comparisonRows = t.raw('lifting.thermage.detail.comparison.rows') as ComparisonRow[];
  const timelineItems = t.raw('lifting.thermage.detail.timeline.items') as TimelineItem[];
  const faqs = [...treatment.faqs, ...(t.raw('lifting.thermage.detail.faq.extendedFaqs') as { q: string; a: string }[])];
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const relatedQA = medicalQA.find((qa) => qa.relatedTreatments?.some((id) => id === 'thermage'));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'thermage' }]}
        title={d('hero.title')}
        nameEn="Thermage FLX"
        tagline={treatment.tagline}
        description={brToNewline(raw('hero.description'))}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_thermage-stage.png', alt: treatment.name }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={d('about.description')} facts={facts} priceId="thermage" />

      <PriceTable treatmentId="thermage">
        <TreatmentGuideLinks treatmentId="thermage" />
      </PriceTable>

      {/* 써마지란? — 고주파 원리 그림과 세 단계 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">{d('about.description')}</p>

          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <RfDiagram skinLayers={skinLayers} />
            <div>
              <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.rfPrinciple.title')}</p>
              <RowList
                rows={rfSteps.map((step) => ({
                  title: <span className="flex gap-3"><span className="font-serif text-primary-ink lining-nums">{step.num}</span><span>{step.title}</span></span>,
                  body: step.desc,
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 왜 써마지 FLX인가 — 장비 화면과 핸드피스를 가까이 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <div className="grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            {/* 아래가 잘린 확대 사진이라 바닥이나 안여백이 있는 DeviceStage 대신 칸 아래에 붙인다 */}
            <div className="device-stage-plain relative isolate aspect-square overflow-hidden rounded-2xl md:aspect-[3/2] lg:aspect-[4/5]">
              <Image
                src="/images/treatments/thermage-closeup.webp"
                alt={treatment.name}
                fill
                sizes="(min-width: 1024px) 480px, 100vw"
                className="object-contain object-bottom mix-blend-multiply"
              />
            </div>
            <div>
              <SectionHeading title={d('whyThermage.title')} eyebrow={d('whyThermage.sectionLabel')} className="mb-6 md:mb-10" />
              <RowList
                rows={(['accuRep', 'comfortPulse', 'collagenRemodeling'] as const).map((key) => ({
                  title: d(`whyThermage.cards.${key}.title`),
                  body: <Rich html={raw(`whyThermage.cards.${key}.desc`)} />,
                }))}
              />
            </div>
          </div>

          <TreatmentReferences treatmentId="thermage" />
        </div>
      </section>

      {/* 부위별 팁 — 병원 팁은 600샷(얼굴)·225샷(눈가) 두 가지뿐(2026-11-25 병원 정정). 써마지 아이는 225 팁 이야기라 이어 둔다. */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <SectionHeading title={d('tipsSection.title')} eyebrow={d('tipsSection.sectionLabel')} lead={d('tipsSection.subtitle')} />
            <ul>
              {tipItems.map((tip) => (
                <li key={tip.shots} className="grid grid-cols-[6rem_1fr] items-center gap-4 border-t border-border py-5 last:border-b md:grid-cols-[9rem_1fr] md:gap-6 md:py-6">
                  <span className="text-4xl text-secondary md:text-5xl">{tip.shots}</span>
                  <span>
                    <span className="block text-lg font-bold text-secondary md:text-xl">{tip.area}</span>
                    <span className="mt-1 block text-body text-mono">{tip.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-12 grid gap-6 md:mt-16 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div>
              {d('tipsSection.eye.sectionLabel').toLowerCase() !== d('tipsSection.eye.title').toLowerCase() && (
                <p className="mb-1 font-serif text-lg text-primary-ink">{d('tipsSection.eye.sectionLabel')}</p>
              )}
              <h3 className="text-xl font-bold text-secondary md:text-2xl">{d('tipsSection.eye.title')}</h3>
            </div>
            <div>
              <p className="text-body leading-relaxed text-mono md:text-lg">{d('tipsSection.eye.desc')}</p>
              <ul className="mt-6 grid gap-x-6 sm:grid-cols-3">
                {eyeBenefits.map((benefit) => (
                  <li key={benefit} className="border-t border-border py-3 font-bold text-secondary">{benefit}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 세대별 비교 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading
            title={d('generationCompare.title')}
            eyebrow={d('generationCompare.sectionLabel')}
            lead={d('generationCompare.subtitle')}
            className="mb-8 md:mb-12"
          />
          <ComparisonTable
            headers={(['feature', 'flx', 'cpt', 'nxt'] as const).map((key) => comparisonHeaders[key])}
            rows={comparisonRows.map((row) => [row.feature, row.flx, row.cpt, row.nxt].map(breakable))}
          />
        </div>
      </section>

      {/* 리브성형외과의 써마지 */}
      <PhotoBand
        title={d('livDifference.title')}
        eyebrow={d('livDifference.sectionLabel')}
        image="/images/home/value-tailored.webp"
        rows={[
          { title: d('livDifference.cards.genuine.title'), body: d('livDifference.cards.genuine.desc') },
          { title: d('livDifference.cards.transparent.title'), body: d('livDifference.cards.transparent.desc') },
          {
            title: <Link href="/about/staff" className="inline-flex items-center underline underline-offset-4 hover:text-lamp">{tNav('aboutStaff')}</Link>,
            body: t('common.references.clinicianNote'),
          },
        ]}
      />

      {/* 시술 과정과 효과 시기 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('common.process')} eyebrow={d('processSection.sectionLabel')} className="mb-8 md:mb-12" />
          <ProcessSteps steps={treatment.process} />

          <SectionHeading
            title={t('common.timeline')}
            eyebrow={d('timelineSection.sectionLabel')}
            lead={d('timelineSection.subtitle')}
            className="mb-8 mt-16 md:mb-12 md:mt-24"
          />
          <EffectTimeline items={timelineItems} />
        </div>
      </section>

      {/* 시술 정보 — 권장 샷 수, 부위, 추천, 주의사항 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('treatmentInfo.title')} eyebrow={d('treatmentInfo.sectionLabel')} />

          <h3 className="mb-4 mt-8 text-lg font-bold text-primary-ink md:mt-12">{d('treatmentInfo.recommendedShots.title')}</h3>
          <Figures
            items={(['fullFace', 'eye'] as const).map((key) => ({
              label: d(`treatmentInfo.recommendedShots.${key}.label`),
              value: d(`treatmentInfo.recommendedShots.${key}.shots`),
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
      <RelatedColumns path="/lifting/thermage" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="thermage" />

      <TreatmentFaq title={d('faq.title')} eyebrow={d('faq.sectionLabel')} items={faqs} idPrefix="thermage">
        {relatedQA && (
          <div className="mt-8">
            <p className="text-body text-mono">{d('faq.moreInfo')}</p>
            <Link
              href={`/medical#${relatedQA.id}`}
              className="inline-flex min-h-11 items-center gap-2 text-body font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
            >
              {relatedQA.question}
            </Link>
          </div>
        )}
      </TreatmentFaq>

      <TreatmentCta
        title={d('cta.title')}
        eyebrow={d('cta.sectionLabel')}
        description={brToNewline(raw('cta.description'))}
        bookLabel={d('cta.bookConsultation')}
        hours={d('cta.businessHours')}
      />

      <RelatedTreatments title={d('related.title')} eyebrow={d('related.sectionLabel')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}

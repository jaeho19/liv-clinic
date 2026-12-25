'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import Image from 'next/image';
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

// 피부 단면 그림. 눈금은 왼쪽 바깥, 층 이름은 층 안 오른쪽에 둔다.
// 바늘 선은 피부 겉에서 내려와 그 깊이의 눈금 높이에서 초점과 만난다.
const DEPTHS = [
  { label: '1.5mm', x: 85, y: 70, r: 7 },
  { label: '3.0mm', x: 120, y: 140, r: 8 },
  { label: '4.5mm', x: 155, y: 200, r: 9 },
];

const SkinLayerDiagram = ({ labels }: { labels: { epidermis: string; upperDermis: string; lowerDermis: string; smas: string } }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="-16 20 376 260" className="h-auto w-full" direction="ltr">
    <rect x="55" y="30" width="300" height="40" fill="#f5e6df" />
    <rect x="55" y="70" width="300" height="70" fill="#e8d4c8" />
    <rect x="55" y="140" width="300" height="60" fill="#d4b8a8" />
    <rect x="55" y="200" width="300" height="70" fill="#b4988d" />

    {[
      { y: 54, text: labels.epidermis },
      { y: 109, text: labels.upperDermis },
      { y: 174, text: labels.lowerDermis },
      { y: 239, text: labels.smas },
    ].map((layer) => (
      <text key={layer.y} x="343" y={layer.y} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{layer.text}</text>
    ))}

    {DEPTHS.map((depth, i) => (
      <g key={depth.label}>
        <line x1="44" y1={depth.y} x2={depth.x} y2={depth.y} stroke="#8a6656" strokeWidth="1" strokeDasharray="2 3" />
        <text x="40" y={depth.y + 4} className="text-xs font-medium" fill="#8a6656" textAnchor="end">{depth.label}</text>
        <motion.line
          x1={depth.x} y1="30" x2={depth.x} y2={depth.y}
          stroke="#a8641c"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 + i * 0.3, delay: i * 0.3, ease: 'easeOut' }}
        />
        <motion.circle
          cx={depth.x} cy={depth.y} r={depth.r}
          fill="#f3b562"
          stroke="#a8641c"
          strokeWidth="1.5"
          initial={{ scale: 0.4, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.5 + i * 0.6 }}
        />
      </g>
    ))}
  </svg>
);

/** 트랜스듀서 여섯 가지. 닿는 층과 쓰는 부위는 번역 파일(detail.transducers.items)에 있다. */
const TRANSDUCERS = [
  { id: 'ds-10-1_5', name: 'DS 10-1.5', depth: '1.5mm', frequency: '10 MHz', image: '/images/lifting/ulthera/transducers/ds-10-1.5.jpg', group: 'shallow' },
  { id: 'ds-10-1_5-n', name: 'DS 10-1.5N', depth: '1.5mm', frequency: '10 MHz', image: '/images/lifting/ulthera/transducers/ds-10-1.5-n.jpg', group: 'shallow' },
  { id: 'ds-7-3_0-n', name: 'DS 7-3.0N', depth: '3.0mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-3.0-n.jpg', group: 'shallow' },
  { id: 'ds-7-3_0', name: 'DS 7-3.0', depth: '3.0mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-3.0.jpg', group: 'deep' },
  { id: 'ds-4-4_5', name: 'DS 4-4.5', depth: '4.5mm', frequency: '4 MHz', image: '/images/lifting/ulthera/transducers/ds-4-4.5.jpg', group: 'deep' },
  { id: 'ds-7-4_5', name: 'DS 7-4.5', depth: '4.5mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-4.5.jpg', group: 'deep' },
] as const;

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
  const transducerItems = t.raw('lifting.ulthera.detail.transducers.items') as Record<string, { target: string; applications: string[] }>;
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

      {/* 울쎄라란? — 깊이 그림과 층별 설명 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={d('about.description')} />
          </p>

          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <SkinLayerDiagram
              labels={{
                epidermis: d('skinLayers.epidermis'),
                upperDermis: d('skinLayers.upperDermis'),
                lowerDermis: d('skinLayers.lowerDermis'),
                smas: d('skinLayers.smas'),
              }}
            />
            <div>
              <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.depthTargeting')}</p>
              <RowList
                rows={(['1_5', '3_0', '4_5'] as const).map((key) => ({
                  title: d(`about.depths.${key}.title`),
                  body: d(`about.depths.${key}.description`),
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 트랜스듀서 — 눌러야 보이던 층과 부위를 펼쳐 한 표로 */}
      <section className="bg-white pb-16 md:pb-28">
        <div className="container-custom grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <div>
            <SectionHeading title={d('transducers.title')} lead={d('transducers.subtitle')} />
            <DeviceStage
              src="/images/lifting/ulthera/transducers/handset.jpg"
              alt="Ultherapy Handset"
              whiteBackground
              floor={false}
              sizes="(min-width: 1024px) 460px, 100vw"
              className="mt-6 aspect-[3/2] rounded-2xl md:mt-8"
            />
          </div>
          <div>
            {(['shallow', 'deep'] as const).map((group) => (
              <div key={group} className="mb-8 last:mb-0">
                <h3 className="mb-3 font-bold text-primary-ink">{d(`transducers.${group}`)}</h3>
                <ul>
                  {TRANSDUCERS.filter((item) => item.group === group).map((item) => (
                    <li key={item.id} className="grid grid-cols-[72px_1fr] items-center gap-x-4 gap-y-0.5 border-t border-border py-3 last:border-b sm:grid-cols-[72px_9rem_1fr] sm:gap-6">
                      <span className="relative row-span-2 block h-[58px] overflow-hidden rounded-lg bg-linen sm:row-span-1">
                        <Image src={item.image} alt="" fill sizes="72px" className="object-contain p-1.5 mix-blend-multiply" />
                      </span>
                      <span dir="ltr" className="flex flex-wrap items-baseline gap-x-3 text-start sm:block">
                        <span className="font-bold text-secondary sm:block">{item.name}</span>
                        <span className="text-small text-mono-light sm:block">{item.depth}, {item.frequency}</span>
                      </span>
                      <span className="col-start-2 text-small text-mono sm:col-start-3">
                        <span className="block font-bold text-secondary">{transducerItems[item.id]?.target}</span>
                        {transducerItems[item.id]?.applications.join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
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

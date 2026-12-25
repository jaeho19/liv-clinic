'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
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

/** 피부 네 층의 색(위에서부터 표피·진피·SMAS·심부) — 원리 그림과 카트리지 그림이 같이 쓴다 */
const LAYER_COLORS = ['#f5e6df', '#e8d4c8', '#d4b8a8', '#b4988d'];

const LAYERS = [
  { y: 80, height: 40 },
  { y: 120, height: 70 },
  { y: 190, height: 60 },
  { y: 250, height: 60 },
];

/** 고속 연사 — 핸드피스가 SMAS층에 열응고점을 줄지어 만든다 */
const SHOTS = [90, 120, 150, 180, 210];

const HifuDiagram = ({ labels }: { labels: string[] }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="40 4 330 316" className="mx-auto h-auto w-full max-w-xl lg:max-w-none" direction="ltr">
    <rect x="70" y="14" width="160" height="44" rx="10" fill="#8a6656" />
    <rect x="80" y="58" width="140" height="20" rx="4" fill="#3b2a23" />

    {LAYERS.map((layer, i) => (
      <g key={layer.y}>
        <rect x="55" y={layer.y} width="300" height={layer.height} fill={LAYER_COLORS[i]} />
        <text x="343" y={layer.y + layer.height / 2 + 4} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{labels[i]}</text>
      </g>
    ))}

    {SHOTS.map((x, i) => (
      <motion.g
        key={x}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.25, delay: 0.2 + i * 0.14 }}
      >
        <path d={`M${x - 12} 80 L${x} 220 L${x + 12} 80 Z`} fill="#f3b562" fillOpacity="0.45" />
        <line x1={x} y1="80" x2={x} y2="220" stroke="#a8641c" strokeWidth="1.5" />
        <circle cx={x} cy="220" r="8" fill="#f3b562" stroke="#a8641c" strokeWidth="1.5" />
      </motion.g>
    ))}
  </svg>
);

/** 카트리지 네 가지. 닿는 층(layer)은 위에서 몇 번째 층인지, 이름과 쓰임은 번역 파일(ui)에 있다. */
const CARTRIDGES = [
  { depth: '1.5mm', layer: 0, name: 'layerEpidermisBox', use: 'fineWrinklesPores' },
  { depth: '3.0mm', layer: 1, name: 'layerDermisBox', use: 'collagenRegen' },
  { depth: '4.5mm', layer: 2, name: 'layerSmasBox', use: 'liftingEffect' },
  { depth: '6.0/9.0mm', layer: 3, name: 'layerDeepBox', use: 'bodyDoubleChin' },
] as const;

/** 카트리지마다 어느 층까지 닿는지 보여 주는 작은 피부 단면 */
const DepthMark = ({ layer }: { layer: number }) => {
  const y = layer * 14 + 9;
  return (
    <svg viewBox="0 0 72 58" className="h-[58px] w-[72px] rounded-lg" aria-hidden="true">
      {LAYER_COLORS.map((color, i) => (
        <rect key={color} y={i === 0 ? 0 : i * 14 + 2} width="72" height={i === 0 ? 16 : 14} fill={color} />
      ))}
      <line x1="36" y1="0" x2="36" y2={y} stroke="#a8641c" strokeWidth="2" />
      <circle cx="36" cy={y} r="4.5" fill="#f3b562" stroke="#a8641c" strokeWidth="1.5" />
    </svg>
  );
};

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

  const principleSteps = t.raw('lifting.shurink.detail.about.hifuPrinciple.steps') as { title: string; desc: string }[];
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

      {/* 슈링크란? — HIFU 원리 그림과 세 단계 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('about.title')} eyebrow={d('about.sectionLabel')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={raw('about.description')} />
          </p>

          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <HifuDiagram labels={[ui('layerEpidermis'), ui('layerDermis'), 'SMAS', ui('layerFascia')]} />
            <div>
              <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.hifuPrinciple.title')}</p>
              <RowList
                rows={principleSteps.map((step, i) => ({
                  title: <span className="flex gap-3"><span className="font-serif text-primary-ink lining-nums">{i + 1}</span><span>{step.title}</span></span>,
                  body: step.desc,
                }))}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 카트리지 — 그림 속에만 있던 깊이·층·쓰임을 한 줄씩 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <SectionHeading title={d('cartridgeSection.titlePlain')} lead={d('cartridgeSection.subtitle')} />
          <ul>
            {CARTRIDGES.map((item) => (
              <li key={item.depth} className="grid grid-cols-[72px_1fr] items-center gap-x-4 gap-y-0.5 border-t border-secondary/15 py-4 last:border-b sm:grid-cols-[72px_10rem_1fr] sm:gap-6">
                <span className="row-span-2 sm:row-span-1"><DepthMark layer={item.layer} /></span>
                <span dir="ltr" className="text-start text-xl text-secondary rtl:text-end md:text-2xl">{item.depth}</span>
                <span className="col-start-2 text-body text-mono sm:col-start-3">
                  <span className="block font-bold text-secondary">{ui(item.name)}</span>
                  {ui(item.use)}
                </span>
              </li>
            ))}
          </ul>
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
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{ui(speed.name)}</h3>
                  {speed.name === 'shurinkLabel' && <span className="font-bold text-primary-ink">{ui('threeXFaster')}</span>}
                </div>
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
                <dd className="order-3 text-small text-mono">{d(`rapidShotSection.stats.${key}.desc`)}</dd>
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

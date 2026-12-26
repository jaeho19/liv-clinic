'use client';

import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { PriceTable } from '@/components/ui';
import { RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

interface SkinConcern {
  title: string;
  description: string;
  solution: string;
  equipment: string[];
}

interface TreatmentStep {
  title: string;
  equipment: string;
  description: string;
  sessions: string;
}

interface Equipment {
  name: string;
  nameEn: string;
  wavelength: string;
  feature: string;
  advantage: string;
  targets: string[];
}

interface IllustrationLabels {
  epidermis: string;
  dermis: string;
  deepDermis: string;
  laserHead: string;
  mechanismDesc: string;
  before: string;
  after: string;
  beforeDesc: string;
  afterDesc: string;
  laserToning: string;
}

/** 멜라닌이 놓인 자리 — 표피·진피·심부진피 */
const MELANIN = [
  { x: 38, y: 66, r: 4 }, { x: 82, y: 60, r: 5 }, { x: 126, y: 68, r: 3.5 }, { x: 170, y: 62, r: 4 }, { x: 214, y: 66, r: 3.5 },
  { x: 60, y: 108, r: 6 }, { x: 104, y: 126, r: 5 }, { x: 148, y: 112, r: 7 }, { x: 192, y: 130, r: 4.5 },
  { x: 38, y: 184, r: 5 }, { x: 126, y: 194, r: 6 }, { x: 214, y: 180, r: 5 },
];

// 저출력 레이저가 넓은 범위에 고르게 닿는 그림
const ToningDiagram = ({ labels }: { labels: IllustrationLabels }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="0 0 360 222" className="h-auto w-full" direction="ltr">
    <rect x="0" y="46" width="360" height="40" fill="#f5e6df" />
    <rect x="0" y="86" width="360" height="74" fill="#e8d4c8" />
    <rect x="0" y="160" width="360" height="62" fill="#d4b8a8" />

    {[
      { y: 70, text: labels.epidermis },
      { y: 127, text: labels.dermis },
      { y: 195, text: labels.deepDermis },
    ].map((layer) => (
      <text key={layer.y} x="350" y={layer.y} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{layer.text}</text>
    ))}

    {[16, 60, 104, 148, 192, 236].map((x, i) => (
      <motion.line
        key={x}
        x1={x} y1="26" x2={x} y2="212"
        stroke="#a8641c"
        strokeWidth="1.5"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.9, delay: i * 0.1, ease: 'easeOut' }}
      />
    ))}
    {MELANIN.map((spot) => (
      <circle key={`${spot.x}-${spot.y}`} cx={spot.x} cy={spot.y} r={spot.r} fill="#f3b562" stroke="#a8641c" />
    ))}

    <rect x="0" y="2" width="252" height="24" rx="4" fill="#8a6656" />
    <text x="126" y="18" className="text-xs font-medium" fill="#fff" textAnchor="middle">{labels.laserHead}</text>
  </svg>
);

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** 첫 화면과 상담 안내는 태그를 그리지 않으므로 <br/> 을 줄바꿈으로 바꾼다 */
const lines = (html: string) => html.replace(/<br\s*\/?>/gi, '\n');

export default function SkinToneDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const d = (key: string) => t(`laser.skintone.detail.${key}`);
  const raw = (key: string) => t.raw(`laser.skintone.detail.${key}`);

  const heroDescription = raw('hero.description') as string;
  const concerns = raw('concernsSection.concerns') as SkinConcern[];
  const effects = raw('toningSection.effects') as { title: string; desc: string }[];
  const toning = raw('equipmentSection.toning') as Equipment;
  // 토닝에 쓰는 두 장비 — 이름과 값은 색소·레이저 센터 페이지가 이미 쓰는 번역 키에서 가져온다
  const cards = t.raw('laser.pigmentation.detail.equipmentCards') as Record<'lucas' | 'clarity', { name: string; nameEn: string }>;
  const specs = t.raw('laser.center.detail.equipmentSection.items') as { wavelength: string; feature: string }[];
  const devices = [
    { name: cards.lucas.name, nameEn: cards.lucas.nameEn, wavelength: specs[1].wavelength, feature: specs[1].feature },
    { name: cards.clarity.name, nameEn: cards.clarity.nameEn, wavelength: specs[0].wavelength, feature: specs[0].feature },
  ];
  const steps = raw('protocolSection.steps') as TreatmentStep[];
  const advantages = raw('advantagesSection.items') as { title: string; desc: string }[];
  const labels = raw('illustrationLabels') as IllustrationLabels;

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'laser', href: '/laser' }, { label: t('laser.skintone.name') }]}
        title={d('hero.title')}
        nameEn={d('hero.subtitle')}
        description={lines(heroDescription)}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_clarity.png', alt: cards.clarity.name }}
        facts={[
          { label: `${toning.name} · ${t('common.duration')}`, value: advantages[1].desc },
          { label: `${toning.name} · ${t('common.downtime')}`, value: advantages[0].desc },
          { label: `${toning.name} · ${d('equipmentSection.labels.wavelength')}`, value: toning.wavelength },
          { label: d('equipmentSection.title'), value: devices.map((item) => item.name).join(' · ') },
        ]}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary
        name={t('laser.skintone.name')}
        intro={[heroDescription, raw('toningSection.description1') as string]}
        facts={[
          { label: `${toning.name} ${d('equipmentSection.labels.wavelength')}`, value: toning.wavelength },
          { label: d('equipmentSection.title'), value: devices.map((item) => item.name).join(' · ') },
        ]}
        priceId="skintone"
      />

      <PriceTable treatmentId="skintone" />

      {/* 고민마다 맞춘 치료 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('concernsSection.title')} lead={d('concernsSection.subtitle')} className="mb-8 md:mb-12" />
          <ul>
            {concerns.map((concern) => (
              <li key={concern.title} className="grid gap-x-10 gap-y-2 border-t border-border py-6 last:border-b lg:grid-cols-[4fr_4fr_4fr] lg:py-7">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{concern.title}</h3>
                <p className="text-body text-mono">{concern.description}</p>
                <div className="mt-1 lg:mt-0">
                  <p className="text-small text-mono-light">{d('concernsSection.customSolution')}</p>
                  <p className="text-body font-bold text-secondary">{concern.solution}</p>
                  <p className="text-small text-mono">{concern.equipment.join(' · ')}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 레이저 토닝의 원리 — 그림과 세 가지 효과 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('toningSection.title')} eyebrow={d('toningSection.badge')} />
          <div className="mt-4 max-w-3xl space-y-3 text-body leading-relaxed text-mono md:text-lg">
            <p><Rich html={raw('toningSection.description1') as string} /></p>
            <p><Rich html={raw('toningSection.description2') as string} /></p>
          </div>

          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <figure>
              <ToningDiagram labels={labels} />
              <figcaption className="mt-3 text-small text-mono">{labels.mechanismDesc}</figcaption>
            </figure>
            <div>
              <h3 className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('toningSection.effectsTitle')}</h3>
              <RowList rows={effects.map((effect) => ({ title: effect.title, body: effect.desc }))} />
            </div>
          </div>
        </div>
      </section>

      {/* 피부톤이 달라지는 과정 — 사진이 아니라 설명 그림 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('beforeAfterSection.title')} lead={d('beforeAfterSection.subtitle')} />
          <div className="grid grid-cols-[1fr_minmax(4.5rem,auto)_1fr] items-center gap-3 text-center md:gap-10">
            <div>
              <svg viewBox="0 0 160 160" className="mx-auto h-auto w-full max-w-[220px]" aria-hidden="true">
                <circle cx="80" cy="80" r="78" fill="#e8d4c8" />
                <g fill="#b4988d">
                  <ellipse cx="52" cy="56" rx="17" ry="11" opacity="0.55" />
                  <ellipse cx="108" cy="48" rx="12" ry="9" opacity="0.4" />
                  <ellipse cx="100" cy="94" rx="21" ry="13" opacity="0.6" />
                  <ellipse cx="46" cy="104" rx="12" ry="10" opacity="0.45" />
                  <ellipse cx="78" cy="130" rx="13" ry="7" opacity="0.35" />
                </g>
              </svg>
              <p className="mt-4 text-lg font-bold text-secondary">{labels.before}</p>
              <p className="text-small text-mono">{labels.beforeDesc}</p>
            </div>
            <div className="max-w-[6.5rem] text-small font-bold text-primary-ink md:max-w-none md:text-body">
              <p>{labels.laserToning}</p>
              <svg viewBox="0 0 80 16" className="mx-auto my-2 h-4 w-14 rtl:-scale-x-100 md:w-20" fill="none" stroke="#a8641c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 8h76M71 2l7 6-7 6" />
              </svg>
            </div>
            <div>
              <svg viewBox="0 0 160 160" className="mx-auto h-auto w-full max-w-[220px]" aria-hidden="true">
                <circle cx="80" cy="80" r="78" fill="#f5e6df" />
              </svg>
              <p className="mt-4 text-lg font-bold text-secondary">{labels.after}</p>
              <p className="text-small text-mono">{labels.afterDesc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 쓰는 장비 둘 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('equipmentSection.title')} eyebrow={d('equipmentSection.badge')} lead={d('equipmentSection.subtitle')} />
          <div className="mt-8 grid gap-10 md:mt-12 md:grid-cols-2 lg:gap-16">
            {devices.map((item) => (
              <div key={item.name}>
                <h3 className="text-xl font-bold text-secondary md:text-2xl">{item.name}</h3>
                <p className="font-serif text-lg text-primary-ink">{item.nameEn}</p>
                <dl className="mt-4">
                  {[
                    { label: d('equipmentSection.labels.wavelength'), value: item.wavelength },
                    { label: d('equipmentSection.labels.feature'), value: item.feature },
                  ].map((spec) => (
                    <div key={spec.label} className="grid grid-cols-[7.5rem_1fr] items-baseline gap-x-3 border-t border-secondary/15 py-3">
                      <dt className="text-small text-mono-light">{spec.label}</dt>
                      <dd className="text-body text-mono">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-2 md:mt-14 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <h3 className="text-lg font-bold text-secondary md:text-xl">{toning.name}</h3>
            <p className="text-body leading-relaxed text-mono">{[toning.wavelength, toning.feature, toning.advantage].join(' · ')}<br />{d('equipmentSection.labels.indications')}: {toning.targets.join(' · ')}</p>
          </div>
        </div>
      </section>

      {/* 단계별 치료 — 단계마다 장비와 권장 횟수가 붙어 공용 ProcessSteps 대신 같은 모양으로 편다 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('protocolSection.title')} eyebrow={d('protocolSection.badge')} lead={d('protocolSection.subtitle')} className="mb-8 md:mb-12" />
          <ol className="grid border-secondary/25 lg:grid-cols-2 lg:gap-16 lg:border-t">
            {steps.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.5rem_1fr] border-t border-border py-5 lg:block lg:border-0">
                <span className="font-serif text-2xl leading-8 text-primary-ink lining-nums lg:text-3xl">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-bold text-secondary md:text-xl lg:mt-3">{step.title}</h3>
                  <p className="text-body text-primary-ink">{step.equipment}</p>
                  <p className="mt-2 text-body text-mono">{step.description}</p>
                  <p className="mt-3 text-small text-mono-light">{d('equipmentSection.labels.recommendedSessions')}</p>
                  <p className="text-body font-bold text-secondary">{step.sessions}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 레이저 토닝의 장점 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('advantagesSection.title')} lead={d('advantagesSection.subtitle')} className="mb-8 md:mb-12" />
          <ul className="grid gap-x-8 md:grid-cols-2 lg:grid-cols-4">
            {advantages.map((item) => (
              <li key={item.title} className="border-t border-secondary/25 py-5">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{item.title}</h3>
                <p className="mt-1 text-body text-mono">{item.desc}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/laser/skintone" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="skintone" />

      <TreatmentFaq title={tCommon('faq')} items={raw('faq.items') as { q: string; a: string }[]} idPrefix="skintone" />

      <TreatmentCta title={d('cta.title')} description={lines(raw('cta.description') as string)} bookLabel={d('cta.buttonConsult')} />
    </>
  );
}

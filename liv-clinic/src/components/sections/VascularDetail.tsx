'use client';

import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { LASER_CATEGORIES } from '@/lib/constants';
import { PriceTable } from '@/components/ui';
import { DeviceStage, LinkRows, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

interface RednessType {
  type: string;
  description: string;
  treatment: string;
}

interface Protocol {
  level: string;
  description: string;
  sessions: string;
  interval: string;
  treatment: string;
}

/** 755nm 는 가는 점선, 1064nm 는 굵은 실선. 그림 아래 범례도 같은 선을 쓴다. */
const BEAMS = {
  shallow: { strokeWidth: 2, strokeDasharray: '5 4' },
  deep: { strokeWidth: 3.5 },
} as const;

const VESSELS = [
  { x: 48, y: 104, rx: 30, ry: 8, beam: 'shallow' },
  { x: 160, y: 108, rx: 26, ry: 7, beam: 'shallow' },
  { x: 268, y: 103, rx: 32, ry: 8, beam: 'shallow' },
  { x: 104, y: 168, rx: 38, ry: 11, beam: 'deep' },
  { x: 214, y: 176, rx: 42, ry: 12, beam: 'deep' },
] as const;

// 얕은 혈관과 깊은 혈관에 닿는 두 파장. 점선이 사라지지 않게 등장은 투명도로만 한다.
const DualWavelengthDiagram = ({ epidermis, dermis }: { epidermis: string; dermis: string }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="0 0 360 220" className="h-auto w-full" direction="ltr">
    <rect x="0" y="40" width="360" height="42" fill="#f5e6df" />
    <rect x="0" y="82" width="360" height="138" fill="#e8d4c8" />
    <text x="350" y="65" className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{epidermis}</text>
    <text x="350" y="208" className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{dermis}</text>

    {VESSELS.map((vessel, i) => (
      <g key={vessel.x}>
        <ellipse cx={vessel.x} cy={vessel.y} rx={vessel.rx} ry={vessel.ry} fill="#b4988d" />
        <motion.g
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 + i * 0.15 }}
        >
          <line x1={vessel.x} y1="6" x2={vessel.x} y2={vessel.y} stroke="#a8641c" {...BEAMS[vessel.beam]} />
          <circle cx={vessel.x} cy={vessel.y} r={vessel.beam === 'deep' ? 8 : 6} fill="#f3b562" stroke="#a8641c" strokeWidth="1.5" />
        </motion.g>
      </g>
    ))}
  </svg>
);

const Points = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((item) => (
      <li key={item} className="py-0.5">{item}</li>
    ))}
  </ul>
);

export default function VascularDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const d = (key: string) => t(`laser.vascular.detail.${key}`);
  const raw = (key: string) => t.raw(`laser.vascular.detail.${key}`);

  const name = t('laser.vascular.name');
  const category = LASER_CATEGORIES.find((item) => item.id === 'vascular')!;
  const facts = [
    { label: t('common.duration'), value: d('clarity.duration') },
    { label: t('common.anesthesia'), value: d('clarity.anesthesia') },
    { label: t('common.downtime'), value: d('clarity.recovery') },
  ];
  const rednessTypes = raw('rednessTypes.types') as RednessType[];
  const benefits = raw('clarity.benefits') as { title: string; desc: string }[];
  const protocols = (['mild', 'moderate', 'severe'] as const).map((level) => raw(`protocol.${level}`) as Protocol);

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'laser', href: '/laser' }, { label: name }]}
        title={name}
        nameEn={category.nameEn}
        tagline={d('hero.subtitle')}
        description={d('hero.description')}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_clarity.png', alt: d('clarity.title') }}
        facts={[...facts, { label: t('common.recommendedSessions'), value: d('clarity.recommendedSessions') }]}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={name} intro={d('hero.description')} facts={facts} priceId="vascular" />

      <PriceTable treatmentId="vascular" />

      {/* 홍조 유형별 치료 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('rednessTypes.title')} lead={d('rednessTypes.subtitle')} className="mb-8 md:mb-12" />
          <ul>
            {rednessTypes.map((item) => (
              <li key={item.type} className="grid gap-x-10 gap-y-2 border-t border-border py-6 last:border-b lg:grid-cols-[4fr_4fr_4fr] lg:py-7">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{item.type}</h3>
                <p className="text-body text-mono">{item.description}</p>
                <div className="mt-1 lg:mt-0">
                  <p className="text-small text-mono-light">{d('rednessTypes.recommendedTreatment')}</p>
                  <p className="text-body font-bold text-secondary">{item.treatment}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 듀얼 파장의 원리 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('dualWavelength.title')} lead={d('dualWavelength.subtitle')} />
          <div className="mt-8 grid items-center gap-8 md:mt-12 lg:grid-cols-2 lg:gap-16">
            <figure>
              <DualWavelengthDiagram epidermis={d('dualWavelength.epidermis')} dermis={d('dualWavelength.dermis')} />
              <figcaption className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-small text-mono">
                {([
                  { beam: 'shallow', label: d('dualWavelength.shallow755') },
                  { beam: 'deep', label: d('dualWavelength.deep1064') },
                ] as const).map((item) => (
                  <span key={item.beam} className="inline-flex items-center gap-2">
                    <svg viewBox="0 0 32 8" className="h-2 w-8 shrink-0" aria-hidden="true">
                      <line x1="0" y1="4" x2="32" y2="4" stroke="#a8641c" {...BEAMS[item.beam]} />
                    </svg>
                    {item.label}
                  </span>
                ))}
              </figcaption>
            </figure>
            <RowList
              rows={(['alexandrite', 'ndyag'] as const).map((key) => ({
                title: d(`dualWavelength.${key}.title`),
                body: <Points items={raw(`dualWavelength.${key}.points`) as string[]} />,
              }))}
            />
          </div>
        </div>
      </section>

      {/* 왜 클라리티 II인가 — 장비 사진 하나와 네 가지 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <DeviceStage
            src="/images/equipment/processed/equipment_clarity.png"
            alt={d('clarity.title')}
            sizes="(min-width: 1024px) 460px, 100vw"
            className="aspect-[4/3] rounded-2xl lg:aspect-[4/5]"
          />
          <div>
            <SectionHeading title={d('clarity.title')} lead={d('clarity.subtitle')} />
            <h3 className="mt-6 text-lg font-bold text-primary-ink md:mt-10 md:text-xl">{d('clarity.why')}</h3>
            <p className="mb-6 mt-2 text-body leading-relaxed text-mono">{d('clarity.whyDesc')}</p>
            <RowList rows={benefits.map((item) => ({ title: item.title, body: item.desc }))} />
          </div>
        </div>
      </section>

      {/* 증상별 횟수와 간격, 추천 대상 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('protocol.title')} className="mb-8 md:mb-12" />
          <ul>
            {protocols.map((protocol) => (
              <li key={protocol.level} className="grid gap-x-10 gap-y-4 border-t border-secondary/15 py-6 last:border-b lg:grid-cols-[4fr_8fr] lg:gap-x-16 lg:py-7">
                <div>
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{protocol.level}</h3>
                  <p className="mt-1 text-body text-mono">{protocol.description}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[2fr_1fr_1fr]">
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-small text-mono-light">{t('common.recommendedTreatment')}</dt>
                    <dd className="text-body font-bold text-secondary">{protocol.treatment}</dd>
                  </div>
                  <div>
                    <dt className="text-small text-mono-light">{t('common.recommendedSessions')}</dt>
                    <dd className="text-body font-bold text-secondary">{protocol.sessions}</dd>
                  </div>
                  <div>
                    <dt className="text-small text-mono-light">{t('common.sessionInterval')}</dt>
                    <dd className="text-body font-bold text-secondary">{protocol.interval}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>

          <div className="mt-14 grid gap-6 md:mt-24 lg:grid-cols-[4fr_8fr] lg:gap-16">
            <SectionHeading size="h2" title={t('common.recommended')} />
            <ul className="grid gap-x-10 md:grid-cols-2">
              {(raw('idealFor') as string[]).map((item) => (
                <li key={item} className="border-t border-secondary/15 py-3 text-body text-mono">{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/laser/vascular" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="vascular" />

      <TreatmentFaq title={tCommon('faq')} items={raw('faq') as { q: string; a: string }[]} idPrefix="vascular" />

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={t('common.onlineConsultation')} />

      {/* 다른 레이저 시술 — 공용 RelatedTreatments 는 장비 id 만 받아 고민별 페이지를 못 잇는다. 모양만 같게 둔다. */}
      <section className="section-gap-lg bg-white pb-24 md:pb-32">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading size="h2" title={t('common.otherLaserTreatments')} />
          <LinkRows rows={LASER_CATEGORIES.filter((item) => item.id !== 'vascular').map((item) => ({ href: item.href, name: t(`laser.${item.id}.name`) }))} />
        </div>
      </section>
    </>
  );
}

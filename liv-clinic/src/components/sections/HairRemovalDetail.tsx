'use client';

import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { PriceTable } from '@/components/ui';
import { ProcessSteps, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

interface BodyAreaItem {
  area: string;
  sessions: string;
  interval: string;
  description: string;
}

// 파장마다 닿는 모낭의 깊이. 1064nm 그림의 모낭이 더 깊다.
const FollicleDiagram = ({ depth, epidermis, dermis }: { depth: number; epidermis: string; dermis: string }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="0 0 180 196" className="h-auto w-full" direction="ltr">
    <rect x="0" y="26" width="180" height="34" fill="#f5e6df" />
    <rect x="0" y="60" width="180" height="136" fill="#e8d4c8" />
    <text x="172" y="47" className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{epidermis}</text>
    <text x="172" y="186" className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{dermis}</text>

    {[50, 104].map((x, i) => (
      <g key={x}>
        <ellipse cx={x} cy={depth} rx="10" ry="24" fill="#b4988d" />
        <line x1={x} y1="6" x2={x} y2={depth} stroke="#8a6656" strokeWidth="2" />
        <motion.line
          x1={x - 26} y1="6" x2={x} y2={depth}
          stroke="#a8641c"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: i * 0.2, ease: 'easeOut' }}
        />
        <motion.circle
          cx={x} cy={depth} r="6"
          fill="#f3b562"
          stroke="#a8641c"
          strokeWidth="1.5"
          initial={{ scale: 0.4, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.7 + i * 0.2 }}
        />
      </g>
    ))}
  </svg>
);

const SPOTS = [48, 101, 154, 207, 260, 313];

// 핸드피스가 지나간 자리에 조사 점이 겹치지도 비지도 않게 놓이는 그림. 한 번만 움직인다.
const IntelliTrakDiagram = () => (
  <svg viewBox="0 0 360 190" className="h-auto w-full" aria-hidden="true">
    <rect x="0" y="72" width="360" height="34" fill="#f5e6df" />
    <rect x="0" y="106" width="360" height="84" fill="#e8d4c8" />
    {SPOTS.map((x, i) => (
      <g key={x}>
        <ellipse cx={x} cy="146" rx="7" ry="24" fill="#b4988d" />
        <motion.ellipse
          cx={x} cy="86" rx="26" ry="10"
          fill="#f3b562"
          stroke="#a8641c"
          strokeWidth="1.5"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.2, delay: 0.3 + i * 0.3 }}
        />
      </g>
    ))}
    <motion.g
      initial={{ x: SPOTS[0] - SPOTS[5] }}
      whileInView={{ x: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 1.5, delay: 0.3, ease: 'linear' }}
    >
      <rect x="285" y="8" width="56" height="30" rx="4" fill="#8a6656" />
      <path d="M291 38 L287 80 M335 38 L339 80" stroke="#a8641c" strokeWidth="2" strokeDasharray="3 3" />
    </motion.g>
  </svg>
);

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

/** 첫 화면과 상담 안내는 태그를 그리지 않으므로 <br/> 을 줄바꿈으로 바꾼다 */
const lines = (html: string) => html.replace(/<br\s*\/?>/gi, '\n');

export default function HairRemovalDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const d = (key: string) => t(`laser.hairRemoval.detail.${key}`);
  const raw = (key: string) => t.raw(`laser.hairRemoval.detail.${key}`);

  const heroDescription = raw('hero.description') as string;
  const specs = (['wavelength', 'spotSize', 'pulseTime', 'cooling'] as const).map((key) => ({
    label: d(`claritySection.specs.${key}`),
    value: d(`claritySection.specs.${key}Value`),
  }));
  const features = raw('intellitrakFeatures') as { title: string; desc: string }[];
  const advantages = raw('advantages.items') as { title: string; description: string }[];
  const areas = raw('bodyAreas.items') as BodyAreaItem[];

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'laser', href: '/laser' }, { label: t('laser.hairRemoval.name') }]}
        title={d('hero.title')}
        nameEn={d('hero.subtitle')}
        description={lines(heroDescription)}
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_clarity.png', alt: d('claritySection.title') }}
        facts={specs}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary
        name={t('laser.hairRemoval.name')}
        intro={[heroDescription, raw('claritySection.description1') as string]}
        facts={[specs[0], specs[3]]}
        priceId="hairRemoval"
      />

      <PriceTable treatmentId="hairRemoval" />

      {/* Clarity II — 두 파장이 닿는 깊이와 장점 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <SectionHeading title={d('claritySection.title')} eyebrow={d('claritySection.badge')} />
              <p className="mt-3 text-lg font-bold text-primary-ink md:text-xl">{d('claritySection.subtitle')}</p>
              <div className="mt-5 space-y-3 text-body leading-relaxed text-mono md:text-lg">
                <p><Rich html={raw('claritySection.description1') as string} /></p>
                <p><Rich html={raw('claritySection.description2') as string} /></p>
              </div>
            </div>
            <figure>
              <figcaption className="mb-4 text-lg font-bold text-secondary">{d('wavelengthIllustration.title')}</figcaption>
              <div className="grid grid-cols-2 gap-4 md:gap-8">
                {([
                  { key: 'wavelength755', skin: 'lightSkin', depth: 106 },
                  { key: 'wavelength1064', skin: 'darkSkin', depth: 150 },
                ] as const).map((wave) => (
                  <div key={wave.key}>
                    <FollicleDiagram depth={wave.depth} epidermis={d('wavelengthIllustration.epidermis')} dermis={d('wavelengthIllustration.dermis')} />
                    <p className="mt-3 text-body font-bold text-secondary">{d(`wavelengthIllustration.${wave.key}`)}</p>
                    <p className="text-small text-mono">{d(`wavelengthIllustration.${wave.key}Desc`)}</p>
                    <p className="text-small text-mono">{d(`wavelengthIllustration.${wave.skin}`)}</p>
                  </div>
                ))}
              </div>
            </figure>
          </div>

          <div className="mt-14 md:mt-24">
            <SectionHeading size="h2" title={d('advantages.title')} lead={d('advantages.subtitle')} />
            <ul className="mt-6 grid gap-x-8 md:mt-10 md:grid-cols-2 lg:grid-cols-4">
              {advantages.map((item) => (
                <li key={item.title} className="border-t border-secondary/25 py-5">
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{item.title}</h3>
                  <p className="mt-1 text-body text-mono">{item.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* IntelliTrak */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('intellitrakSection.title')} eyebrow={d('intellitrakSection.badge')} />
          <div className="mt-8 grid items-center gap-8 md:mt-12 lg:grid-cols-2 lg:gap-16">
            <figure>
              <IntelliTrakDiagram />
              <figcaption className="mt-4">
                <span className="block text-body font-bold text-secondary">{d('intellitrakIllustration.title')}</span>
                <span className="block text-small text-mono">{d('intellitrakIllustration.description1')}</span>
                <span className="block text-small text-mono">{d('intellitrakIllustration.description2')}</span>
              </figcaption>
            </figure>
            <RowList rows={features.map((item) => ({ title: item.title, body: item.desc }))} />
          </div>
        </div>
      </section>

      {/* 부위별 횟수와 간격 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('bodyAreas.title')} lead={d('bodyAreas.subtitle')} />
          <table className="w-full table-fixed border-collapse text-body">
            <thead>
              <tr className="align-bottom text-small text-mono-light [overflow-wrap:anywhere]">
                <th scope="col" className="w-[44%] pb-3 pe-3 text-start font-normal md:w-[60%]">{t('common.targetAreas')}</th>
                <th scope="col" className="w-[30%] pb-3 pe-2 text-start font-normal md:w-[20%]">{d('bodyAreas.labels.sessions')}</th>
                <th scope="col" className="pb-3 text-start font-normal">{d('bodyAreas.labels.interval')}</th>
              </tr>
            </thead>
            <tbody>
              {areas.map((item) => (
                <tr key={item.area} className="border-t border-border align-top last:border-b">
                  <th scope="row" className="py-4 pe-3 text-start font-normal md:pe-8">
                    <span className="block text-lg font-bold text-secondary">{item.area}</span>
                    <span className="mt-0.5 block text-small text-mono">{item.description}</span>
                  </th>
                  <td className="py-4 pe-3 font-bold leading-7 text-secondary">{item.sessions}</td>
                  <td className="py-4 leading-7 text-mono">{item.interval}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 시술 과정 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={tCommon('process')} className="mb-8 md:mb-12" />
          <ProcessSteps steps={raw('processSteps') as { title: string; desc: string }[]} />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/laser/hair-removal" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="hair-removal" />

      <TreatmentFaq title={d('faq.title')} items={raw('faq.items') as { q: string; a: string }[]} idPrefix="hair-removal" />

      <TreatmentCta title={d('cta.title')} description={lines(raw('cta.description') as string)} bookLabel={d('cta.buttonConsult')} />
    </>
  );
}

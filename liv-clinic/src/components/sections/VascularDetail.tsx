'use client';

import { useTranslations } from 'next-intl';
import { LASER_CATEGORIES } from '@/lib/constants';
import { PriceTable } from '@/components/ui';
import { DeviceStage, LinkRows, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';
import VascularWavelengths from './VascularWavelengths';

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

      {/* 1064nm 파장의 원리 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('dualWavelength.title')} lead={d('dualWavelength.subtitle')} />
          <VascularWavelengths />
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

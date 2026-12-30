'use client';

import { useTranslations } from 'next-intl';
import { PriceTable } from '@/components/ui';
import { ProcessSteps, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import HairWavelengths from './HairWavelengths';
import IntelliTrak from './IntelliTrak';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

interface BodyAreaItem {
  area: string;
  sessions: string;
  interval: string;
  description: string;
}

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
          <SectionHeading title={d('claritySection.title')} eyebrow={d('claritySection.badge')} />
          <p className="mt-3 text-lg font-bold text-primary-ink md:text-xl">{d('claritySection.subtitle')}</p>
          <div className="mt-5 max-w-3xl space-y-3 text-body leading-relaxed text-mono md:text-lg">
            <p><Rich html={raw('claritySection.description1') as string} /></p>
            <p><Rich html={raw('claritySection.description2') as string} /></p>
          </div>
          <HairWavelengths />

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
          <IntelliTrak />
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

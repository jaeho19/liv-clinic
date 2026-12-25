'use client';

import { useTranslations } from 'next-intl';
import { LASER_CATEGORIES } from '@/lib/constants';
import { PriceTable } from '@/components/ui';
import { ComparisonTable, LinkRows, PhotoBand, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

// 글은 모두 번역 파일에서 온다. 여기 있는 것은 주소와 순서뿐이다.
const category = LASER_CATEGORIES[0]; // pigmentation

// 색소 레이저는 두 대다(병원 확인 2026-12-15·12-25). 번역 키 lucas 는 장비가 피콜로로 바뀐 뒤에도 그대로 쓴다.
const DEVICES = [
  { key: 'lucas', wavelength: '532nm + 1064nm' },
  { key: 'clarity', wavelength: '755nm + 1064nm' },
] as const;
// 장비가 아니라 유지 관리에 쓰는 시술
const CARE = ['toning', 'ulblanc'] as const;
const PROTOCOLS = ['mild', 'moderate', 'severe', 'cosmetic'] as const;

type Card = {
  name: string;
  nameEn: string;
  tagline: string;
  benefits: { title: string; desc: string }[];
  duration: string;
  recovery: string;
  sessions: string;
};
type Stage = { stage: string; title: string; equipment: string; description: string };

// 색소 알갱이가 나뉘는 크기 차이. 자리는 고정해 둔다(서버와 화면이 같은 값을 그리게).
const FINE_DOTS = Array.from({ length: 24 }, (_, i) => ({ x: 20 + (i % 8) * 23 + ((i * 7) % 9), y: 22 + Math.floor(i / 8) * 28 + ((i * 5) % 11) }));

function Particles({ fine = false }: { fine?: boolean }) {
  return (
    <svg viewBox="0 0 210 110" aria-hidden="true" className="h-auto w-full max-w-[260px]">
      {fine ? (
        FINE_DOTS.map((dot) => <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="4" fill="#a8641c" />)
      ) : (
        <>
          <circle cx="42" cy="58" r="24" fill="#a8641c" />
          <circle cx="105" cy="48" r="21" fill="#a8641c" />
          <circle cx="166" cy="60" r="27" fill="#a8641c" />
        </>
      )}
    </svg>
  );
}

export default function PigmentationDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const d = (key: string) => t(`laser.pigmentation.detail.${key}`);

  const cards = t.raw('laser.pigmentation.detail.equipmentCards') as Record<'lucas' | 'clarity' | 'toning' | 'ulblanc', Card>;
  const stages = t.raw('laser.pigmentation.detail.threeStageSystem.stages') as Stage[];
  const idealFor = t.raw('laser.pigmentation.detail.idealFor') as string[];
  const faq = t.raw('laser.pigmentation.detail.faq') as { q: string; a: string }[];
  const wavelengthLabel = t('laser.center.detail.equipmentSection.labels.wavelength');
  const pico = (key: string) => d(`picoVsNano.${key}`);
  const compare = (key: string) => d(`picoVsNano.comparison.${key}`);

  const cardFacts = (card: Card) => [
    { label: t('laser.pigmentation.ui.duration'), value: card.duration },
    { label: t('laser.pigmentation.ui.downtime'), value: card.recovery },
    { label: t('laser.pigmentation.ui.recommendedSessions'), value: card.sessions },
  ];

  return (
    <div>
      <TreatmentHero
        breadcrumb={[{ navKey: 'laser', href: '/laser' }, { label: t('laser.pigmentation.name') }]}
        title={d('categoryName')}
        nameEn={category.nameEn}
        tagline={d('hero.subtitle')}
        description={d('hero.description')}
        // 피콜로는 쓸 수 있는 사진이 없어 글로만 소개한다
        media={{ kind: 'device', src: '/images/equipment/processed/equipment_clarity.png', alt: cards.clarity.name }}
        facts={[
          ...DEVICES.map(({ key, wavelength }) => ({ label: `${cards[key].name} ${wavelengthLabel}`, value: wavelength })),
          ...DEVICES.map(({ key }) => ({ label: `${cards[key].name} ${tCommon('duration')}`, value: cards[key].duration })),
        ]}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary
        name={t('laser.pigmentation.name')}
        intro={d('hero.description')}
        facts={Object.values(cards).map((card) => ({ label: `${card.name} ${tCommon('duration')}`, value: card.duration }))}
        priceId="pigmentation"
        priceRow="dualToning.single"
      />

      <PriceTable treatmentId="pigmentation" />

      {/* 색소 레이저 두 대, 그 아래에 유지 관리 시술 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('equipment.title')} lead={d('equipment.subtitle')} />
          <div className="mt-8 grid gap-14 md:mt-14 lg:grid-cols-2 lg:gap-16">
            {DEVICES.map(({ key, wavelength }) => {
              const card = cards[key];
              return (
                <article key={key}>
                  <h3 className="flex flex-wrap items-baseline gap-x-3">
                    <span className="text-xl font-bold text-secondary md:text-2xl">{card.name}</span>
                    <span className="font-serif text-lg text-primary-ink">{card.nameEn}</span>
                  </h3>
                  <p className="mt-1 text-body text-mono">{card.tagline}</p>
                  <dl className="mt-5 border-t border-secondary/25">
                    {[{ label: wavelengthLabel, value: wavelength }, ...cardFacts(card)].map((fact) => (
                      <div key={fact.label} className="grid grid-cols-[9.5rem_1fr] gap-4 border-b border-border py-2.5 text-body">
                        <dt className="text-mono-light">{fact.label}</dt>
                        <dd className="font-bold text-secondary">{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <ul className="mt-5 space-y-3">
                    {card.benefits.map((benefit) => (
                      <li key={benefit.title} className="text-body text-mono">
                        <span className="block font-bold text-secondary">{benefit.title}</span>
                        {benefit.desc}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <div className="mt-14 md:mt-20">
            <h3 className="mb-4 text-lg font-bold text-primary-ink">{stages[2].title}</h3>
            <ul>
              {CARE.map((key) => {
                const card = cards[key];
                return (
                  <li key={key} className="grid gap-x-16 gap-y-4 border-t border-border py-6 last:border-b md:py-8 lg:grid-cols-[4fr_8fr]">
                    <div>
                      <p className="flex flex-wrap items-baseline gap-x-3">
                        <span className="text-lg font-bold text-secondary md:text-xl">{card.name}</span>
                        <span className="font-serif text-base text-primary-ink">{card.nameEn}</span>
                      </p>
                      <p className="mt-1 text-body text-mono">{card.tagline}</p>
                    </div>
                    <div>
                      <ul className="grid gap-x-8 gap-y-3 md:grid-cols-3">
                        {card.benefits.map((benefit) => (
                          <li key={benefit.title} className="text-body text-mono">
                            <span className="block font-bold text-secondary">{benefit.title}</span>
                            {benefit.desc}
                          </li>
                        ))}
                      </ul>
                      <dl className="mt-5 grid gap-x-8 gap-y-2 text-small md:grid-cols-3">
                        {cardFacts(card).map((fact) => (
                          <div key={fact.label}>
                            <dt className="text-mono-light">{fact.label}</dt>
                            <dd className="text-body font-bold text-secondary">{fact.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* 피코초와 나노초 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={pico('title')} lead={pico('subtitle')} />
          <div className="mt-8 grid gap-10 md:mt-12 lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-16">
            <div className="grid grid-cols-2 gap-6">
              {([
                { name: pico('nanosecond'), unit: pico('nanosecondUnit'), size: pico('largeParticles'), discharge: pico('slowDischarge'), fine: false },
                { name: pico('picosecond'), unit: pico('picosecondUnit'), size: pico('fineParticles'), discharge: pico('fastDischarge'), fine: true },
              ]).map((side) => (
                <figure key={side.name} className="border-t border-secondary/25 pt-4">
                  <p className="text-lg font-bold text-secondary">{side.name}</p>
                  <p className="text-small text-mono-light">{side.unit}</p>
                  <div className="my-5"><Particles fine={side.fine} /></div>
                  <figcaption className="text-body text-mono">
                    <span className="block font-bold text-secondary">{side.size}</span>
                    {side.discharge}
                  </figcaption>
                </figure>
              ))}
              <p className="col-span-2 border-t border-secondary/25 pt-4 text-lg font-bold text-primary-ink">{pico('timesFaster')}</p>
            </div>
            <ComparisonTable
              highlight={2}
              headers={[compare('item'), pico('nanosecond'), pico('picosecond')]}
              rows={[
                [compare('pulseSpeed'), pico('nanosecondUnit'), pico('picosecondUnit')],
                [compare('particleSize'), compare('relativeLarge'), compare('fine')],
                [compare('tissueDamage'), compare('exists'), compare('minimal')],
                [compare('heatDamage'), compare('exists'), compare('almostNone')],
                [compare('downtime'), compare('relativeLong'), compare('short')],
                [compare('sessions'), compare('many'), compare('few')],
              ]}
            />
          </div>
        </div>
      </section>

      <PhotoBand
        title={d('threeStageSystem.title')}
        lead={d('threeStageSystem.subtitle')}
        image="/images/home/value-tailored.webp"
        rows={stages.map((stage) => ({
          title: (
            <span className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-base text-lamp">{stage.stage}</span>
              <span>{stage.title}</span>
              <span className="text-base font-normal text-linen/80">{stage.equipment}</span>
            </span>
          ),
          body: stage.description,
        }))}
      />

      {/* 증상별 추천 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('protocol.title')} />
          <ul className="mt-8 md:mt-12">
            {PROTOCOLS.map((key) => (
              <li key={key} className="grid gap-x-16 gap-y-4 border-t border-border py-5 last:border-b md:py-7 lg:grid-cols-[4fr_8fr]">
                <div>
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{d(`protocol.${key}.level`)}</h3>
                  <p className="mt-1 text-body text-mono">{d(`protocol.${key}.description`)}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-[2fr_1fr_1fr]">
                  <div className="col-span-2 md:col-span-1">
                    <dt className="text-small text-mono-light">{t('common.recommendedTreatment')}</dt>
                    <dd className="mt-0.5 text-lg font-bold text-secondary">{d(`protocol.${key}.treatment`)}</dd>
                  </div>
                  <div>
                    <dt className="text-small text-mono-light">{t('common.recommendedSessions')}</dt>
                    <dd className="mt-0.5 text-body text-mono">{d(`protocol.${key}.sessions`)}</dd>
                  </div>
                  <div>
                    <dt className="text-small text-mono-light">{t('common.sessionInterval')}</dt>
                    <dd className="mt-0.5 text-body text-mono">{d(`protocol.${key}.interval`)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section-gap-lg bg-background">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={t('common.recommended')} />
          <ul className="md:columns-2 md:gap-x-10">
            {idealFor.map((item) => (
              <li key={item} className="break-inside-avoid border-t border-secondary/15 py-3 text-body text-mono">{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/laser/pigmentation" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="pigmentation" />

      <TreatmentFaq title={t('common.faq')} items={faq} idPrefix="pigmentation" />

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={t('common.onlineConsultation')} />

      <section className="section-gap-lg bg-white pb-24 md:pb-32">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading size="h2" title={t('common.otherLaserTreatments')} />
          <LinkRows rows={LASER_CATEGORIES.filter((cat) => cat.id !== 'pigmentation').map((cat) => ({ href: cat.href, name: d(`otherCategories.${cat.id}`) }))} />
        </div>
      </section>
    </div>
  );
}

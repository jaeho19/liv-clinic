'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { DeviceStage, ProcessSteps, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero } from '@/components/treatment';
import { LASER_CATEGORIES } from '@/lib/constants';

interface StatItem {
  label: string;
  value: string;
  desc: string;
}

interface CategoryItem {
  name: string;
  nameEn: string;
  description: string;
  equipment: string[];
}

interface EquipmentItem {
  name: string;
  nameKo: string;
  wavelength: string;
  feature: string;
  targets: string[];
}

/** 고민(행) × 장비(칸: Clarity II · 피콜로 · CO2 레이저 · 울블랑). 피부톤에서 CO2 레이저는 토닝 장비가 아니므로 뺀다. */
const MATRIX = [
  [true, true, true, false],
  [true, false, false, false],
  [false, false, false, true],
  [true, false, false, false],
];

/** 첫 화면과 상담 안내는 태그를 그리지 않으므로 <br/> 을 줄바꿈으로 바꾼다 */
const lines = (html: string) => html.replace(/<br\s*\/?>/gi, '\n');

export default function LaserCenterDetail() {
  const t = useTranslations('treatments');
  const locale = useLocale();
  const d = (key: string) => t(`laser.center.detail.${key}`);
  const raw = (key: string) => t.raw(`laser.center.detail.${key}`);

  const stats = raw('stats') as StatItem[];
  const categoryTexts = raw('categories.items') as CategoryItem[];
  const matrixEquipment = raw('matrix.equipment') as string[];
  const concerns = raw('matrix.concerns') as string[];
  const equipmentItems = raw('equipmentSection.items') as EquipmentItem[];
  const benefits = raw('synergy.benefits') as { title: string; desc: string }[];

  // 아랍어 화면에서 '4 Types' 의 숫자가 줄 끝으로 밀리지 않게 방향을 따로 묶는다
  const isolate = (text: string) => (locale === 'ar' ? `\u2068${text}\u2069` : text);

  // 번역 파일의 id 는 언어에 따라 번역돼 있다 — 주소는 LASER_CATEGORIES 의 것을 같은 순서로 쓴다
  const categories = LASER_CATEGORIES.map(({ id, href }, i) => ({ ...categoryTexts[i], id, href }));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'laser' }]}
        title={d('hero.title')}
        nameEn="Laser Center"
        tagline={d('hero.subtitle')}
        description={lines(raw('hero.description') as string)}
        media={{ kind: 'photo', src: '/images/treatments/care-room.webp', alt: d('hero.title'), focus: 'object-left lg:object-right' }}
        facts={stats.map((stat) => ({ label: stat.label, value: isolate(`${stat.value} · ${stat.desc}`) }))}
      />

      {/* 고민별 치료 — 각 시술 페이지로 가는 줄 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('categories.title')} lead={d('categories.subtitle')} />
          <ul>
            {categories.map((category) => (
              <li key={category.id} className="border-t border-border last:border-b">
                <Link href={category.href} className="group grid gap-x-10 gap-y-3 py-6 sm:grid-cols-[1fr_auto] sm:items-center md:py-7">
                  <span>
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="text-lg font-bold text-secondary transition-colors group-hover:text-primary-ink md:text-xl">{category.name}</span>
                      {category.nameEn.toLowerCase() !== category.name.toLowerCase() && (
                        <span className="font-serif text-base text-primary-ink">{category.nameEn}</span>
                      )}
                    </span>
                    <span className="mt-1 block text-body text-mono">{category.description}</span>
                    <span className="mt-1 block text-small text-mono-light">{category.equipment.join(' · ')}</span>
                  </span>
                  <span className="inline-flex items-center gap-2 text-small font-bold text-primary-ink">
                    {d('viewMore')}
                    <svg className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1 motion-reduce:transition-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 어느 고민에 어느 장비를 쓰는지 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('matrix.title')} eyebrow={d('matrix.badge')} lead={d('matrix.subtitle')} className="mb-8 md:mb-12" />
          <table className="w-full table-fixed border-collapse text-small md:text-body">
            <caption className="pb-2 text-start text-lg font-bold text-primary-ink">{d('matrix.chartTitle')}</caption>
            <thead>
              <tr className="align-bottom [overflow-wrap:anywhere]">
                <td className="w-[29%] md:w-[26%]" />
                {matrixEquipment.map((name) => (
                  <th key={name} scope="col" className="px-0.5 py-3 text-center font-bold text-secondary md:px-4 md:py-4 md:text-lg">{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {concerns.map((concern, row) => (
                <tr key={concern} className="border-t border-secondary/15 last:border-b">
                  <th scope="row" className="py-4 pe-2 text-start font-bold text-secondary hyphens-auto [overflow-wrap:anywhere] md:py-5">{concern}</th>
                  {matrixEquipment.map((name, column) => (
                    <td key={name} className="px-1 py-4 text-center md:px-4 md:py-5">
                      {MATRIX[row]?.[column] && (
                        <svg className="mx-auto h-6 w-6 text-primary-ink" fill="none" stroke="currentColor" viewBox="0 0 24 24" role="img" aria-label={`${concern}, ${name}`}>
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 보유 장비와 함께 쓰는 까닭 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <div className="grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <DeviceStage
              src="/images/equipment/processed/equipment_clarity.png"
              alt={equipmentItems[0].name}
              sizes="(min-width: 1024px) 460px, 100vw"
              className="aspect-[4/3] rounded-2xl lg:aspect-[4/5]"
            />
            <div>
              <SectionHeading title={d('equipmentSection.title')} eyebrow={d('equipmentSection.badge')} lead={d('equipmentSection.subtitle')} className="mb-6 md:mb-10" />
              <RowList
                rows={equipmentItems.map((item) => ({
                  title: (
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      {item.nameKo}
                      {item.name !== item.nameKo && <span className="font-serif text-base font-normal text-primary-ink">{item.name}</span>}
                    </span>
                  ),
                  body: (
                    <dl className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-3">
                      {[
                        { label: d('equipmentSection.labels.wavelength'), value: item.wavelength },
                        { label: d('equipmentSection.labels.feature'), value: item.feature },
                        // 적응증은 셋까지만 — 지금까지 화면에 내던 것과 같게
                        { label: d('equipmentSection.labels.indications'), value: item.targets.slice(0, 3).join(' · ') },
                      ].map((spec) => (
                        <div key={spec.label} className="grid grid-cols-[7rem_1fr] items-baseline sm:block">
                          <dt className="text-small text-mono-light">{spec.label}</dt>
                          <dd>{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ),
                }))}
              />
            </div>
          </div>

          <div className="mt-14 md:mt-24">
            <SectionHeading size="h2" title={d('synergy.title')} lead={d('synergy.subtitle')} />
            <ul className="mt-6 grid gap-x-10 md:mt-10 md:grid-cols-3">
              {benefits.map((benefit) => (
                <li key={benefit.title} className="border-t border-secondary/25 py-5">
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{benefit.title}</h3>
                  <p className="mt-1 whitespace-pre-line text-body text-mono">{lines(benefit.desc)}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 시술 과정 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('process.title')} className="mb-8 md:mb-12" />
          <ProcessSteps steps={raw('process.steps') as { title: string; desc: string }[]} />
        </div>
      </section>

      <TreatmentFaq title={d('faq.title')} items={raw('faq.items') as { q: string; a: string }[]} idPrefix="laser-center" />

      <TreatmentCta title={d('cta.title')} description={lines(raw('cta.description') as string)} bookLabel={d('cta.buttonConsult')} />
    </>
  );
}

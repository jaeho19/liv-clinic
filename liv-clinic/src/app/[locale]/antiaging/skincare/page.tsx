'use client';

import { useTranslations } from 'next-intl';
import InternationalNotice from '@/components/sections/InternationalNotice';
import TreatmentSummary from '@/components/sections/TreatmentSummary';
import RelatedColumns from '@/components/sections/RelatedColumns';
import {
  DeviceStage, InfoColumns, PhotoBand, RowList, SectionHeading, TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';

interface ProgramItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  details: string;
}

interface EquipmentItem {
  id: string;
  name: string;
  brand: string;
  description: string;
  feature: string;
}

interface DifferentiatorItem {
  id: string;
  title: string;
  description: string;
}

interface TreatmentValues {
  duration: string;
  anesthesia: string;
  recovery: string;
  results: string;
}

export default function SkincarePage() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`antiaging.skincare.detail.${key}`);

  const programs = t.raw('antiaging.skincare.detail.programsSection.items') as ProgramItem[];
  const equipment = t.raw('antiaging.skincare.detail.equipmentSection.items') as EquipmentItem[];
  const differentiators = t.raw('antiaging.skincare.detail.differentiatorSection.items') as DifferentiatorItem[];
  const values = t.raw('antiaging.skincare.detail.treatmentValues') as TreatmentValues;
  const idealFor = t.raw('antiaging.skincare.detail.idealFor.items') as string[];
  const faqs = t.raw('antiaging.skincare.detail.faqs.items') as { q: string; a: string }[];
  const facts = (['duration', 'anesthesia', 'recovery', 'results'] as const).map((key) => ({
    label: d(`treatmentInfo.labels.${key}`),
    value: values[key],
  }));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging', href: '/antiaging' }, { navKey: 'skincare' }]}
        title={t('antiaging.skincare.name')}
        nameEn={t('antiaging.skincare.fullName')}
        tagline={t('antiaging.skincare.tagline')}
        description={t('antiaging.skincare.description')}
        media={{
          kind: 'photo',
          src: '/images/official/Gemini_Generated_Image_2xgc3c2xgc3c2xgc.png',
          alt: d('heroImageAlt'),
          // 1.1배는 사진 오른쪽 아래 끝의 생성 표시(별 모양)를 칸 밖으로 보내려는 것 — 예전 세로 칸에서도 잘려 있었다
          focus: 'object-[60%_55%] origin-top-left scale-110',
        }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만). 가격표가 없는 페이지라 아래 여백을 따로 둔다. */}
      <div className="bg-background not-empty:pb-12 md:not-empty:pb-20">
        <TreatmentSummary name={t('antiaging.skincare.name')} intro={t('antiaging.skincare.description')} facts={facts} />
      </div>

      {/* 피부관리 종류 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading
            title={d('programsSection.title')}
            eyebrow={d('programsSection.badge')}
            lead={d('programsSection.subtitle')}
            className="mb-8 md:mb-12"
          />
          <ul className="grid lg:grid-cols-2 lg:gap-x-16">
            {programs.map((program) => (
              <li key={program.id} className="border-t border-border py-5 last:border-b md:py-7 lg:nth-last-2:border-b">
                <h3 className="text-lg font-bold text-secondary md:text-xl">{program.title}</h3>
                <p className="font-serif text-base text-primary-ink">{program.subtitle}</p>
                <p className="mt-2 text-body text-mono">{program.description}</p>
                <p className="mt-1 text-small text-mono-light">{program.details}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 사용 장비 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <DeviceStage
            src="/images/equipment/processed/equipment_ulblanc.png"
            alt={equipment.find((item) => item.id === 'ulblanc')?.name ?? ''}
            sizes="(min-width: 1024px) 460px, 100vw"
            className="aspect-[4/3] rounded-2xl lg:aspect-[4/5]"
          />
          <div>
            <SectionHeading
              title={d('equipmentSection.title')}
              eyebrow={d('equipmentSection.badge')}
              lead={d('equipmentSection.subtitle')}
              className="mb-6 md:mb-10"
            />
            <RowList
              rows={equipment.map((item) => ({
                title: (
                  <span className="flex flex-wrap items-baseline gap-x-3">
                    {item.name}
                    <span className="font-serif text-base font-normal text-primary-ink">{item.brand}</span>
                  </span>
                ),
                body: (
                  <>
                    {item.description}
                    <span className="mt-1 block text-small text-mono-light">{item.feature}</span>
                  </>
                ),
              }))}
            />
          </div>
        </div>
      </section>

      {/* 리브성형외과 피부관리의 차별점 — 관리실 사진 */}
      <PhotoBand
        title={d('differentiatorSection.title')}
        eyebrow={d('differentiatorSection.badge')}
        lead={d('differentiatorSection.subtitle')}
        image="/images/treatments/care-room.webp"
        focus="object-[60%_50%]"
        rows={differentiators.map((item) => ({ title: item.title, body: item.description }))}
      />

      {/* 시술 정보 — 시간·마취·회복·효과는 첫 화면 아래 줄에 있다 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={d('treatmentInfo.title')} />
          <InfoColumns columns={[{ title: d('idealFor.title'), items: idealFor }]} />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/antiaging/skincare" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="skincare" />

      <TreatmentFaq title={d('faqs.title')} items={faqs} idPrefix="skincare" />

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={d('cta.button')} />
    </>
  );
}

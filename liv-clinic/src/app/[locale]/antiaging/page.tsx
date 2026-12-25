import { use } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { RowList, SectionHeading, TreatmentCta, TreatmentHero } from '@/components/treatment';
import TreatmentIndex, { type IndexItem } from '@/components/treatment/TreatmentIndex';
import { TREATMENTS } from '@/lib/constants';
import { routing } from '@/i18n/routing';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

const antiagingTreatments = Object.values(TREATMENTS.antiaging);

// 제품 사진은 흰 바탕째 찍혀 있다. 스킨케어는 병원 관리실 사진을 쓴다.
const PICTURES: Record<string, IndexItem['picture']> = {
  botox: { src: TREATMENTS.antiaging.botox.thumbnail, fit: 'paper' },
  filler: { src: TREATMENTS.antiaging.filler.thumbnail, fit: 'paper' },
  skinbooster: { src: TREATMENTS.antiaging.skinbooster.thumbnail, fit: 'photo' },
  skincare: { src: '/images/treatments/care-room.webp', fit: 'photo' },
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'antiaging', '/antiaging');
}

export default function AntiagingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  // params 를 기다려 꺼낸다. 그냥 꺼내면 locale 이 undefined 라 페이지가 동적으로 바뀐다(categoryPagesStatic.test.tsx)
  const { locale } = use(params);
  setRequestLocale(locale);

  const t = useTranslations('antiagingPage');
  const tNav = useTranslations('nav');
  const tTreatments = useTranslations('treatments');

  const items = antiagingTreatments.map((treatment) => ({
    href: `/antiaging/${treatment.id}`,
    name: tTreatments(`antiaging.${treatment.id}.name`),
    nameEn: treatment.nameEn,
    description: locale === 'ko' ? treatment.description : tTreatments(`antiaging.${treatment.id}.description`),
    duration: tTreatments(`antiaging.${treatment.id}.detail.treatmentValues.duration`),
    recovery: tTreatments(`antiaging.${treatment.id}.detail.treatmentValues.recovery`),
    picture: PICTURES[treatment.id],
  }));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging' }]}
        title={tNav('antiaging')}
        nameEn={t('hero.subtitle')}
        description={`${t('hero.description1')}\n${t('hero.description2')}`}
        media={{ kind: 'photo', src: '/images/home/program-antiaging.webp', alt: tNav('antiaging'), focus: 'object-[50%_40%]' }}
      />

      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('lineup.title')} eyebrow={t('lineup.subtitle')} className="mb-8 md:mb-12" />
          <TreatmentIndex items={items} />
        </div>
      </section>

      <section className="section-gap-lg bg-background">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl lg:aspect-[4/5]">
            <Image src="/images/antiaging-hero.jpg" alt="" fill sizes="(min-width: 1024px) 862px, 100vw" className="object-cover object-[36%_50%]" />
          </div>
          <div>
            <SectionHeading title={t('benefits.title')} eyebrow={t('benefits.subtitle')} lead={t('benefits.description')} className="mb-6 md:mb-10" />
            <RowList
              rows={(['authentic', 'customized', 'natural'] as const).map((key) => ({
                title: t(`benefits.${key}.title`),
                body: t(`benefits.${key}.description`),
              }))}
            />
          </div>
        </div>
      </section>

      <TreatmentCta title={t('cta.title')} description={t('cta.description')} bookLabel={t('cta.button')} />
    </>
  );
}

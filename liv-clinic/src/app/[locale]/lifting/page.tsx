import { use } from 'react';
import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import LiftingComparison from '@/components/sections/LiftingComparison';
import { PhotoBand, SectionHeading, TreatmentCta, TreatmentHero } from '@/components/treatment';
import TreatmentIndex, { type IndexItem } from '@/components/treatment/TreatmentIndex';
import { routing } from '@/i18n/routing';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

// 목록 순서와 사진. 울쎄라는 서랍까지 온전한 사진을, 써마지는 다리와 바퀴까지 나온 사진을 쓴다.
const LINEUP: { id: string; picture: IndexItem['picture'] }[] = [
  { id: 'aptos', picture: { src: '/images/treatments/aptos.png', fit: 'object' } },
  { id: 'ulthera', picture: { src: '/images/treatments/ulthera.png', fit: 'stand' } },
  // 정사각 파일이라 세로로 긴 휴대폰 칸에서만 키운다
  { id: 'thermage', picture: { src: '/images/equipment/processed/equipment_thermage-stage.png', fit: 'stand', focus: 'origin-bottom max-md:scale-[1.2]' } },
  { id: 'onda', picture: { src: '/images/treatments/onda.png', fit: 'stand' } },
  { id: 'density', picture: { src: '/images/treatments/density.png', fit: 'stand' } },
  { id: 'shurink', picture: { src: '/images/treatments/shurink.png', fit: 'stand' } },
  { id: 'thread', picture: { src: '/images/treatments/thread.png', fit: 'paper' } },
];

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'lifting', '/lifting');
}

export default function LiftingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  // params 를 기다려 꺼낸다. 그냥 꺼내면 locale 이 undefined 라 페이지가 동적으로 바뀐다(categoryPagesStatic.test.tsx)
  const { locale } = use(params);
  setRequestLocale(locale);

  const t = useTranslations('liftingPage');
  const tNav = useTranslations('nav');

  const items = LINEUP.map(({ id, picture }) => ({
    href: `/lifting/${id}`,
    name: t(`treatments.${id}.name`),
    nameEn: t(`treatments.${id}.nameEn`),
    description: t(`treatments.${id}.description`),
    duration: t(`treatments.${id}.duration`),
    recovery: t(`treatments.${id}.recovery`),
    picture: { ...picture, alt: t(`treatments.${id}.${t.has(`treatments.${id}.imageAlt`) ? 'imageAlt' : 'name'}`) },
  }));

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting' }]}
        title={tNav('lifting')}
        nameEn={t('hero.subtitle')}
        description={`${t('hero.description1')}\n${t('hero.description2')}`}
        media={{ kind: 'photo', src: '/images/treatments/lifting-care.webp', alt: tNav('lifting'), focus: 'object-[45%_20%]' }}
      />

      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('lineup.title')} eyebrow={t('lineup.subtitle')} className="mb-8 md:mb-12" />
          <TreatmentIndex items={items} />
        </div>
      </section>

      {/* 비교표 앞에 둔다 — 끝에 두면 상담 구역과 호두색 띠가 맞붙는다 */}
      <PhotoBand
        title={t('whyChoose.title')}
        eyebrow={t('whyChoose.subtitle')}
        image="/images/home/value-natural.webp"
        rows={(['certification', 'experts', 'customized'] as const).map((key) => ({
          title: t(`whyChoose.${key}.title`),
          body: (
            <>
              {t(`whyChoose.${key}.description1`)}
              <br />
              {t(`whyChoose.${key}.description2`)}
            </>
          ),
        }))}
      />

      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('compare.title')} eyebrow={t('compare.subtitle')} lead={t('compare.description')} className="mb-8 md:mb-12" />
          <LiftingComparison />
          <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8 md:mt-10">
            <p className="text-lg font-bold text-secondary">{t('compare.cta.question')}</p>
            <Link
              href="/contact"
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-secondary px-8 py-3 font-bold text-secondary transition-colors duration-300 hover:bg-secondary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
            >
              {t('compare.cta.button')}
            </Link>
          </div>
        </div>
      </section>

      <TreatmentCta title={t('cta.title')} description={t('cta.description')} bookLabel={t('cta.button')} />
    </>
  );
}

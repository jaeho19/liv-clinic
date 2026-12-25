'use client';

import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { ComparisonTable, RowList, SectionHeading, TreatmentCta, TreatmentHero } from '@/components/treatment';

/** 프로그램마다 인물 사진 하나와 장비·제품 사진. 인물은 분위기를 보여 주는 그림이라 시술 전후로 견주어 보이지 않는다. stand 는 바닥에 세우는 장비(배경을 지운 PNG), paper 는 흰 바탕째 찍힌 사진. */
const PROGRAMS = [
  {
    id: 'lifting',
    href: '/lifting',
    face: { src: '/images/signature/lifting-woman.webp', focus: 'object-[62%_50%]' },
    pictures: [
      // 둘 다 파일 둘레에 빈 여백이 있어, 인물 옆의 좁은 칸에서는 키워야 장비가 보인다
      { src: '/images/treatments/ulthera.png', fit: 'stand', focus: 'origin-bottom scale-[1.5]' },
      { src: '/images/equipment/processed/equipment_thermage-stage.png', fit: 'stand', focus: 'origin-bottom scale-[1.75]' },
    ],
  },
  { id: 'total', href: '/lifting/thread', face: { src: '/images/signature/bridal.webp', focus: 'object-[50%_20%]' }, pictures: [{ src: '/images/treatments/thread.png', fit: 'paper' }] },
  {
    id: 'petit',
    href: '/antiaging',
    face: { src: '/images/signature/v-line.webp', focus: 'object-[50%_30%]' },
    pictures: [
      { src: '/images/Gemini_Generated_Image_7od8k07od8k07od8.png', fit: 'paper', focus: 'object-[50%_22%]' },
      { src: '/images/filler-hero-new.png', fit: 'paper' },
    ],
  },
  { id: 'glow', href: '/antiaging/skinbooster', face: { src: '/images/signature/glow-skin.webp', focus: 'object-[50%_30%]' }, pictures: [{ src: '/images/Gemini_Generated_Image_a2ghqha2ghqha2gh.png', fit: 'photo' }] },
] as const;

const FIT = {
  stand: 'object-contain object-bottom drop-shadow-[0_16px_18px_rgba(46,26,19,0.2)]',
  paper: 'object-cover mix-blend-multiply',
  photo: 'object-cover',
} as const;

function ProgramPicture({ face, pictures, lead }: { face: (typeof PROGRAMS)[number]['face']; pictures: (typeof PROGRAMS)[number]['pictures']; lead: boolean }) {
  const sizes = lead ? '(min-width: 1024px) 400px, 60vw' : '(min-width: 1024px) 240px, 50vw';
  const portrait = (
    <Image src={face.src} alt="" fill sizes={lead ? '(min-width: 1024px) 460px, 70vw' : '(min-width: 1024px) 400px, 100vw'} className={`object-cover ${face.focus}`} />
  );

  // 장비는 한 바닥에 나란히 세운다
  if (pictures[0].fit === 'stand') {
    return (
      <div className="grid aspect-[4/3] grid-cols-[4fr_5fr] gap-2">
        <div className="relative overflow-hidden rounded-2xl">{portrait}</div>
        <div className="device-stage relative isolate flex overflow-hidden rounded-2xl">
          {pictures.map((picture) => (
            <div key={picture.src} className="relative flex-1">
              <Image src={picture.src} alt="" fill sizes={sizes} className={`${FIT[picture.fit]} ${'focus' in picture ? picture.focus : ''}`} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 self-start">
      <div className="relative col-span-2 aspect-[3/2] overflow-hidden rounded-2xl">{portrait}</div>
      {pictures.map((picture) => (
        <div key={picture.src} className={`device-stage-plain relative isolate overflow-hidden rounded-2xl ${pictures.length > 1 ? 'aspect-[4/3]' : 'col-span-2 aspect-[5/2]'}`}>
          <Image src={picture.src} alt="" fill sizes={sizes} className={`${FIT[picture.fit]} ${'focus' in picture ? picture.focus : ''}`} />
        </div>
      ))}
    </div>
  );
}

export default function SignatureDetail() {
  const t = useTranslations('signaturePage');
  const tCommon = useTranslations('common');
  const tHome = useTranslations('sections.signature');
  const isKorean = useLocale() === 'ko';

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'signature' }]}
        title={t('hero.title')}
        nameEn={t('hero.subtitle')}
        description={`${t('hero.description1')}\n${t('hero.description2')}`}
        media={{ kind: 'photo', src: '/images/treatments/consult-desk.webp', alt: t('hero.title'), focus: 'object-[72%_35%]' }}
      />

      {/* 프로그램 네 가지 — 눌러야 보이던 설명을 펼치고, 위의 이름은 그 자리로 내려가는 차례로 쓴다.
          외국어 제목과 안내는 없앤 전후 사진 카드("카드에 마우스를 올려…")를 가리켜, 홈의 같은 구역 제목을 대신 쓴다. */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading
            id="signature-programs-title"
            title={isKorean ? t('photoComparison.title') : tHome('subtitle')}
            lead={isKorean ? t('photoComparison.description') : undefined}
          />
          <ul className="mt-6 flex flex-wrap gap-x-8 md:mt-8">
            {PROGRAMS.map(({ id }) => (
              <li key={id}>
                <a
                  href={`#section-${id}`}
                  className="inline-flex min-h-11 items-center font-bold text-secondary underline decoration-primary/60 underline-offset-8 transition-colors hover:decoration-secondary"
                >
                  {t(`programs.${id}.subtitle`)}
                </a>
              </li>
            ))}
          </ul>

          <div id="signature-cards-grid" className="mt-8 scroll-mt-24 md:mt-12">
            {PROGRAMS.map(({ id, href, face, pictures }, index) => {
              const lead = index === 0;
              const title = t(`programs.${id}.title`);
              return (
                <article
                  key={id}
                  id={`section-${id}`}
                  className={`grid scroll-mt-20 gap-6 border-t border-border py-8 last:border-b md:py-12 lg:gap-16 ${lead ? 'lg:grid-cols-[7fr_5fr] lg:items-center' : 'lg:grid-cols-[4fr_8fr]'}`}
                >
                  <ProgramPicture face={face} pictures={pictures} lead={lead} />

                  <div>
                    <p className="font-serif text-lg text-primary-ink">{title}</p>
                    <h3 className="mt-1 text-2xl font-bold text-secondary md:text-3xl">{t(`programs.${id}.subtitle`)}</h3>
                    <p className="mt-1 text-lg text-mono">{t(`programs.${id}.tagline`)}</p>
                    <p className="mt-4 text-body leading-relaxed text-mono">{t(`programs.${id}.description`)}</p>

                    <div className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
                      <ul>
                        {(t.raw(`programs.${id}.features`) as string[]).map((feature) => (
                          <li key={feature} className="border-t border-border py-2 text-body text-secondary">{feature}</li>
                        ))}
                      </ul>
                      <dl className="space-y-3 border-t border-border pt-2">
                        <div>
                          <dt className="text-small text-mono-light">{tCommon('duration')}</dt>
                          <dd className="text-body font-bold text-secondary">{t(`programs.${id}.duration`)}</dd>
                        </div>
                        <div>
                          <dt className="text-small text-mono-light">{tCommon('recommendedFor')}</dt>
                          <dd className="text-body font-bold text-secondary">{t(`programs.${id}.recommended`)}</dd>
                        </div>
                      </dl>
                    </div>

                    <Link href={href} className="group mt-4 inline-flex min-h-11 items-center gap-2 font-bold text-secondary">
                      <span className="sr-only">{title} — </span>
                      <span className="border-b border-secondary/40 pb-0.5 transition-colors group-hover:border-secondary">{tCommon('learnMore')}</span>
                      <svg className="h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section-gap-lg bg-background">
        <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
          <SectionHeading title={t('whySignature.title')} eyebrow={t('whySignature.subtitle')} />
          <RowList
            rows={(['synergy', 'price', 'protocol'] as const).map((key) => ({
              title: t(`whySignature.${key}.title`),
              body: t(`whySignature.${key}.description`),
            }))}
          />
        </div>
      </section>

      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={t('comparison.title')} eyebrow={t('comparison.subtitle')} className="mb-8 md:mb-12" />
          <ComparisonTable
            headers={(['item', 'individual', 'signature'] as const).map((key) => t(`comparison.headers.${key}`))}
            rows={(['effect', 'price', 'time', 'result'] as const).map((row) =>
              (['label', 'individual', 'signature'] as const).map((cell) => t(`comparison.rows.${row}.${cell}`))
            )}
            highlight={2}
          />
        </div>
      </section>

      <TreatmentCta title={t('cta.title')} description={t('cta.description')} bookLabel={tCommon('freeConsultation')} />
    </>
  );
}

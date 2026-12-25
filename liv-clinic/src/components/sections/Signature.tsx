'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { AnimateOnScroll } from '@/components/ui';
import { trackCTAClick } from '@/lib/analytics-events';

const programsConfig = [
  { id: 'lifting', href: '/lifting', image: '/images/home/program-lifting.webp', focus: 'object-[50%_25%]' },
  { id: 'antiaging', href: '/antiaging', image: '/images/home/program-antiaging.webp', focus: 'object-[50%_35%]' },
  { id: 'rejuvenation', href: '/laser', image: '/images/home/program-rejuvenation.webp', focus: 'object-[50%_60%]' },
] as const;

/** 시그니처 프로그램 — PC 는 리프팅을 왼쪽에 크게, 나머지 둘을 오른쪽에 위아래로 둔다. */
export default function Signature() {
  const t = useTranslations('sections.signature');
  const tCommon = useTranslations('common');

  return (
    <section className="section-gap bg-background">
      <div className="container-custom">
        <AnimateOnScroll animation="fadeInUpSmooth">
          <div className="mb-8 md:mb-14">
            <p className="mb-1 font-serif text-xl text-primary-ink md:mb-2 md:text-h3">{t('title')}</p>
            <h2 className="font-heading text-h1 text-secondary">{t('subtitle')}</h2>
          </div>
        </AnimateOnScroll>

        <div className="grid gap-10 lg:grid-cols-2 lg:grid-rows-2 lg:gap-x-16 lg:gap-y-14">
          {programsConfig.map((program, index) => {
            const title = t(`programs.${program.id}.title`);
            const titleEn = t(`programs.${program.id}.titleEn`);
            const features = t.raw(`programs.${program.id}.features`) as string[];
            const lead = index === 0;
            return (
              <AnimateOnScroll key={program.id} animation="fadeInUpSmooth" className={lead ? 'lg:row-span-2' : ''}>
                <Link
                  href={program.href}
                  onClick={() => trackCTAClick('signature_card', program.id)}
                  className="group flex h-full flex-col rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary"
                >
                  <div className={`relative overflow-hidden rounded-2xl aspect-[3/2] ${lead ? 'lg:aspect-auto lg:min-h-[560px] lg:flex-1' : 'lg:aspect-[2/1]'}`}>
                    <Image
                      src={program.image}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 560px, (min-width: 1024px) 46vw, 100vw"
                      className={`object-cover ${program.focus} transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100`}
                    />
                  </div>

                  <div className="pt-5">
                    <h3 className="flex flex-wrap items-baseline gap-x-3 text-secondary">
                      <span className={`font-bold ${lead ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'}`}>{title}</span>
                      {titleEn.toLowerCase() !== title.toLowerCase() && (
                        <span className="font-serif text-lg text-primary-ink">{titleEn}</span>
                      )}
                    </h3>
                    <p className="mt-1 font-bold text-primary-ink">{t(`programs.${program.id}.subtitle`)}</p>
                    <p className="mt-2 text-body text-mono">{t(`programs.${program.id}.description`)}</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {features.map((feature) => (
                        <li key={feature} className="rounded-full border border-primary/50 px-3 py-1 text-small text-secondary">
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <span className="mt-4 inline-flex items-center gap-2 font-bold text-secondary">
                      <span className="sr-only">{title} — </span>
                      <span className="border-b border-secondary/40 pb-0.5 transition-colors group-hover:border-secondary">{tCommon('learnMore')}</span>
                      <svg className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </span>
                  </div>
                </Link>
              </AnimateOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
}

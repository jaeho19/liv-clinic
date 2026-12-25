import type { ReactNode } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { SITE_INFO } from '@/lib/constants';
import SectionHeading from './SectionHeading';

type Props = {
  title: string;
  eyebrow?: string;
  description: string;
  bookLabel: string;
  /** 진료 시간 한 줄 */
  hours?: string;
  /** 맨 아랫줄에 덧붙일 링크(카카오 상담 등) */
  children?: ReactNode;
};

/** 시술 페이지 끝의 상담 안내 — 첫 화면과 같은 호두색, 오른쪽에 상담실 사진. */
export default function TreatmentCta({ title, eyebrow, description, bookLabel, hours, children }: Props) {
  const tNav = useTranslations('nav');
  return (
    <section className="bg-walnut text-linen">
      <div className="grid lg:grid-cols-2">
        <div className="relative aspect-[16/9] overflow-hidden lg:order-2 lg:aspect-auto lg:min-h-[460px]">
          <Image src="/images/treatments/consulting-room.webp" alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[70%_50%]" />
        </div>
        <div className="flex flex-col justify-center px-[var(--container-padding)] py-12 lg:py-16 lg:pe-14 lg:ps-[max(var(--container-padding),calc((100vw_-_var(--container-max))/2_+_var(--container-padding)))]">
          <SectionHeading title={title} eyebrow={eyebrow} onDark />
          <p className="mt-5 whitespace-pre-line text-base leading-relaxed md:text-lg text-linen/90">{description}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/contact"
              className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-linen px-8 py-3 text-center font-bold text-secondary transition-colors duration-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lamp"
            >
              {bookLabel}
            </Link>
            <a
              href={`tel:${SITE_INFO.phone}`}
              dir="ltr"
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-linen/50 px-8 py-3 font-bold text-linen transition-colors duration-300 hover:border-linen hover:bg-linen/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lamp"
            >
              {SITE_INFO.phone}
            </a>
          </div>
          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1 text-small text-linen/70">
            {hours && <span>{hours}</span>}
            <Link href="/about/location" className="inline-flex items-center underline underline-offset-4 hover:text-linen">{tNav('aboutLocation')}</Link>
            {children}
          </p>
        </div>
      </div>
    </section>
  );
}

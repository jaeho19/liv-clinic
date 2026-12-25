import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';

/**
 * stand: 바퀴로 서는 장비(배경을 지운 PNG) — 바닥 위에 세운다
 * object: 배경을 지운 제품
 * paper: 흰 바탕째 찍힌 사진 — 바탕을 무대 색에 스며들게 한다
 * photo: 칸을 가득 채우는 사진
 */
const FIT = {
  stand: 'object-contain object-bottom drop-shadow-[0_10px_12px_rgba(46,26,19,0.2)]',
  object: 'object-contain p-2.5 md:p-5',
  paper: 'object-cover mix-blend-multiply',
  photo: 'object-cover',
} as const;

export type IndexItem = {
  href: string;
  name: string;
  nameEn: string;
  description: string;
  duration: string;
  recovery: string;
  picture: { src: string; alt?: string; fit: keyof typeof FIT; focus?: string };
};

/** 시술 목록 — 같은 카드를 늘어놓는 대신 사진·이름·설명을 한 줄에 두고 가는 선으로 나눈다. 줄 전체가 그 시술 페이지로 가는 링크다. */
export default function TreatmentIndex({ items }: { items: readonly IndexItem[] }) {
  const t = useTranslations('treatments.common');

  return (
    <ul>
      {items.map(({ href, name, nameEn, description, duration, recovery, picture }) => (
        <li key={href} className="border-t border-border last:border-b">
          <Link
            href={href}
            className="group grid grid-cols-[6.5rem_1fr] gap-x-5 py-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary md:grid-cols-[13rem_1fr] md:items-center md:gap-x-8 lg:grid-cols-[15rem_4fr_7fr_1.25rem] lg:gap-x-12 lg:py-7"
          >
            <div className={`${picture.fit === 'stand' ? 'device-stage' : 'device-stage-plain'} relative isolate aspect-[4/5] self-start overflow-hidden rounded-xl md:aspect-[4/3] md:self-auto`}>
              <Image
                src={picture.src}
                alt={picture.alt ?? ''}
                fill
                sizes="(min-width: 1024px) 240px, (min-width: 768px) 208px, 104px"
                className={`${FIT[picture.fit]} ${picture.focus ?? ''}`}
              />
            </div>

            <div className="min-w-0 lg:contents">
              <h3>
                <span className="block break-words text-xl font-bold text-secondary transition-colors group-hover:text-primary-ink md:text-2xl">{name}</span>
                {nameEn.toLowerCase() !== name.toLowerCase() && <span className="mt-0.5 block font-serif text-lg text-primary-ink">{nameEn}</span>}
              </h3>
              <div className="mt-2 lg:mt-0">
                <p className="text-body text-mono">{description}</p>
                <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1 text-small">
                  {[
                    { label: t('duration'), value: duration },
                    { label: t('recovery'), value: recovery },
                  ].map((fact) => (
                    <div key={fact.label} className="flex flex-wrap gap-x-2">
                      <dt className="text-mono-light">{fact.label}</dt>
                      <dd className="font-bold text-secondary">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <svg className="hidden h-5 w-5 text-primary-ink transition-transform group-hover:translate-x-1 motion-reduce:transition-none lg:block rtl:-scale-x-100 rtl:group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}

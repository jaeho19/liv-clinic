import { useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import { TREATMENTS } from '@/lib/constants';
import { getRelatedTreatmentLabel } from '@/lib/treatmentsI18n';
import SectionHeading from './SectionHeading';

/** 함께 보면 좋은 시술 — 이름과 한 줄 설명만 가는 선으로 나눠 적는다. */
export default function RelatedTreatments({ title, eyebrow, ids }: { title: string; eyebrow?: string; ids: readonly string[] }) {
  const locale = useLocale();
  const items = ids.slice(0, 3).flatMap((id) => {
    const found =
      TREATMENTS.lifting[id as keyof typeof TREATMENTS.lifting] ||
      TREATMENTS.antiaging[id as keyof typeof TREATMENTS.antiaging] ||
      TREATMENTS.laser[id as keyof typeof TREATMENTS.laser];
    return found ? [{ id, found, label: getRelatedTreatmentLabel(id, locale) }] : [];
  });
  if (items.length === 0) return null;

  return (
    <section className="section-gap-lg bg-white pb-24 md:pb-32">
      <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <SectionHeading title={title} eyebrow={eyebrow} size="h2" />
        <ul>
          {items.map(({ id, found, label }) => {
            const name = label?.name ?? found.name;
            return (
              <li key={id} className="border-t border-border last:border-b">
                <Link href={`/${found.category}/${found.id}`} className="group flex items-center justify-between gap-6 py-5 md:py-6">
                  <span>
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <span className="text-lg font-bold text-secondary transition-colors group-hover:text-primary-ink md:text-xl">{name}</span>
                      {found.nameEn.toLowerCase() !== name.toLowerCase() && <span className="font-serif text-base text-primary-ink">{found.nameEn}</span>}
                    </span>
                    <span className="mt-1 block text-body text-mono">{label?.desc ?? found.shortDesc}</span>
                  </span>
                  <svg className="h-5 w-5 shrink-0 text-primary-ink transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1 motion-reduce:transition-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

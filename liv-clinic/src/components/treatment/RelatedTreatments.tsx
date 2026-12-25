import { useLocale } from 'next-intl';
import { TREATMENTS } from '@/lib/constants';
import { getRelatedTreatmentLabel } from '@/lib/treatmentsI18n';
import LinkRows from './LinkRows';
import SectionHeading from './SectionHeading';

/** 함께 보면 좋은 시술 */
export default function RelatedTreatments({ title, eyebrow, ids }: { title: string; eyebrow?: string; ids: readonly string[] }) {
  const locale = useLocale();
  const rows = ids.slice(0, 3).flatMap((id) => {
    const found =
      TREATMENTS.lifting[id as keyof typeof TREATMENTS.lifting] ||
      TREATMENTS.antiaging[id as keyof typeof TREATMENTS.antiaging] ||
      TREATMENTS.laser[id as keyof typeof TREATMENTS.laser];
    if (!found) return [];
    const label = getRelatedTreatmentLabel(id, locale);
    const name = label?.name ?? found.name;
    return [{
      href: `/${found.category}/${found.id}`,
      name,
      nameEn: found.nameEn.toLowerCase() === name.toLowerCase() ? undefined : found.nameEn,
      desc: label?.desc ?? found.shortDesc,
    }];
  });
  if (rows.length === 0) return null;

  return (
    <section className="section-gap-lg bg-white pb-24 md:pb-32">
      <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <SectionHeading title={title} eyebrow={eyebrow} size="h2" />
        <LinkRows rows={rows} />
      </div>
    </section>
  );
}

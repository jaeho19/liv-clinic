import { Link } from '@/i18n/routing';

export type LinkRow = { href: string; name: string; nameEn?: string; desc?: string };

/** 다른 시술로 가는 줄 — 이름과 한 줄 설명만 가는 선으로 나눠 적는다. */
export default function LinkRows({ rows }: { rows: LinkRow[] }) {
  return (
    <ul>
      {rows.map(({ href, name, nameEn, desc }) => (
        <li key={href} className="border-t border-border last:border-b">
          <Link href={href} className="group flex items-center justify-between gap-6 py-5 md:py-6">
            <span>
              <span className="flex flex-wrap items-baseline gap-x-3">
                <span className="text-lg font-bold text-secondary transition-colors group-hover:text-primary-ink md:text-xl">{name}</span>
                {nameEn && <span className="font-serif text-base text-primary-ink">{nameEn}</span>}
              </span>
              {desc && <span className="mt-1 block text-body text-mono">{desc}</span>}
            </span>
            <svg className="h-5 w-5 shrink-0 text-primary-ink transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1 motion-reduce:transition-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}

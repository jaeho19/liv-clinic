'use client';

import { useId } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/routing';
import { relatedColumns } from '@/lib/guides/related';
import { COLUMN_LOCALE } from '@/lib/guides/types';

/**
 * 시술 페이지에서 그 시술을 다룬 원장 칼럼으로 잇는 링크.
 * 한국어 칼럼만 있으므로 한국어에서만, 이을 글이 있을 때만 낸다.
 * @param path 이 시술 페이지의 경로(로케일 접두 없음, 예: '/lifting/ulthera')
 */
export default function RelatedColumns({ path }: { path: string }) {
  const locale = useLocale();
  const headingId = useId();
  if (locale !== COLUMN_LOCALE) return null;
  const columns = relatedColumns(path);
  if (columns.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="bg-background py-12 md:py-20">
      <div className="container-custom grid gap-4 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <h2 id={headingId} className="font-heading text-h2 text-secondary">
          관련 칼럼
        </h2>
        <ul>
          {columns.map((column) => (
            <li key={column.slug} className="border-t border-secondary/15 last:border-b">
              <Link
                href={`/guides/${column.slug}`}
                className="flex min-h-[56px] items-center justify-between gap-4 py-4 text-body font-bold text-secondary transition-colors hover:text-primary-ink md:text-lg"
              >
                <span>{column.title}</span>
                <span aria-hidden="true" className="text-primary-ink">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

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
    <section aria-labelledby={headingId} className="bg-background py-10 md:py-12">
      <div className="container-custom">
        <div className="mx-auto max-w-4xl">
          <h2 id={headingId} className="mb-4 text-h4 text-secondary">
            관련 칼럼
          </h2>
          <ul className="divide-y divide-border rounded-2xl border border-border bg-white">
            {columns.map((column) => (
              <li key={column.slug}>
                <Link
                  href={`/guides/${column.slug}`}
                  className="flex min-h-[56px] items-center justify-between gap-4 px-5 py-4 text-body text-secondary transition-colors hover:text-primary"
                >
                  <span>{column.title}</span>
                  <span aria-hidden="true" className="text-primary">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { PRICING_GUIDE } from '@/lib/pricingGuide';
import { usePriceAmounts } from '@/components/prices/PriceAmountsProvider';
import { formatGuidePrice } from '@/lib/prices/format';

/**
 * 가격 안내(/pricing)의 묶음 하나(리프팅 · 필러 …)를 표로 그린다.
 * 가격 안내 페이지와, 같은 금액을 보여 줘야 하는 시술 페이지(필러)가 같이 쓴다 — 금액 원본이 한 곳이다.
 * 정렬은 RTL(ar) 대응을 위해 논리 속성(text-start/text-end)을 쓴다.
 * @param linkRows 줄 이름을 그 시술 페이지로 잇는다(가격 안내에서는 켜고, 시술 페이지 안에서는 끈다)
 */
export default function GuidePriceTable({ categoryId, linkRows = true }: { categoryId: string; linkRows?: boolean }) {
  const t = useTranslations('pricingGuide');
  const locale = useLocale();
  // 리브 CRM 이 승인해 올린 금액(코드 금액과 다른 줄만) — 있으면 번역 문자열 대신 그 금액을 언어별 꼴로 보여 준다
  const crmAmounts = usePriceAmounts();
  const category = PRICING_GUIDE.find((c) => c.id === categoryId);
  if (!category) return null;

  const priceText = (rowId: string, priceKey: string | undefined) => {
    const amount = priceKey ? crmAmounts[priceKey] : undefined;
    return amount !== undefined ? formatGuidePrice(locale, amount) : t(`rows.${category.id}.${rowId}.price`);
  };

  return (
    <div className="overflow-x-auto rounded-2xl shadow-sm border border-border bg-white">
      <table className="w-full border-collapse text-start">
        <thead>
          <tr className="bg-primary text-white">
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium text-start">
              {t('tableHeader.treatment')}
            </th>
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium text-start">
              {t('tableHeader.basis')}
            </th>
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium text-end">
              {t('tableHeader.price')}
            </th>
          </tr>
        </thead>
        <tbody>
          {category.rows.map((rowId) => (
            <tr key={rowId} className="border-t border-border hover:bg-background/50 transition-colors">
              <th scope="row" className="px-4 text-start text-mono text-small md:text-body font-medium">
                {linkRows ? (
                  <Link
                    href={category.rowHrefs?.[rowId] ?? category.href}
                    aria-label={`${t(`categories.${category.id}`)} · ${t(`rows.${category.id}.${rowId}.name`)}`}
                    className="inline-flex min-h-11 items-center underline decoration-primary/50 underline-offset-4 hover:text-primary transition-colors"
                  >
                    {t(`rows.${category.id}.${rowId}.name`)}
                  </Link>
                ) : (
                  <span className="inline-flex min-h-11 items-center">{t(`rows.${category.id}.${rowId}.name`)}</span>
                )}
              </th>
              <td className="px-4 py-3 text-mono-light text-small md:text-body">{t(`rows.${category.id}.${rowId}.basis`)}</td>
              <td className="px-4 py-3 text-end text-secondary text-small md:text-body font-medium whitespace-nowrap">
                {priceText(rowId, category.priceKeys[rowId])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 시술 페이지 안에 넣는 가격 구역 — 시술 페이지 가격표(PriceTable)와 같은 머리말·안내문에 가격 안내의 표를 넣는다. */
export function GuidePriceSection({ categoryId }: { categoryId: string }) {
  const t = useTranslations('pricing');
  return (
    <section className="section-gap-md bg-background">
      <div className="container-custom">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10 md:mb-12">
            <p className="font-serif text-h3 text-primary mb-2">Pricing</p>
            <h2 className="text-h2 text-secondary">{t('sectionTitle')}</h2>
          </div>
          <GuidePriceTable categoryId={categoryId} linkRows={false} />
          <p className="text-small text-mono-light mt-6 text-center">{t('note')}</p>
        </div>
      </div>
    </section>
  );
}

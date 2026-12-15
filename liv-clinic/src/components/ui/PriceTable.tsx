'use client';

import { useTranslations } from 'next-intl';
import AnimateOnScroll from './AnimateOnScroll';
import { PRICING, type PriceSuffix } from '@/lib/pricing';
import { usePriceAmounts } from '@/components/prices/PriceAmountsProvider';
import { formatTablePrice } from '@/lib/prices/format';

interface PriceTableProps {
  treatmentId: string;
}

/**
 * 가격표 본체(표만). 시술 하나 또는 여럿을 한 표로 그린다.
 * 시술 페이지의 `PriceTable`과 가격 안내(/pricing)의 전체 가격표가 같이 쓴다.
 */
export function PriceTableGrid({ treatmentIds }: { treatmentIds: readonly string[] }) {
  const t = useTranslations('pricing');
  // 리브 CRM 이 승인해 올린 금액(코드 금액과 다른 줄만). key 는 채팅 AI 가격 줄과 같다: `${시술}.${묶음}.${줄}`
  const crmAmounts = usePriceAmounts();

  const formatPrice = (key: string, price: string | null, suffix?: PriceSuffix) => {
    if (price === null) return t('consultRequired');
    const crm = crmAmounts[key];
    const suffixKey = suffix ?? 'starting';
    return `${crm !== undefined ? formatTablePrice(crm) : price}${t(`suffix.${suffixKey}`)}`;
  };

  return (
    <div className="overflow-x-auto rounded-2xl shadow-sm border border-border bg-white">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-primary text-white">
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium">
              {t('header.treatment')}
            </th>
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium">
              {t('header.option')}
            </th>
            <th scope="col" className="px-4 py-4 text-small md:text-body font-medium text-right">
              {t('header.price')}
            </th>
          </tr>
        </thead>
        <tbody>
          {treatmentIds.map((treatmentId) =>
            (PRICING[treatmentId]?.groups ?? []).map((group, groupIdx) =>
              group.rows.map((row, rowIdx) => (
                <tr
                  key={`${treatmentId}-${groupIdx}-${rowIdx}`}
                  className="border-t border-border hover:bg-background/50 transition-colors"
                >
                  {rowIdx === 0 && (
                    <td
                      rowSpan={group.rows.length}
                      className="px-4 py-3 align-middle text-mono text-small md:text-body font-medium border-r border-border bg-background/30"
                    >
                      <div>{t(`labels.${group.labelFrom ?? treatmentId}.${group.groupKey}`)}</div>
                      {group.subKey && (
                        <small className="block text-xs text-mono-light mt-1">
                          {t(`labels.${group.labelFrom ?? treatmentId}.${group.subKey}`)}
                        </small>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3 text-mono text-small md:text-body">
                    {t(`labels.${group.labelFrom ?? treatmentId}.${row.rowKey}`)}
                  </td>
                  <td className="px-4 py-3 text-right text-secondary text-small md:text-body font-medium whitespace-nowrap">
                    {formatPrice(`${treatmentId}.${group.groupKey}.${row.rowKey}`, row.price, row.suffix)}
                  </td>
                </tr>
              ))
            )
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function PriceTable({ treatmentId }: PriceTableProps) {
  const t = useTranslations('pricing');

  if (!PRICING[treatmentId]) return null;

  return (
    <section className="section-gap-md bg-background">
      <div className="container-custom">
        <div className="max-w-4xl mx-auto">
          <AnimateOnScroll>
            <div className="text-center mb-10 md:mb-12">
              <p className="font-serif text-h3 text-primary mb-2">Pricing</p>
              <h2 className="text-h2 text-secondary">{t('sectionTitle')}</h2>
            </div>
          </AnimateOnScroll>

          <AnimateOnScroll delay={0.1}>
            <PriceTableGrid treatmentIds={[treatmentId]} />

            <p className="text-small text-mono-light mt-6 text-center">{t('note')}</p>
          </AnimateOnScroll>
        </div>
      </div>
    </section>
  );
}

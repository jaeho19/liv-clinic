'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AnimateOnScroll, Breadcrumb } from '@/components/ui';
import { Link } from '@/i18n/routing';
import { PRICING_GUIDE, PRICING_GUIDE_NOTE_KEYS } from '@/lib/pricingGuide';
import { PRICE_LIST_AS_OF, PRICING_ORDER } from '@/lib/pricing';
import { PriceTableGrid } from '@/components/ui/PriceTable';
import InternationalPricingNote from './InternationalPricingNote';
import type { FxReference } from '@/lib/fxReference';
import { usePriceAmounts } from '@/components/prices/PriceAmountsProvider';
import { formatGuidePrice } from '@/lib/prices/format';

/**
 * 정식 가격표 페이지 본문.
 * 표 스타일은 기존 `PriceTable`(src/components/ui/PriceTable.tsx)을 차용해 톤을 맞춘다.
 * 정렬은 RTL(ar) 대응을 위해 논리 속성(text-start/text-end)을 사용한다.
 */
export default function PricingGuide({ fx = null }: { fx?: FxReference | null }) {
  const t = useTranslations('pricingGuide');
  const tNav = useTranslations('nav');
  const tPricing = useTranslations('pricing');
  const locale = useLocale();
  // 가격표 기준 연·월 — 한국어에서만 문장으로 낸다(다른 언어는 새 번역 키를 늘리지 않는다)
  const [asOfYear, asOfMonth] = PRICE_LIST_AS_OF.split('-').map(Number);
  // 리브 CRM 이 승인해 올린 금액(코드 금액과 다른 줄만) — 있으면 번역 문자열 대신 그 금액을 언어별 꼴로 보여 준다
  const crmAmounts = usePriceAmounts();
  const priceText = (categoryId: string, rowId: string, priceKey: string | undefined) => {
    const amount = priceKey ? crmAmounts[priceKey] : undefined;
    return amount !== undefined ? formatGuidePrice(locale, amount) : t(`rows.${categoryId}.${rowId}.price`);
  };

  return (
    <div className="bg-background">
      <Breadcrumb items={[{ navKey: 'pricing' }]} />
      {/* Hero */}
      <section className="pt-12 pb-12 md:pt-16 md:pb-16 bg-white">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto text-center">
            <AnimateOnScroll>
              <p className="font-serif text-h3 text-primary mb-3">Pricing</p>
              <h1 className="hero-title text-h1 text-secondary mb-6">{t('hero.title')}</h1>
              <p className="main-description text-body text-mono leading-relaxed">
                {t('hero.description')}
              </p>
            </AnimateOnScroll>
          </div>
        </div>
      </section>

      {/* 카테고리별 가격표 */}
      <section className="section-gap-md">
        <div className="container-custom">
          <div className="max-w-4xl mx-auto space-y-12 md:space-y-16">
            {PRICING_GUIDE.map((category) => (
              <AnimateOnScroll key={category.id}>
                <div id={category.id} className="scroll-mt-28">
                  <h2 className="text-h3 text-secondary mb-4 md:mb-5">
                    {t(`categories.${category.id}`)}
                  </h2>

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
                          <tr
                            key={rowId}
                            className="border-t border-border hover:bg-background/50 transition-colors"
                          >
                            <th scope="row" className="px-4 text-start text-mono text-small md:text-body font-medium">
                              <Link
                                href={category.rowHrefs?.[rowId] ?? category.href}
                                aria-label={`${t(`categories.${category.id}`)} · ${t(`rows.${category.id}.${rowId}.name`)}`}
                                className="inline-flex min-h-11 items-center underline decoration-primary/50 underline-offset-4 hover:text-primary transition-colors"
                              >
                                {t(`rows.${category.id}.${rowId}.name`)}
                              </Link>
                            </th>
                            <td className="px-4 py-3 text-mono-light text-small md:text-body">
                              {t(`rows.${category.id}.${rowId}.basis`)}
                            </td>
                            <td className="px-4 py-3 text-end text-secondary text-small md:text-body font-medium whitespace-nowrap">
                              {priceText(category.id, rowId, category.priceKeys[rowId])}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </AnimateOnScroll>
            ))}

            {/* 시술별 전체 가격 — 시술 페이지의 가격표(PRICING)를 한곳에 모은다 */}
            <AnimateOnScroll>
              <div id="all-prices" className="scroll-mt-28">
                <h2 className="text-h3 text-secondary mb-2">{tPricing('sectionTitle')}</h2>
                {locale === 'ko' && (
                  <p className="text-small text-mono-light mb-4 md:mb-5">
                    {`${asOfYear}년 ${asOfMonth}월 기준 · 1회 기준 · 부가세 별도`}
                  </p>
                )}
                <PriceTableGrid treatmentIds={PRICING_ORDER} />
                <p className="text-small text-mono-light mt-4">{tPricing('note')}</p>
              </div>
            </AnimateOnScroll>

            {/* 외국인 환자 안내 (P1-3) — en·ja·zh·zh-TW에서만 렌더 */}
            <InternationalPricingNote fx={fx} />

            {/* 하단 공통 안내문 */}
            <AnimateOnScroll>
              <div className="space-y-2">
                {PRICING_GUIDE_NOTE_KEYS.map((key) => (
                  <p key={key} className="text-small text-mono-light leading-relaxed">
                    {t(`notes.${key}`)}
                  </p>
                ))}
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/contact" className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 py-3 text-white hover:bg-secondary transition-colors">
                  {tNav('contact')}
                </Link>
                <Link href="/about/staff" className="inline-flex min-h-11 items-center px-4 py-2 text-secondary underline underline-offset-4 hover:text-primary">
                  {tNav('aboutStaff')}
                </Link>
                <Link href="/about/location" className="inline-flex min-h-11 items-center px-4 py-2 text-secondary underline underline-offset-4 hover:text-primary">
                  {tNav('aboutLocation')}
                </Link>
              </div>
            </AnimateOnScroll>
          </div>
        </div>
      </section>
    </div>
  );
}

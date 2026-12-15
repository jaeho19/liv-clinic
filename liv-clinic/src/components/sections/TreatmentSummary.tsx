'use client';

import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PRICING } from '@/lib/pricing';
import { usePriceAmounts } from '@/components/prices/PriceAmountsProvider';
import { formatTablePrice } from '@/lib/prices/format';

type Fact = { label: string; value: string };

type Props = {
  name: string;
  /** 그 페이지가 이미 보여 주는 소개 문장(여럿이면 배열). 태그가 섞여 있으면 걷어 낸다. */
  intro: string | string[];
  /** 그 페이지 「시술 정보」가 이미 내는 값(같은 키로 넘긴다). */
  facts: Fact[];
  /** 가장 낮은 금액(숫자 부분만, 예: '780,000'). 주지 않고 priceId 를 주면 가격표에서 찾는다. */
  priceFrom?: string;
  /** PRICING 의 시술 id. 그 시술 가격표에서 가장 낮은 줄의 금액과 이름을 쓴다. */
  priceId?: string;
  /** 가장 낮은 줄 대신 쓸 줄(`묶음.줄`, 예: 'dualToning.single'). 가장 낮은 줄이 그 시술의 대표 가격이 아닐 때. */
  priceRow?: string;
};

const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const asSentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** 앞말에 받침이 있으면 「은」, 없으면 「는」. 한글로 끝나지 않으면 「은」. */
function topicParticle(word: string): string {
  const code = word.trim().slice(-1).charCodeAt(0) - 0xac00;
  if (Number.isNaN(code) || code < 0 || code > 11171) return '은';
  return code % 28 === 0 ? '는' : '은';
}

/** 시술 가격표에서 가장 낮은 줄(또는 짚은 줄)의 금액과 위치. 리브 CRM 이 올린 금액이 있으면 그 금액을 쓴다. */
function priceRowOf(priceId: string, crmAmounts: Record<string, number>, pick?: string) {
  const data = PRICING[priceId];
  if (!data) return undefined;
  const rows = data.groups.flatMap((group) =>
    group.rows.flatMap((row) => {
      if (row.price === null) return [];
      const crm = crmAmounts[`${priceId}.${group.groupKey}.${row.rowKey}`];
      return [{ amount: crm ?? Number(row.price.replace(/,/g, '')), groupKey: group.groupKey, rowKey: row.rowKey, labels: group.labelFrom ?? priceId }];
    }),
  );
  if (pick) return rows.find((row) => `${row.groupKey}.${row.rowKey}` === pick);
  if (rows.length === 0) return undefined;
  return rows.reduce((lowest, row) => (row.amount < lowest.amount ? row : lowest));
}

/**
 * 시술 페이지 첫머리의 「한눈에 보기」 — 그 페이지가 이미 보여 주는 값을 한 문단으로 모아 서버 HTML 에 낸다.
 * 새 의료 문장을 쓰는 곳이 아니다. 한국어에서만 낸다(다른 언어는 번역 키를 늘리지 않는다).
 */
export default function TreatmentSummary({ name, intro, facts, priceFrom, priceId, priceRow }: Props) {
  const locale = useLocale();
  const headingId = useId();
  const crmAmounts = usePriceAmounts();
  const tPricing = useTranslations('pricing');
  if (locale !== 'ko') return null;

  // 가장 낮은 금액이 어느 줄의 것인지 같이 적는다(가격표의 이름 그대로) — 금액만 적으면 다른 항목의 값으로 읽힐 수 있다.
  const lowest = !priceFrom && priceId ? priceRowOf(priceId, crmAmounts, priceRow) : undefined;
  const price = priceFrom ?? (lowest ? formatTablePrice(lowest.amount) : undefined);
  const priceBasis = lowest
    ? `${tPricing(`labels.${lowest.labels}.${lowest.groupKey}`)} ${tPricing(`labels.${lowest.labels}.${lowest.rowKey}`)}, `
    : '';
  const shown = facts.filter((f) => f.label && f.value);
  const factLine = shown.map((f) => `${f.label}${topicParticle(f.label)} ${f.value}`).join(', ');
  // 한 덩어리 글자로 낸다 — 조각으로 나누면 서버 HTML 에서 글자 사이에 주석이 끼어 문장이 끊긴다.
  const text = [
    `${name}: ${[intro].flat().map((part) => asSentence(plain(part))).join(' ')}`,
    factLine ? `${factLine}입니다.` : '',
    price ? `가격은 ${price}원부터입니다(${priceBasis}1회 기준, 부가세 별도).` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section data-ai-summary aria-labelledby={headingId} className="bg-background pt-10 md:pt-12">
      <div className="container-custom">
        <div className="mx-auto max-w-4xl rounded-2xl border border-border bg-white px-6 py-5 md:px-8 md:py-6">
          <h2 id={headingId} className="mb-2 text-h4 text-secondary">
            한눈에 보기
          </h2>
          <p className="text-body leading-relaxed text-mono">{text}</p>
        </div>
      </div>
    </section>
  );
}

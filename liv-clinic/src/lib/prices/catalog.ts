// 홈페이지 가격 목록 — 리브 CRM 이 수가표 품목과 짝지을 가격 줄(GET /api/crm/price-catalog, 리브 CRM 12번 묶음).
// 채팅 AI 가격 줄(기본 · 필러 · 상담비 · 프로모션 · 첫방문 체험가)을 모두 싣는다. 유효 기간이 지난 줄도 싣는다(CRM 이 기간을 보고 거른다).
// amount 는 코드 금액(CRM 금액으로 덮어쓰기 전 값)이다. shownIn 은 그 줄이 CRM 금액으로 바뀌어 보이는 곳이다.
import { BASE_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.base.generated';
import { EXTRA_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.extra';
import { TRIAL_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.trial';
import { STAFF_ONLY_KEYS } from '@/lib/chat/ai/knowledge/scope';
import type { PriceGroup, PriceUnit } from '@/lib/chat/ai/knowledge/types';
import { FIRST_VISIT_TRIALS } from '@/lib/firstVisitTrial';
import { PRICING } from '@/lib/pricing';
import { PRICING_GUIDE } from '@/lib/pricingGuide';

/** chat = 채팅 AI(직원에게 넘기는 줄 빼고), treatment = 시술 페이지 가격표, pricing = /pricing 가격 안내, firstVisit = 첫방문 체험가 페이지 */
export type PriceShownIn = 'chat' | 'treatment' | 'pricing' | 'firstVisit';

export interface PriceCatalogRow {
  key: string;
  group: PriceGroup;
  labelKo: string;
  amount: number;
  unit: PriceUnit;
  validFrom: string | null;
  validUntil: string | null;
  staffOnly: boolean;
  shownIn: PriceShownIn[];
}

export const PRICE_CATALOG_VERSION = 1;

/** 시술 페이지 가격표의 줄 key — `${시술}.${묶음}.${줄}`, 금액이 있는 줄만('상담 후 결정' 줄은 뺀다) */
export function treatmentPriceKeys(): Set<string> {
  const keys = new Set<string>();
  for (const [id, treatment] of Object.entries(PRICING)) {
    for (const group of treatment.groups) {
      for (const row of group.rows) if (row.price !== null) keys.add(`${id}.${group.groupKey}.${row.rowKey}`);
    }
  }
  return keys;
}

export function guidePriceKeys(): Set<string> {
  return new Set(PRICING_GUIDE.flatMap((c) => Object.values(c.priceKeys)));
}

export function firstVisitPriceKeys(): Set<string> {
  return new Set(FIRST_VISIT_TRIALS.map((t) => `trial.${t.id}`));
}

export function priceCatalogRows(): PriceCatalogRow[] {
  const treatment = treatmentPriceKeys();
  const guide = guidePriceKeys();
  const firstVisit = firstVisitPriceKeys();
  return [...BASE_PRICE_ROWS, ...EXTRA_PRICE_ROWS, ...TRIAL_PRICE_ROWS].map((r) => {
    const staffOnly = STAFF_ONLY_KEYS.has(r.key);
    const shownIn: PriceShownIn[] = [];
    if (!staffOnly) shownIn.push('chat');
    if (treatment.has(r.key)) shownIn.push('treatment');
    if (guide.has(r.key)) shownIn.push('pricing');
    if (firstVisit.has(r.key)) shownIn.push('firstVisit');
    return {
      key: r.key,
      group: r.group,
      labelKo: r.labelKo,
      amount: r.amount,
      unit: r.unit,
      validFrom: r.validFrom ?? null,
      validUntil: r.validUntil ?? null,
      staffOnly,
      shownIn,
    };
  });
}

/** key → 코드 금액. CRM 금액을 거를 때 쓴다(모르는 key 는 버린다) */
export function codePriceAmounts(): Map<string, number> {
  return new Map([...BASE_PRICE_ROWS, ...EXTRA_PRICE_ROWS, ...TRIAL_PRICE_ROWS].map((r) => [r.key, r.amount]));
}

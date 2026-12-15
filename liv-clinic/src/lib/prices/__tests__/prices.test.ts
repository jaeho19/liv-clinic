/**
 * 리브 CRM 12번 묶음 — 가격표 한 곳 관리(금액 원본 = CRM 수가표).
 * 가격 목록(CRM 이 짝지을 줄), CRM 금액 거르기, 화면 서식, 채팅 AI 금액 덮어쓰기와 캐시.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BASE_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.base.generated';
import { EXTRA_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.extra';
import { TRIAL_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.trial';
import { STAFF_ONLY_KEYS } from '@/lib/chat/ai/knowledge/scope';
import { getKnowledge, getPriceRows } from '@/lib/chat/ai/knowledge';
import { PRICING } from '@/lib/pricing';
import { PRICING_GUIDE } from '@/lib/pricingGuide';
import { FIRST_VISIT_TRIALS } from '@/lib/firstVisitTrial';
import { codePriceAmounts, priceCatalogRows, PRICE_CATALOG_VERSION } from '../catalog';
import { isValidPriceAmount, priceAmountsSignature, sanitizePriceRows } from '../amounts';
import { formatGuidePrice, formatTablePrice } from '../format';
import { loadChatPriceAmounts, resetChatPriceCache } from '../crmPrices.server';
import { GET } from '@/app/api/crm/price-catalog/route';

const LOCALES = ['ko', 'en', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'ru', 'fr', 'mn', 'ar'] as const;
const ALL_SOURCES = [...BASE_PRICE_ROWS, ...EXTRA_PRICE_ROWS, ...TRIAL_PRICE_ROWS];
const NOV_10 = new Date('2026-11-10T03:00:00Z');

describe('가격 목록 (GET /api/crm/price-catalog)', () => {
  it('채팅 AI 가격 줄을 모두 싣고 key 가 겹치지 않는다(기간이 지난 줄 포함)', () => {
    const rows = priceCatalogRows();
    expect(rows.length).toBe(ALL_SOURCES.length);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
    expect(rows.some((r) => r.key.startsWith('promo.2026-10.'))).toBe(true); // 10월 줄은 기간이 지났어도 있다
  });

  it('줄의 모양이 약속과 같다', () => {
    for (const r of priceCatalogRows()) {
      expect(Object.keys(r).sort()).toEqual(['amount', 'group', 'key', 'labelKo', 'shownIn', 'staffOnly', 'unit', 'validFrom', 'validUntil']);
      expect(['base', 'promo', 'fee', 'trial']).toContain(r.group);
      expect(['starting', 'fixed']).toContain(r.unit);
      expect(isValidPriceAmount(r.amount)).toBe(true);
      for (const d of [r.validFrom, r.validUntil]) expect(d === null || /^\d{4}-\d{2}-\d{2}$/.test(d)).toBe(true);
      expect(r.key).toMatch(/^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/); // 052 의 CHECK
    }
  });

  it('shownIn: 직원에게 넘기는 줄은 채팅에 없고, 시술 페이지 · 가격 안내 · 첫방문 체험가는 실제로 보이는 줄만', () => {
    const byKey = new Map(priceCatalogRows().map((r) => [r.key, r]));
    expect(byKey.get('ulthera.name.shot100')?.shownIn).toEqual(['chat', 'treatment', 'pricing']);
    expect(byKey.get('thread.name.aptosNamica')).toMatchObject({ staffOnly: true, shownIn: ['treatment', 'pricing'] });
    expect(byKey.get('guide.filler.imported')?.shownIn).toEqual(['chat', 'pricing']);
    expect(byKey.get('fee.consult')?.shownIn).toEqual(['chat']);
    expect(byKey.get('trial.ulthera300')?.shownIn).toEqual(['chat', 'firstVisit']);
    expect(byKey.get('shurink.shurinkLaser.shot600')?.shownIn).toEqual(['chat', 'treatment']);
    for (const r of byKey.values()) {
      expect(r.staffOnly).toBe(STAFF_ONLY_KEYS.has(r.key));
      if (r.group === 'promo') expect(r.shownIn).toEqual(['chat']);
    }
    // 시술 페이지 가격표의 줄(pricing.ts 에서 만든 기본 줄)은 모두 시술 페이지에 보인다
    for (const r of BASE_PRICE_ROWS) expect(byKey.get(r.key)?.shownIn).toContain('treatment');
    // 첫방문 체험가는 모두 목록에 있다
    for (const t of FIRST_VISIT_TRIALS) expect(byKey.get(`trial.${t.id}`)?.amount).toBe(t.trialPrice);
  });

  it('주소가 약속한 JSON 을 낸다', async () => {
    const res = GET();
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    const body = await res.json();
    expect(body.version).toBe(PRICE_CATALOG_VERSION);
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
    expect(body.rows).toEqual(JSON.parse(JSON.stringify(priceCatalogRows())));
    expect(body.rows.find((r: { key: string }) => r.key === 'ulthera.name.shot100')).toEqual({
      key: 'ulthera.name.shot100', group: 'base', labelKo: '울쎄라피 프라임 · 100샷', amount: 490000,
      unit: 'starting', validFrom: null, validUntil: null, staffOnly: false, shownIn: ['chat', 'treatment', 'pricing'],
    });
  });
});

describe('CRM 금액 거르기', () => {
  const code = codePriceAmounts();

  it('목록에 없는 key, 정수가 아니거나 범위 밖인 금액은 버린다', () => {
    const got = sanitizePriceRows([
      { price_key: 'ulthera.name.shot100', amount: 800000 },
      { price_key: 'guide.filler.imported', amount: '550000' }, // PostgREST 가 bigint 를 글자로 줄 때
      { price_key: 'no.such.key', amount: 1000 },
      { price_key: 'thermage.name.shot600', amount: 0 },
      { price_key: 'thermage.name.eyeTip225', amount: -5 },
      { price_key: 'thread.name.mint', amount: 1.5 },
      { price_key: 'thread.name.silhouette', amount: '12a' },
      { price_key: 'thread.name.aptosLight25', amount: 10_000_000_000 },
      { price_key: 'fee.consult', amount: Number.NaN },
      null,
      'x',
    ], code);
    expect(got).toEqual({ 'ulthera.name.shot100': 800000, 'guide.filler.imported': 550000 });
    expect(sanitizePriceRows({ not: 'a list' }, code)).toEqual({});
  });

  it('onlyChanged 이면 코드 금액과 같은 줄을 뺀다', () => {
    const rows = [{ price_key: 'ulthera.name.shot100', amount: 490000 }, { price_key: 'ulthera.name.shot400', amount: 1600000 }];
    expect(sanitizePriceRows(rows, code, { onlyChanged: true })).toEqual({ 'ulthera.name.shot400': 1600000 });
    expect(sanitizePriceRows(rows, code)).toEqual({ 'ulthera.name.shot100': 490000, 'ulthera.name.shot400': 1600000 });
  });

  it('서명은 순서와 상관없고 금액이 바뀌면 달라진다', () => {
    expect(priceAmountsSignature(undefined)).toBe('0');
    expect(priceAmountsSignature({})).toBe('0');
    const a = priceAmountsSignature({ 'a.b': 1000, 'c.d': 2000 });
    expect(priceAmountsSignature({ 'c.d': 2000, 'a.b': 1000 })).toBe(a);
    expect(priceAmountsSignature({ 'a.b': 1000, 'c.d': 2001 })).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('화면 서식', () => {
  const code = codePriceAmounts();

  it('/pricing: 모든 언어 · 모든 행에서 코드 금액으로 지금 번역 문자열이 그대로 나온다', async () => {
    let checked = 0;
    for (const locale of LOCALES) {
      const { default: messages } = await import(`@/messages/${locale}.json`);
      for (const category of PRICING_GUIDE) {
        for (const rowId of category.rows) {
          const key = category.priceKeys[rowId];
          expect(key, `${category.id}.${rowId} 의 가격 줄 key`).toBeDefined();
          const amount = code.get(key);
          expect(amount, `${key} 가 가격 줄에 있음`).toBeDefined();
          expect(formatGuidePrice(locale, amount!), `${locale} ${category.id}.${rowId}`).toBe(messages.pricingGuide.rows[category.id][rowId].price);
          checked++;
        }
      }
    }
    expect(checked).toBe(LOCALES.length * 13); // 실리프팅 5 · 필러 3 · 써마지 2 · 울쎄라 3(2026-12-15 샷 수별 3줄)
  });

  it('/pricing: 만 원 단위가 아니면 원 단위 그대로', () => {
    expect(formatGuidePrice('ko', 1_234_500)).toBe('1,234,500원~');
    expect(formatGuidePrice('ja', 1_234_500)).toBe('1,234,500ウォン～');
    expect(formatGuidePrice('zh', 1_234_500)).toBe('1,234,500韩元~');
    expect(formatGuidePrice('zh-TW', 1_234_500)).toBe('1,234,500韓元～');
    expect(formatGuidePrice('ar', 1_234_500)).toBe('KRW 1,234,500~');
    expect(formatGuidePrice('ko', 3_500_000)).toBe('350만원~');
  });

  it('시술 페이지: pricing.ts 의 금액 문자열과 같은 꼴', () => {
    let checked = 0;
    for (const [id, treatment] of Object.entries(PRICING)) {
      for (const group of treatment.groups) {
        for (const row of group.rows) {
          if (row.price === null) continue;
          const amount = code.get(`${id}.${group.groupKey}.${row.rowKey}`);
          expect(amount, `${id}.${group.groupKey}.${row.rowKey}`).toBeDefined();
          expect(formatTablePrice(amount!)).toBe(row.price);
          checked++;
        }
      }
    }
    expect(checked).toBe(BASE_PRICE_ROWS.length);
  });
});

describe('채팅 AI 금액 덮어쓰기', () => {
  it('CRM 금액이 있는 줄만 바뀌고 꼬리표 · 이름 · 순서는 그대로', () => {
    const plain = getPriceRows(NOV_10);
    const crm = getPriceRows(NOV_10, { amounts: { 'shurink.shurinkLaser.shot600': 350000, 'promo.2026-11.01': 500000 } });
    expect(crm.map((r) => [r.id, r.key, r.labelKo])).toEqual(plain.map((r) => [r.id, r.key, r.labelKo]));
    const byKey = new Map(crm.map((r) => [r.key, r]));
    expect(byKey.get('shurink.shurinkLaser.shot600')?.amount).toBe(350000);
    expect(byKey.get('promo.2026-11.01')?.amount).toBe(500000);
    expect(byKey.get('shurink.shurinkLaser.shot300')?.amount).toBe(200000);
  });

  it('지식은 같은 금액이면 같은 객체, 금액이 바뀌면 새 글', () => {
    const a = getKnowledge('en', NOV_10, { amounts: { 'shurink.shurinkLaser.shot600': 350000 } });
    const b = getKnowledge('en', NOV_10, { amounts: { 'shurink.shurinkLaser.shot600': 350000 } });
    const plain = getKnowledge('en', NOV_10);
    expect(b).toBe(a);
    expect(plain).not.toBe(a);
    const shurink600 = (text: string) => text.split('\n').find((l) => l.includes('슈링크 레이저') && l.includes('600샷'));
    expect(shurink600(a.priceText)).toContain('KRW 350,000');
    expect(shurink600(plain.priceText)).toContain('KRW 300,000');
    expect(getKnowledge('en', NOV_10, {})).toBe(plain);
  });
});

describe('채팅 AI 금액 읽기(5분 캐시)', () => {
  beforeEach(() => resetChatPriceCache());

  it('5분 안에는 다시 읽지 않는다', async () => {
    const read = vi.fn(async () => [{ price_key: 'fee.consult', amount: 20000 }]);
    expect(await loadChatPriceAmounts(read, 1_000)).toEqual({ 'fee.consult': 20000 });
    expect(await loadChatPriceAmounts(read, 1_000 + 299_000)).toEqual({ 'fee.consult': 20000 });
    expect(read).toHaveBeenCalledTimes(1);
    read.mockResolvedValueOnce([{ price_key: 'fee.consult', amount: 30000 }]);
    expect(await loadChatPriceAmounts(read, 1_000 + 300_000)).toEqual({ 'fee.consult': 30000 });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('읽지 못하면 던지지 않고 코드 금액(처음) 또는 마지막으로 읽은 금액', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fail = vi.fn(async () => { throw new Error('relation "crm_public_prices" does not exist'); });
    expect(await loadChatPriceAmounts(fail, 1_000)).toEqual({});
    resetChatPriceCache();
    await loadChatPriceAmounts(async () => [{ price_key: 'fee.consult', amount: 20000 }], 1_000);
    expect(await loadChatPriceAmounts(fail, 1_000 + 400_000)).toEqual({ 'fee.consult': 20000 });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

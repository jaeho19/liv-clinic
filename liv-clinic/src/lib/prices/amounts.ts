// 리브 CRM 이 승인해 올린 공개 가격(crm_public_prices, 052) — 순수 함수. 서버 · 브라우저 어디서나 쓴다.
// 금액의 원본은 CRM 수가표다(2026-12-03 사용자 결정, 리브 CRM 12번 묶음). 홈페이지는 이 표에 금액이 있는 가격 줄만 코드 금액 대신 그 금액을 쓴다.
// 이름 · 번역 · '~부터' · 유효 기간은 여전히 코드에 있다. 모르는 key 와 이상한 금액은 버린다 — 그 줄은 코드 금액 그대로다.

/** key → 금액(원, 부가세 별도) */
export type PriceAmounts = Readonly<Record<string, number>>;

/** 표의 CHECK 와 같은 범위: 0 보다 크고 100억 원보다 작은 정수 */
export const PRICE_AMOUNT_MAX = 10_000_000_000;

export function isValidPriceAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value < PRICE_AMOUNT_MAX;
}

/**
 * 표에서 읽은 줄들을 key → 금액으로 거른다.
 * - codeAmounts 에 없는 key(홈페이지 가격 목록에 없는 줄)는 버린다.
 * - 금액이 정수가 아니거나 범위 밖이면 버린다(PostgREST 는 bigint 를 숫자나 글자로 줄 수 있어 둘 다 받는다).
 * - onlyChanged 이면 코드 금액과 같은 줄도 뺀다(화면에 내려보내는 양을 줄인다).
 */
export function sanitizePriceRows(
  raw: unknown,
  codeAmounts: ReadonlyMap<string, number>,
  options: { onlyChanged?: boolean } = {},
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!Array.isArray(raw)) return out;
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue;
    const key = (row as { price_key?: unknown }).price_key;
    const rawAmount = (row as { amount?: unknown }).amount;
    if (typeof key !== 'string' || !codeAmounts.has(key)) continue;
    const amount = typeof rawAmount === 'string' && /^\d{1,11}$/.test(rawAmount) ? Number(rawAmount) : rawAmount;
    if (!isValidPriceAmount(amount)) continue;
    if (options.onlyChanged && codeAmounts.get(key) === amount) continue;
    out[key] = amount;
  }
  return out;
}

/** 금액 묶음의 짧은 서명 — 정렬한 key=amount 의 FNV-1a 32비트. 금액이 같으면 같은 글자다(빈 묶음은 '0') */
export function priceAmountsSignature(amounts: PriceAmounts | undefined): string {
  const keys = amounts ? Object.keys(amounts).sort() : [];
  if (keys.length === 0) return '0';
  let h = 0x811c9dc5;
  for (const key of keys) {
    const part = `${key}=${amounts![key]};`;
    for (let i = 0; i < part.length; i++) {
      h ^= part.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  }
  return h.toString(16).padStart(8, '0');
}

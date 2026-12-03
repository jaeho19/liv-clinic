import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';
import type { Database } from '@/types/supabase';
import { sanitizePriceRows, type PriceAmounts } from './amounts';
import { codePriceAmounts } from './catalog';

// 리브 CRM 이 승인해 올린 공개 가격(crm_public_prices, 052)을 읽는다 — 리브 CRM 12번 묶음, 금액 원본 = CRM 수가표.
// 읽지 못하면(052 적용 전, 네트워크 오류) 코드 금액을 쓴다. 손님 화면 · 채팅이 이 표 때문에 멈추는 일은 없다.
//   채팅 AI: 모듈 메모리에 5분 담아 둔다(대화마다 표를 읽지 않는다).
//   화면: Next 데이터 캐시에 한 시간(태그 'crm-prices') — [locale]/layout 의 revalidate 와 같다.

export const CRM_PRICES_TAG = 'crm-prices';
const CHAT_TTL_MS = 5 * 60_000;

let codeAmountsCache: Map<string, number> | null = null;
const codeAmounts = () => (codeAmountsCache ??= codePriceAmounts());

/** 표 전체(5,000줄까지)를 읽는다. 오류면 던진다 */
export async function readCrmPriceRows(client: SupabaseClient<Database>): Promise<unknown[]> {
  const { data, error } = await client.from('crm_public_prices').select('price_key,amount').limit(5000);
  if (error) throw new Error(`crm_public_prices: ${error.code ?? ''} ${error.message ?? ''}`.trim());
  return (data ?? []) as unknown[];
}

let chatCache: { at: number; amounts: PriceAmounts } | null = null;

/**
 * 채팅 AI 의 금액 — key → CRM 금액(목록에 있는 key · 올바른 금액만). 5분마다 한 번 읽는다.
 * 읽지 못하면 로그만 남기고 마지막으로 읽은 금액(처음이면 빈 묶음 = 코드 금액)을 쓴다. 던지지 않는다.
 */
export async function loadChatPriceAmounts(read: () => Promise<unknown>, nowMs: number = Date.now()): Promise<PriceAmounts> {
  if (chatCache && nowMs - chatCache.at < CHAT_TTL_MS) return chatCache.amounts;
  let amounts: PriceAmounts;
  try {
    amounts = sanitizePriceRows(await read(), codeAmounts());
  } catch (e) {
    console.warn('[crm prices] read failed — using code amounts:', e instanceof Error ? e.message : String(e));
    amounts = chatCache?.amounts ?? {};
  }
  chatCache = { at: nowMs, amounts };
  return amounts;
}

/** 시험용 — 채팅 금액 캐시를 비운다 */
export function resetChatPriceCache(): void {
  chatCache = null;
}

const readPageRows = unstable_cache(
  async (): Promise<unknown[]> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return [];
    const client = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    return readCrmPriceRows(client); // 오류는 던진다 — 실패는 캐시에 남지 않는다
  },
  ['crm-public-prices'],
  { revalidate: 3600, tags: [CRM_PRICES_TAG] },
);

// 실패는 캐시에 남지 않아 페이지마다 다시 읽는다 — 같은 실패를 잇달아 하지 않도록 한 번 실패하면 1분 동안은 읽지 않고
// 코드 금액을 쓴다(경로마다 이 모듈이 따로 있어 052 적용 전 빌드에서는 경고가 경로 수만큼 남는다. 052 를 먼저 적용하면 없다).
const PAGE_FAIL_QUIET_MS = 60_000;
let pageReadFailedAt = Number.NEGATIVE_INFINITY;

/**
 * 화면의 금액 — 코드 금액과 다른 줄만(key → CRM 금액). 클라이언트 컨텍스트로 내려보내므로 작게 둔다.
 * 읽지 못하면 빈 묶음(= 코드 금액)이다.
 */
export async function loadPagePriceAmounts(nowMs: number = Date.now()): Promise<PriceAmounts> {
  if (nowMs - pageReadFailedAt < PAGE_FAIL_QUIET_MS) return {};
  try {
    return sanitizePriceRows(await readPageRows(), codeAmounts(), { onlyChanged: true });
  } catch (e) {
    pageReadFailedAt = nowMs;
    console.warn('[crm prices] page read failed — using code amounts for 1 min:', e instanceof Error ? e.message : String(e));
    return {};
  }
}

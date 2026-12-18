import 'server-only';
import { callChatAi, readAiCallConfig, type AiMessage, type AiVisionMessage } from '@/lib/chat/ai/openai';
import {
  mergePosterReads,
  parsePosterRead,
  posterRowsToInputs,
  type PosterPriceInput,
  type PosterRead,
  type PosterVat,
} from './posterPrices';

// 이벤트 포스터 한 장에서 가격 줄을 읽는다 (스펙 2026-12-18 chat-ai-staff-feedback §11).
// 같은 그림을 두 번 읽혀(함께 부른다) 양쪽에 모두 있는 줄만 받는다 — 검사는 posterPrices.ts.
// 읽는 그림은 우리 저장소(Supabase events 버킷)의 공개 그림뿐이다. throw 하지 않는다.
// 실측(2026-12 포스터 4장 · gpt-6-sol): 40줄 모두 금액 일치, 한 장에 3~8초.

const TIMEOUT_MS = 40_000;
const MAX_OUTPUT_TOKENS = 4000;

export const POSTER_READ_PROMPT = `You read one promotion poster image of a Korean aesthetic clinic and transcribe every priced item on it.

Return ONLY a JSON object:
{"rows":[{"section":string|null,"label":string,"variant":string|null,"amount_text":string,"amount_krw":number,"addon":boolean,"parent":string|null}],"vat":"excluded"|"included"|"unknown"}

Rules:
- One row per printed price, in reading order (top to bottom).
- label: the item text exactly as printed in Korean. Keep "+", "/", "or", parentheses, numbers and units as they are. Do not translate, correct, shorten or add anything.
- A tag printed in front of an item, such as "(한정특가)", is part of the label — keep it at the start. When one tag is printed once for several lines that continue under it (the following lines are indented with no tag of their own), repeat the tag at the start of each of those lines.
- section: the heading of the box the item is in (for example "속건조 탈출 프로젝트"). Use null when the box has no heading of its own.
- amount_text: the price exactly as printed for that row (for example "19만 9천원", "100만원"). amount_krw: the same price as an integer number of won.
- When a price is crossed out and a new price follows it ("350 → 300만원"), use only the new price.
- When one item shows two prices for different quantities ("55만원 / 100만원 (2병)", "40만원 (1시린지) / 75만원 (2시린지)"), write one row per price with the same label, and put the printed quantity note in "variant" ("2병", "1시린지"). Use null when a price has no such note.
- Small add-on lines printed in parentheses under an item ("(울쎄라 100샷 추가 35만원)", "(리쥬란 2cc 추가 19만/ hb2cc 추가 25만/ 스킨보톡스 추가 10만)"): one row per add-on with addon=true, label = the add-on text without its price ("울쎄라 100샷 추가"), and parent = the label of the item it is printed under.
- vat: "excluded" if the poster says prices exclude VAT (부가세별도 · VAT 별도), "included" if it says they include it, otherwise "unknown".
- Ignore everything that is not a priced item (clinic name, dates, slogans, decorations, before/after photos). If the image shows no prices, return {"rows":[],"vat":"unknown"}.`;

/** 읽어도 되는 그림인가 — 우리 Supabase 저장소 events 버킷의 공개 주소만(다른 주소의 그림을 대신 읽어 주지 않는다) */
export function isReadablePosterUrl(url: unknown): url is string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (typeof url !== 'string' || !base) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.origin === new URL(base).origin && u.pathname.startsWith('/storage/v1/object/public/events/');
  } catch {
    return false;
  }
}

export interface PosterSkipped {
  /** 상자 제목을 뺀 이름 */
  label: string;
  /** 왜 넣지 않았는가 — 관리자 화면에 그대로 보인다 */
  detail: string;
}

export type PosterPricesResult =
  | { ok: true; rows: PosterPriceInput[]; skipped: PosterSkipped[]; vat: PosterVat }
  | { ok: false; error: 'bad_url' | 'no_api_key' | 'read_failed' };

const won = (n: number): string => `${n.toLocaleString('en-US')}원`;

async function readOnce(imageUrl: string): Promise<PosterRead | null> {
  const messages: Array<AiMessage | AiVisionMessage> = [
    { role: 'system', content: POSTER_READ_PROMPT },
    { role: 'user', content: [{ type: 'image_url', image_url: { url: imageUrl, detail: 'high' } }] },
  ];
  const res = await callChatAi(messages, { ...readAiCallConfig(), timeoutMs: TIMEOUT_MS }, { timeoutMs: TIMEOUT_MS, maxOutputTokens: MAX_OUTPUT_TOKENS });
  if (!res.ok) {
    console.warn('[poster prices] read failed:', res.error);
    return null;
  }
  const read = parsePosterRead(res.content);
  if (!read) console.warn('[poster prices] invalid json');
  return read;
}

/** 포스터 한 장 → 저장할 가격 줄. 두 번 읽은 결과가 어긋난 줄과 금액 글자가 숫자와 다른 줄은 skipped 로 돌려준다(넣지 않는다). */
export async function readPosterPrices(imageUrl: unknown): Promise<PosterPricesResult> {
  if (!isReadablePosterUrl(imageUrl)) return { ok: false, error: 'bad_url' };
  if (!process.env.OPENAI_API_KEY) return { ok: false, error: 'no_api_key' };
  try {
    const [first, second] = await Promise.all([readOnce(imageUrl), readOnce(imageUrl)]);
    if (!first || !second) return { ok: false, error: 'read_failed' };
    const merged = mergePosterReads(first.rows, second.rows);

    const skipped: PosterSkipped[] = [];
    // 같은 이름이 금액만 달리 두 번 나오면 한 줄로 묶어 알린다
    const byLabel = new Map<string, number[]>();
    for (const d of merged.disagreed) byLabel.set(d.label, [...(byLabel.get(d.label) ?? []), d.amount]);
    for (const [label, amounts] of byLabel) {
      const distinct = [...new Set(amounts)];
      skipped.push({
        label,
        detail: distinct.length > 1 ? `두 번 읽은 금액이 다릅니다: ${distinct.map(won).join(' / ')}` : `두 번 읽은 결과가 다릅니다 (${won(distinct[0])})`,
      });
    }
    const accepted = new Set(merged.rows.map((r) => r.label));
    for (const r of [...first.rejected, ...second.rejected]) {
      if (accepted.has(r.label) || skipped.some((s) => s.label === r.label)) continue;
      skipped.push({ label: r.label, detail: `${r.reason} (${r.amountText || '금액 글자 없음'})` });
    }
    return {
      ok: true,
      rows: posterRowsToInputs(merged.rows),
      skipped,
      vat: first.vat === second.vat ? first.vat : 'unknown',
    };
  } catch (e) {
    console.warn('[poster prices] read threw:', e);
    return { ok: false, error: 'read_failed' };
  }
}

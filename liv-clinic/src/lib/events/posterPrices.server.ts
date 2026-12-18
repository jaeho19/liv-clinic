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
// 배포 뒤 다른 포스터로 본 것(2026-12-18): 이름과 구성이 따로 적힌 프로그램 포스터는 detail 로 나눠 받는다(나누지 않으면 두 번 읽은 이름이 갈려 0줄이 된다),
// 수험생 이벤트처럼 대상이 정해진 포스터는 audience 로 받아 줄마다 조건에 적는다.

const TIMEOUT_MS = 40_000;
const MAX_OUTPUT_TOKENS = 4000;

export const POSTER_READ_PROMPT = `You read one promotion poster image of a Korean aesthetic clinic and transcribe every priced item on it.

Return ONLY a JSON object:
{"rows":[{"section":string|null,"label":string,"detail":string|null,"variant":string|null,"amount_text":string,"amount_krw":number,"addon":boolean,"parent":string|null}],"vat":"excluded"|"included"|"unknown","audience":string|null}

Rules:
- One row per printed price, in reading order (top to bottom).
- label: the item text exactly as printed in Korean. Keep "+", "/", "or", parentheses, numbers and units as they are. Do not translate, correct, shorten or add anything. A small note printed in parentheses right under or after the item text (such as "(팁별도4)") belongs to the label — keep it at the end.
- detail: only when the poster prints an item's NAME and, apart from the name, the list of what that item includes (for example the name "홍조 주사피부염 프로그램" with "자가세안 + 레이저 + LED + 모델링" printed beside it): label = the name only, detail = the list exactly as printed, joined into one line. When the poster prints a single text for the item (like "울쎄라피 프라임 300샷 + 온다리프팅 20kj"), that whole text is the label and detail is null. Remarks printed under the price (such as "2~4주 간격") are not detail.
- A tag printed in front of an item, such as "(한정특가)", is part of the label — keep it at the start. When one tag is printed once for several lines that continue under it (the following lines are indented with no tag of their own), repeat the tag at the start of each of those lines.
- section: the heading of the box the item is in (for example "속건조 탈출 프로젝트"). Use null when the box has no heading of its own. An item's own name is its label, not a section.
- amount_text: the price exactly as printed for that row (for example "19만 9천원", "100만원"). amount_krw: the same price as an integer number of won.
- When a price is crossed out and a new price follows it ("350 → 300만원"), use only the new price.
- When one item shows several prices for different quantities or numbers of sessions ("55만원 / 100만원 (2병)", "40만원 (1시린지) / 75만원 (2시린지)", "5회 70만원 / 10회 120만원"), write one row per price with the same label and detail, and put the printed quantity in "variant" ("2병", "1시린지", "5회"). Use null when a price has no such note.
- Small add-on lines printed in parentheses under an item ("(울쎄라 100샷 추가 35만원)", "(리쥬란 2cc 추가 19만/ hb2cc 추가 25만/ 스킨보톡스 추가 10만)"): one row per add-on with addon=true, label = the add-on text without its price ("울쎄라 100샷 추가"), and parent = the label of the item it is printed under.
- vat: "excluded" if the poster says prices exclude VAT (부가세별도 · VAT 별도), "included" if it says they include it, otherwise "unknown".
- audience: when the poster offers its prices only to a particular group of people (for example an event for exam takers "수험생", students, first-time visitors, members), that group in Korean in the poster's own words, as short as possible ("수험생"). null when anyone can get the prices. A limited-time or limited-quantity offer ("한정특가", "선착순", an event period) is not an audience.
- Ignore everything that is not a priced item (clinic name, dates, slogans, decorations, before/after photos). If the image shows no prices, return {"rows":[],"vat":"unknown","audience":null}.`;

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
  | { ok: true; rows: PosterPriceInput[]; skipped: PosterSkipped[]; vat: PosterVat; /** 대상이 정해진 이벤트면 그 대상(「수험생」) */ audience: string | null }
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
    // 두 번 가운데 한 번이라도 대상이 정해진 이벤트로 읽혔으면 그렇게 다룬다 — 조건 없이 나가는 쪽이 더 위험하다
    const audience = first.audience ?? second.audience;
    return {
      ok: true,
      rows: posterRowsToInputs(merged.rows, { audience }),
      skipped,
      vat: first.vat === second.vat ? first.vat : 'unknown',
      audience,
    };
  } catch (e) {
    console.warn('[poster prices] read threw:', e);
    return { ok: false, error: 'read_failed' };
  }
}

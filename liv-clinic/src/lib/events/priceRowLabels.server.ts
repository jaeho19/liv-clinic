import 'server-only';
import { CHAT_VISITOR_LOCALES } from '@/lib/chat/chatApi';
import { claimIssues } from '@/lib/chat/ai/guards';
import { callChatAi, readAiCallConfig, type AiMessage } from '@/lib/chat/ai/openai';
import { acceptTranslatedLabel } from './priceRows';

// 이벤트 가격 줄의 이름 · 조건을 손님 언어 10개로 옮긴다 (스펙 2026-12-18 chat-ai-staff-feedback §5.3).
// 관리자 화면에서 가격 줄을 저장할 때 한 번 부르고, 결과를 event_price_rows.labels · notes 에 담아 둔다 —
// 대화 중에는 번역하지 않는다(금액 줄의 이름은 저장해 둔 글자 그대로 나간다).
// throw 하지 않는다. 옮기지 못했거나 검사에 걸린 언어는 비워 둔다 — 그 언어의 금액 줄은 영어 이름, 그것도 없으면 한국어 이름으로 나간다.

/** 한 번의 호출에 싣는 줄 수 — 줄마다 10개 언어라 출력이 길다 */
export const LABEL_CHUNK_SIZE = 6;
const MAX_OUTPUT_TOKENS = 6000;
const TIMEOUT_MS = 40_000;
/** 함께 부르는 묶음 수 — 40줄이면 7묶음, 한꺼번에 불러도 Netlify 함수 한도(60초) 안에 끝나야 한다 */
const CONCURRENCY = 8;

const SYSTEM_PROMPT = `You translate the names of treatment packages on a Korean aesthetic clinic's promotion list into other languages.

Input: {"items":[{"i":number,"label":"Korean name","note":"Korean condition or null"}]}
Return ONLY a JSON object: {"items":[{"i":number,"label":{"en":"…","ja":"…","zh":"…","zh-TW":"…","vi":"…","th":"…","ru":"…","fr":"…","mn":"…","ar":"…"},"note":{…same ten keys…} or null}]}

Rules:
- Keep every number exactly as in the Korean text, written in digits (300 shots, 20kJ, 2cc, 3 areas, 10 threads). Never write a number as a word and never add one.
- Keep the structure: the "+" between components, "/" between alternatives, parentheses, and "or" (translate "or" into the target language).
- Brand and device names stay in their international spelling (see the glossary). Translate ordinary words.
- Do not add prices, discounts, percentages, currency, or marketing words (best, special, premium unless it is in the Korean text).
- "zh" is Simplified Chinese, "zh-TW" is Traditional Chinese (Taiwan).
- "note" is a short condition such as "first visit only"; translate it the same way, or return null when the input note is null.

Glossary:
울쎄라피 프라임 = Ultherapy Prime · 울쎄라 = Ultherapy · 써마지 FLX / 써마지flx = Thermage FLX · 아이써마지 = Eye Thermage · 얼굴팁 = face tip · 아이팁 = eye tip
덴서티 = Density · 알파팁 = Alpha tip · 하이팁 = Hi tip · 온다리프팅 = ONDA Lifting · 바디온다 = Body ONDA · 슈링크 = Shurink
압토스 = Aptos · NAMICA · LL25 · LL50 (keep) · 줄 = threads · 기본실 = standard thread · 심부볼 = jowls · 이중턱 = double chin
리쥬란힐러 = Rejuran Healer · 리쥬란hb = Rejuran HB · 아이리쥬란 = Eye Rejuran · 쥬베룩스킨 = Juvelook Skin · 쥬베룩볼륨 = Juvelook Volume
스컬트라 = Sculptra · 레디어스 = Radiesse · 리투오 = Rituo · 힐로웨이브 = Hilowave · 물광주사 = water-glow skin booster injection
스킨보톡스 = Skin Botox · 주름보톡스 = Wrinkle Botox · 턱보톡스 = Jaw Botox · 윤곽주사 = contouring injection · 바디슬림주사 = body slimming injection
벨로테로 = Belotero · 쥬비덤 = Juvederm · 레스틸렌 = Restylane · 포텐자 = Potenza · 프락셀 = Fraxel · 피코토닝 = Pico Toning · 클라리티 = Clarity II · 제네시스 = Genesis
LDM = LDM care · LED = LED care · 수분팩 = hydrating pack · 진정팩 = calming pack · 진정관리 = calming care · 수분관리 = hydration care · 모델링 = modeling mask · 크라이오 = cryo care
시린지 = syringe · 병 = vial · 부위 = areas · 샷 = shots · 회 = sessions · 국산 = Korean-made · 독일산 = German-made · 수입 = imported · 한정특가 = Limited offer · 추가 = add-on`;

export interface LabelSource {
  labelKo: string;
  noteKo: string | null;
}

export interface TranslatedLabels {
  /** 언어 코드 → 이름. 옮기지 못한 언어는 없다 */
  labels: Record<string, string>;
  /** 언어 코드 → 조건. 조건이 없는 줄은 {} */
  notes: Record<string, string>;
}

const EMPTY: TranslatedLabels = { labels: {}, notes: {} };

/** 모델이 낸 언어별 글자 가운데 받아도 되는 것만 — 숫자가 원문과 같고, 금액 · 과장 표현 · AI라는 말이 없다 */
function accepted(ko: string, raw: unknown): Record<string, string> {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const locale of CHAT_VISITOR_LOCALES) {
    const text = typeof o[locale] === 'string' ? (o[locale] as string).replace(/\s+/g, ' ').trim() : '';
    if (acceptTranslatedLabel(ko, text) && claimIssues(text).length === 0) out[locale] = text;
  }
  return out;
}

async function translateChunk(chunk: Array<LabelSource & { i: number }>): Promise<Map<number, TranslatedLabels>> {
  const out = new Map<number, TranslatedLabels>();
  const messages: AiMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: JSON.stringify({ items: chunk.map((r) => ({ i: r.i, label: r.labelKo, note: r.noteKo })) }) },
  ];
  const res = await callChatAi(messages, { ...readAiCallConfig(), timeoutMs: TIMEOUT_MS }, { timeoutMs: TIMEOUT_MS, maxOutputTokens: MAX_OUTPUT_TOKENS });
  if (!res.ok) {
    console.warn('[event price labels] translation call failed:', res.error);
    return out;
  }
  let items: unknown;
  try {
    items = (JSON.parse(res.content) as { items?: unknown }).items;
  } catch {
    console.warn('[event price labels] invalid translation json');
    return out;
  }
  for (const item of Array.isArray(items) ? items : []) {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const source = chunk.find((r) => r.i === o.i);
    if (!source) continue;
    out.set(source.i, {
      labels: accepted(source.labelKo, o.label),
      notes: source.noteKo ? accepted(source.noteKo, o.note) : {},
    });
  }
  return out;
}

/** 줄마다 이름 · 조건의 번역. 순서는 넘긴 그대로다. 옮기지 못한 줄은 빈 번역을 돌려준다. */
export async function translatePriceRowLabels(rows: LabelSource[]): Promise<TranslatedLabels[]> {
  if (rows.length === 0) return [];
  if (!process.env.OPENAI_API_KEY) return rows.map(() => EMPTY);
  const indexed = rows.map((r, i) => ({ ...r, i }));
  const chunks: Array<typeof indexed> = [];
  for (let at = 0; at < indexed.length; at += LABEL_CHUNK_SIZE) chunks.push(indexed.slice(at, at + LABEL_CHUNK_SIZE));
  const found = new Map<number, TranslatedLabels>();
  for (let at = 0; at < chunks.length; at += CONCURRENCY) {
    const results = await Promise.all(
      chunks.slice(at, at + CONCURRENCY).map((chunk) =>
        translateChunk(chunk).catch((e: unknown) => {
          console.warn('[event price labels] translation threw:', e);
          return new Map<number, TranslatedLabels>();
        })
      )
    );
    for (const map of results) for (const [i, value] of map) found.set(i, value);
  }
  return rows.map((_, i) => found.get(i) ?? EMPTY);
}

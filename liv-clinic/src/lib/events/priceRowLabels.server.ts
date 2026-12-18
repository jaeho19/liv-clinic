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
- Brand and device names stay in the spelling of the glossary's English column in every language. Translate ordinary words.
- Use the glossary wording for every term it lists, and the same wording for the same Korean term in every item. For languages without a column, translate the English column.
- Do not add prices, discounts, percentages, currency, or marketing words (best, special, premium) that are not in the Korean text.
- "zh" is Simplified Chinese, "zh-TW" is Traditional Chinese (Taiwan).
- "note" is a short condition such as "first visit only"; translate it the same way, or return null when the input note is null.

Glossary (Korean | English | Japanese | Simplified Chinese | Traditional Chinese):
울쎄라피 프라임 | Ultherapy Prime | Ultherapy Prime | Ultherapy Prime | Ultherapy Prime
울쎄라 | Ultherapy | Ultherapy | Ultherapy | Ultherapy
써마지 FLX, 써마지flx | Thermage FLX | Thermage FLX | Thermage FLX | Thermage FLX
아이써마지 | Eye Thermage | Eye Thermage | Eye Thermage | Eye Thermage
얼굴팁 / 아이팁 | face tip / eye tip | フェイスチップ / アイチップ | 面部探头 / 眼部探头 | 臉部探頭 / 眼部探頭
덴서티 알파팁, 텐서티 알파팁 (a misprint of 덴서티) | Density Alpha tip | Density Alphaチップ | Density Alpha探头 | Density Alpha探頭
온다리프팅 | ONDA Lifting | ONDA Lifting | ONDA Lifting | ONDA Lifting
바디온다 | Body ONDA | Body ONDA | Body ONDA | Body ONDA
슈링크 | Shurink | Shurink | Shurink | Shurink
압토스 | APTOS | APTOS | APTOS | APTOS
NAMICA, LL25, LL50 | (keep) | (keep) | (keep) | (keep)
줄 (threads) | threads | 本 | 根线 | 條線
리쥬란힐러 | Rejuran Healer | Rejuran Healer | Rejuran Healer | Rejuran Healer
리쥬란hb, hb (as in "hb2cc") | Rejuran HB | Rejuran HB | Rejuran HB | Rejuran HB
쥬베룩스킨 | Juvelook Skin | Juvelook Skin | Juvelook Skin | Juvelook Skin
쥬베룩볼륨 | Juvelook Volume | Juvelook Volume | Juvelook Volume | Juvelook Volume
스컬트라 | Sculptra | Sculptra | Sculptra | Sculptra
레디어스 | Radiesse | Radiesse | Radiesse | Radiesse
리투오 | Re2O | Re2O | Re2O | Re2O
힐로웨이브 | Hilowave | Hilowave | Hilowave | Hilowave
물광주사 | glow injection | 水光注射 | 水光针 | 水光針
스킨보톡스 | skin Botox | スキンボトックス | 皮肤肉毒素 | 皮膚肉毒桿菌
주름보톡스 | wrinkle Botox | しわボトックス | 皱纹肉毒素 | 皺紋肉毒桿菌
턱보톡스 | jaw Botox | エラボトックス | 咬肌肉毒素 | 咬肌肉毒桿菌
윤곽주사 | contouring injection | 輪郭注射 | 轮廓针 | 輪廓針
바디슬림주사 | body slimming injection | ボディスリム注射 | 身体瘦身针 | 身體瘦身針
나비존 | butterfly zone | バタフライゾーン | 蝶形区 | 蝴蝶區
벨로테로 / 쥬비덤 / 레스틸렌 | Belotero / Juvederm / Restylane | (same) | (same) | (same)
포텐자 | Potenza | Potenza | Potenza | Potenza
프락셀 | Fraxel | Fraxel | Fraxel | Fraxel
피코토닝 | Pico Toning | ピコトーニング | 皮秒调色 | 皮秒調色
클라리티 | Clarity II | Clarity II | Clarity II | Clarity II
제네시스 | Genesis | Genesis | Genesis | Genesis
CO2(점) | CO2 (mole removal) | CO2（ほくろ除去） | CO2（祛痣） | CO2（除痣）
LDM, LDM관리 | LDM care | LDMケア | LDM护理 | LDM 護理
LED | LED care | LEDケア | LED护理 | LED 護理
수분팩 | hydrating pack | 保湿パック | 补水面膜 | 補水面膜
진정팩 | calming pack | 鎮静パック | 舒缓面膜 | 舒緩面膜
진정관리 | calming care | 鎮静ケア | 舒缓护理 | 舒緩護理
모델링 | modeling mask | モデリングマスク | 软膜 | 軟膜
크라이오 | cryo care | クライオケア | 冷敷护理 | 冷凍護理
시린지 | syringe | シリンジ | 支注射器 | 支針筒
병 | vial | バイアル | 瓶 | 瓶
부위 | areas | 部位 | 部位 | 部位
샷 | shots | ショット | 发 | 發
회 | sessions | 回 | 次 | 次
분 | min | 分 | 分钟 | 分鐘
국산 | Korean-made | 韓国製 | 韩国产 | 韓國製
독일산 | German-made | ドイツ製 | 德国产 | 德國製
한정특가 | Limited offer | 限定特価 | 限定特价 | 限定特價
추가 선택: … 추가 | Optional add-on: additional … | 追加オプション: … 追加 | 可选加项：额外增加… | 加購選項：加做…
(… 구성에 추가할 때) | (when added to …) | （…のセットに追加する場合） | （加购于…组合时） | （加購於…組合時）
기본실 / 심부볼 전용 실 / 이중턱 전용 실 | standard thread / thread for jowls / thread for the double chin | 標準糸 / ジョール用の糸 / 二重あご用の糸 | 标准线 / 嘴角下垂专用线 / 双下巴专用线 | 標準線 / 嘴邊肉專用線 / 雙下巴專用線`;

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

/**
 * 손님에게 보이는 이름의 한국어 원문 — 맨 앞의 `[분류]`를 뗀다.
 * `[속건조 탈출 프로젝트]` 같은 분류는 직원과 AI가 줄을 알아보는 데 쓰는 것이고, 손님에게는 구성만 보인다(코드에 손으로 적던 줄과 같은 방식).
 */
export function customerLabelKo(labelKo: string): string {
  return labelKo.replace(/^\s*\[[^\]]*\]\s*/, '').trim() || labelKo.trim();
}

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
    { role: 'user', content: JSON.stringify({ items: chunk.map((r) => ({ i: r.i, label: customerLabelKo(r.labelKo), note: r.noteKo })) }) },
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
      labels: accepted(customerLabelKo(source.labelKo), o.label),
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

// 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 chat-ai-staff-feedback §5.3). 순수 함수 — 화면과 서버가 같이 쓴다.
//   parsePriceLines      붙여 넣은 글 → 줄마다 이름과 금액
//   deriveIncludes       이름 → 함께 안내할 시술(채팅 AI 기본 가격 줄 key 의 앞부분)
//   sanitizePriceRowInputs  저장 요청의 값 거르기
//   acceptTranslatedLabel   번역한 이름을 받아도 되는가
// 금액은 언제나 부가세 별도(원)다. 여기서 만든 줄은 event_price_rows(054)에 저장되고 채팅 AI 가 프로모션 가격 줄로 읽는다.

export type BenefitStackInput = 'yes' | 'no' | 'ask';
export type PriceUnitInput = 'fixed' | 'starting';

/** 표의 CHECK 와 같은 범위 */
const AMOUNT_MAX = 10_000_000_000;
export const PRICE_ROW_MAX = 80;
const LABEL_MAX = 300;
const NOTE_MAX = 200;
const INCLUDES_MAX = 6;
const INCLUDES_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

// ── 금액 ────────────────────────────────────────────────────────────────

const MAN_RE = /^(\d+(?:\.\d+)?)\s*만\s*(?:(\d)\s*천)?\s*원?$/;
const PLAIN_RE = /^(\d{1,3}(?:,\d{3})+|\d{4,})\s*원?$/;
/** 줄 안의 금액 조각 — `100만원` · `19만 9천원` · `459,000원` · `1590000` (샷 수 · 용량 · 연도는 걸리지 않게 맨 숫자는 다섯 자리부터) */
const AMOUNT_IN_LINE_RE = /\d+(?:\.\d+)?\s*만\s*(?:\d\s*천)?\s*원?|(?:\d{1,3}(?:,\d{3})+|\d{5,})\s*원?/g;
const ARROW_RE = /→|->|=>|⇒|▶/;

const validAmount = (n: number): boolean => Number.isSafeInteger(n) && n > 0 && n < AMOUNT_MAX;

/** `100만원` · `19만 9천원` · `459,000원` → 원. 금액 꼴이 아니면 null */
export function parseKoreanAmount(text: string): number | null {
  const t = text.trim();
  const man = MAN_RE.exec(t);
  if (man) {
    const n = Math.round(Number(man[1]) * 10_000) + (man[2] ? Number(man[2]) * 1_000 : 0);
    return validAmount(n) ? n : null;
  }
  const plain = PLAIN_RE.exec(t);
  if (plain) {
    const n = Number(plain[1].replace(/,/g, ''));
    return validAmount(n) ? n : null;
  }
  return null;
}

interface AmountHit {
  index: number;
  end: number;
  amount: number;
}

function amountsIn(line: string): AmountHit[] {
  const hits: AmountHit[] = [];
  for (const m of line.matchAll(AMOUNT_IN_LINE_RE)) {
    const amount = parseKoreanAmount(m[0]);
    if (amount !== null && m.index !== undefined) hits.push({ index: m.index, end: m.index + m[0].length, amount });
  }
  // `350만 → 300만원` 처럼 화살표로 이어진 금액은 뒤의 것(바뀐 금액)만 남긴다
  return hits.filter((h, i) => !(hits[i + 1] && ARROW_RE.test(line.slice(h.end, hits[i + 1].index))));
}

const cleanLabel = (s: string): string =>
  s
    // 지운 금액과 화살표: `350 →`
    .replace(/\s*\d[\d,.]*\s*(?:만\s*)?원?\s*(?:→|->|=>|⇒|▶)\s*$/, '')
    .replace(/[\s:：\-–—·]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** 줄 전체를 감싼 괄호 한 쌍을 벗긴다 — `(울쎄라 100샷 추가 35만원)` */
function stripOuterParens(line: string): string {
  if (!line.startsWith('(') || !line.endsWith(')')) return line;
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '(') depth += 1;
    else if (line[i] === ')') depth -= 1;
    if (depth === 0 && i < line.length - 1) return line;
  }
  return line.slice(1, -1).trim();
}

export interface ParsedPriceLine {
  labelKo: string;
  amount: number;
}

/**
 * 붙여 넣은 글을 줄마다 이름과 금액으로 나눈다. 금액을 읽지 못한 줄(제목 · 메모)은 skipped 로 돌려준다.
 * - 금액이 둘이면(`40만원(1시린지) / 75만원(2시린지)`) 줄을 둘로 나누고 금액 뒤 괄호의 말을 이름에 붙인다.
 * - 빗금으로 나눈 조각마다 이름과 금액이 있으면(`리쥬란 2cc 추가 19만/ hb2cc 추가 25만`) 조각마다 한 줄.
 */
export function parsePriceLines(text: string): { rows: ParsedPriceLine[]; skipped: string[] } {
  const rows: ParsedPriceLine[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const flat = raw.replace(/[.·…‥]{2,}|-{3,}|_{3,}/g, ' ').replace(/\s+/g, ' ').trim();
    if (!flat) continue;
    const line = stripOuterParens(flat);
    const hits = amountsIn(line);
    if (hits.length === 0) {
      skipped.push(flat);
      continue;
    }
    const parts = line.split('/').map((p) => p.trim());
    const partRows = parts.map((p) => {
      const [hit] = amountsIn(p);
      const label = hit ? cleanLabel(p.slice(0, hit.index)) : '';
      return hit && label.replace(/[^가-힣A-Za-z]/g, '').length >= 2 ? { labelKo: label, amount: hit.amount } : null;
    });
    if (parts.length > 1 && partRows.every((r): r is ParsedPriceLine => r !== null)) {
      rows.push(...(partRows as ParsedPriceLine[]));
      continue;
    }
    const base = cleanLabel(line.slice(0, hits[0].index));
    if (!base) {
      skipped.push(flat);
      continue;
    }
    for (const hit of hits) {
      const variant = /^\s*\(([^)]{1,30})\)/.exec(line.slice(hit.end))?.[1]?.trim();
      rows.push({ labelKo: variant ? `${base} (${variant})` : base, amount: hit.amount });
    }
  }
  return { rows: rows.slice(0, PRICE_ROW_MAX), skipped };
}

// ── 함께 안내할 시술 ────────────────────────────────────────────────────

export interface IncludeOption {
  /** 채팅 AI 기본 가격 줄 key 의 앞부분 */
  prefix: string;
  /** 관리자 화면에 보이는 이름 */
  labelKo: string;
  /** 이름에서 찾는 낱말 — 소문자 · 띄어쓰기 없이 */
  keywords: string[];
  /** 이 낱말이 든 조각에서는 찾지 않는다 — 낱말이 겹치는 다른 시술 */
  except?: string[];
}

/** 순서가 중요하다 — 더 좁은 것(아이써마지 · 리쥬란hb)이 넓은 것(써마지 · 리쥬란)보다 앞에 온다 */
export const INCLUDE_OPTIONS: IncludeOption[] = [
  { prefix: 'ulthera.name', labelKo: '울쎄라피 프라임', keywords: ['울쎄라'] },
  { prefix: 'thermage.name.eyeTip', labelKo: '아이 써마지', keywords: ['아이써마지', '아이팁'] },
  { prefix: 'thermage.name.shot', labelKo: '써마지 FLX', keywords: ['써마지'] },
  // '텐서티'는 포스터에 실제로 찍힌 오타다(2026-12) — 덴서티로 잇는다
  { prefix: 'density.alphaTip', labelKo: '덴서티 알파팁', keywords: ['덴서티알파', '텐서티알파', '알파팁'] },
  { prefix: 'density.hiTip', labelKo: '덴서티 하이팁', keywords: ['덴서티하이', '텐서티하이', '하이팁', '덴서티', '텐서티'] },
  { prefix: 'shurink.shurinkLaser', labelKo: '슈링크', keywords: ['슈링크'] },
  { prefix: 'thread.name.aptosNamica', labelKo: '압토스 NAMICA', keywords: ['namica', '나미카'] },
  { prefix: 'thread.name.aptosLight25', labelKo: '압토스 LL25', keywords: ['ll25', 'lightlift25'] },
  { prefix: 'thread.name.aptosLight50', labelKo: '압토스 LL50', keywords: ['ll50', 'lightlift50'] },
  { prefix: 'thread.name.silhouette', labelKo: '실루엣소프트', keywords: ['실루엣'] },
  { prefix: 'thread.name.mint', labelKo: '민트 실', keywords: ['민트'] },
  // '자갈턱보톡스'(턱끝)에도 '턱보톡스'가 들어 있다 — 사각턱과 다른 시술이다
  { prefix: 'botox.botoxContour', labelKo: '윤곽 보톡스(사각턱)', keywords: ['턱보톡스', '사각턱', '윤곽보톡스'], except: ['자갈턱'] },
  { prefix: 'botox.botoxBody', labelKo: '바디 보톡스', keywords: ['바디보톡스', '승모근', '종아리보톡스'] },
  { prefix: 'skinbooster.hilowave', labelKo: '힐로웨이브', keywords: ['힐로웨이브'] },
  { prefix: 'skinbooster.juvelook', labelKo: '쥬베룩 스킨', keywords: ['쥬베룩스킨'] },
  { prefix: 'skinbooster.glow', labelKo: '물광주사', keywords: ['물광'] },
  { prefix: 'skinbooster.rejuranHbPlus', labelKo: '리쥬란 HB', keywords: ['리쥬란hb'] },
  { prefix: 'skinbooster.eyeRejuran', labelKo: '아이리쥬란', keywords: ['아이리쥬란'] },
  { prefix: 'skinbooster.rejuran.', labelKo: '리쥬란 힐러', keywords: ['리쥬란'] },
  { prefix: 'skinbooster.chanelInjection', labelKo: '샤넬주사', keywords: ['샤넬'] },
  { prefix: 'pigmentation.potenza', labelKo: '포텐자', keywords: ['포텐자'] },
  { prefix: 'pigmentation.dualToning', labelKo: '토닝(색소)', keywords: ['피코토닝', '듀얼토닝', '토닝'] },
  { prefix: 'pigmentation.co2Laser', labelKo: 'CO2 점 제거', keywords: ['co2', '점제거'] },
  { prefix: 'guide.filler.imported', labelKo: '필러(수입)', keywords: ['벨로테로', '쥬비덤', '레스틸렌'] },
  { prefix: 'hairRemoval.', labelKo: '제모', keywords: ['제모'] },
];

const INCLUDES_FROM_LABEL_MAX = 3;

/**
 * 이름에서 "함께 안내할 시술"을 고른다 — 더하기로 이은 조각마다 본다.
 * 넣지 않는 것: `or` · `또는`으로 고르는 조각, 기본 가격 줄이 없는 시술(온다 · 스컬트라 · 주름 보톡스), '추가' 줄.
 * 직원이 화면에서 고칠 수 있는 기본값일 뿐이다.
 */
export function deriveIncludes(labelKo: string): string[] {
  if (/추가/.test(labelKo)) return [];
  const body = labelKo.replace(/^\s*(?:\([^)]*\)|\[[^\]]*\])\s*/, '');
  const out: string[] = [];
  for (const piece of body.split('+')) {
    if (/(^|\s)or(\s|$)|또는/i.test(piece)) continue;
    const norm = piece.toLowerCase().replace(/\s+/g, '');
    const hit = INCLUDE_OPTIONS.find((o) => o.keywords.some((k) => norm.includes(k)) && !o.except?.some((k) => norm.includes(k)));
    if (hit && !out.includes(hit.prefix)) out.push(hit.prefix);
    if (out.length >= INCLUDES_FROM_LABEL_MAX) break;
  }
  return out;
}

/**
 * 채팅 예약 5%가 겹치는지의 기본값 — '한정특가'는 직원 확인(2026-12-18 사용자 결정), 그 밖은 적용.
 * 맨 앞의 `[상자 제목]`은 빼고 본다 — 제목이 「LIV 한정특가 리프팅」이어도 그 줄에 (한정특가)가 붙지 않았으면 적용이다.
 */
export function defaultBenefitStack(labelKo: string): BenefitStackInput {
  return /한정\s*특가/.test(labelKo.replace(/^\s*\[[^\]]*\]\s*/, '')) ? 'ask' : 'yes';
}

// ── 저장할 값 ───────────────────────────────────────────────────────────

export interface PriceRowInput {
  sortOrder: number;
  labelKo: string;
  amount: number;
  unit: PriceUnitInput;
  benefitStack: BenefitStackInput;
  includes: string[];
  noteKo: string | null;
}

const flat = (v: unknown, max: number): string =>
  typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, max).join('') : '';

/** 저장 요청의 줄들을 거른다. 이름이 비었거나 금액이 없는 줄은 errors 에 적고 뺀다(화면이 그 줄을 고치게 한다). */
export function sanitizePriceRowInputs(raw: unknown): { rows: PriceRowInput[]; errors: string[] } {
  if (!Array.isArray(raw)) return { rows: [], errors: ['가격 줄의 꼴이 올바르지 않습니다'] };
  const rows: PriceRowInput[] = [];
  const errors: string[] = [];
  raw.slice(0, PRICE_ROW_MAX).forEach((item, i) => {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const labelKo = flat(o.labelKo, LABEL_MAX);
    const amount = typeof o.amount === 'string' && /^\d{1,11}$/.test(o.amount) ? Number(o.amount) : o.amount;
    if (!labelKo) {
      errors.push(`${i + 1}번째 줄: 이름이 비어 있습니다`);
      return;
    }
    if (typeof amount !== 'number' || !validAmount(amount)) {
      errors.push(`${i + 1}번째 줄: 금액을 넣어 주세요`);
      return;
    }
    const includes = [...new Set((Array.isArray(o.includes) ? o.includes : []).filter((p): p is string => typeof p === 'string' && INCLUDES_RE.test(p)))];
    rows.push({
      sortOrder: rows.length + 1,
      labelKo,
      amount,
      unit: o.unit === 'starting' ? 'starting' : 'fixed',
      benefitStack: o.benefitStack === 'yes' || o.benefitStack === 'no' || o.benefitStack === 'ask' ? o.benefitStack : defaultBenefitStack(labelKo),
      includes: includes.slice(0, INCLUDES_MAX),
      noteKo: flat(o.noteKo, NOTE_MAX) || null,
    });
  });
  return { rows, errors };
}

// ── 번역한 이름 ─────────────────────────────────────────────────────────

const NUMBER_RE = /\d+(?:\.\d+)?/g;
const MONEY_RE = /KRW|₩|\$|€|¥|￥|％|%|\bwon\b|원\b|円|韩元|韓元|ウォン/i;
/** 광고에서 쓰지 않는 말 — 번역이 덧붙였을 때를 막는다(채팅 AI 검사 C-5 의 대표 낱말) */
const CLAIM_RE = /\b(best|number one|no\.?\s?1|guarantee[ds]?|perfect|permanent|cheapest|lowest)\b|最高|第一|保证|保證|永久|完璧|最安|최고|유일|보장/i;

/** 이름에 숫자가 든 상표 — 번역문에만 나타나므로 숫자를 견주기 전에 뺀다 (리투오 = Re2O) */
const BRANDS_WITH_DIGITS_RE = /\bRe2O\b/gi;

const numbersOf = (s: string): string =>
  (s.replace(BRANDS_WITH_DIGITS_RE, ' ').match(NUMBER_RE) ?? []).map(Number).sort((a, b) => a - b).join(',');

/**
 * 번역한 이름(또는 조건)을 손님에게 보여도 되는가 — 숫자(샷 수 · 용량 · 횟수)가 원문과 같고, 금액 · 퍼센트 · 과장 표현이 없어야 한다.
 * 받지 못한 언어는 저장하지 않는다 — 금액 줄은 영어 이름, 그것도 없으면 한국어 이름으로 나간다.
 */
export function acceptTranslatedLabel(ko: string, translated: string): boolean {
  const t = translated.trim();
  if (!t || Array.from(t).length > LABEL_MAX) return false;
  if (MONEY_RE.test(t) || CLAIM_RE.test(t)) return false;
  return numbersOf(ko) === numbersOf(t);
}

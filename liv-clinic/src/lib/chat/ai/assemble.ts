import type { VisitorLocale } from '@/lib/chat/chatApi';
import { SOCIAL_LINKS, WECHAT_ID, WHATSAPP_NUMBER } from '@/lib/constants';
import type { BookingEvent, BookingFields, ContactRef } from './booking';
import { bookingWhenKo } from './booking';
import type { ReplyPromise } from './calendar';
import { promoRowsIncluding, TAG_LINE_REST_RE, type OfferRow, type PriceRow } from './knowledge';
import { BENEFIT_TAG, offerClosing, offerLead } from './knowledge/offers';
import { VAT_DISPLAY, type VatDisplay } from './knowledge/scope';
import { estimateLine, guestNumberHint, identityAnswer, priceCaveat, relatedPromotionsLead, renderBookingBlock, renderPriceLine } from './replyTemplates';

// AI가 쓴 글을 손님에게 나갈 글로 조립한다 (스펙 2026-10-02 chat-ai-first-response §4.5, 2026-12-18 chat-ai-staff-feedback §2). 순수 함수.
//   꼬리표 {{P031}}  → 금액 줄 (이름과 금액은 가격표에서)
//   꼬리표 {{C01}}   → 제안 줄: 앞 문장 + 그 구성의 금액 줄 + 마지막 문장 (제안형 응대 §4.3 — 상한은 offerCaps.ts 가 먼저 지운다)
//   꼬리표 {{B01}}   → 채팅 예약 혜택 문장 (제안형 응대 §4.4 ①)
//   손님이 부가세 · 5%를 넣은 금액을 물었으면 → 시술 금액 줄마다 예상 결제 금액 줄 (2026-12-18 — 셈은 프로그램이 한다)
//   기본 가격 줄을 꼬리표로 썼으면 → 그 시술이 든 진행 중 프로모션 줄을 AI가 빠뜨렸어도 붙인다 (2026-10-23).
//     자리는 맺음말(확인사항 · 연락처 요청 · 예약 질문) 앞, 머리 줄과 함께 (2026-12-18). 이 대화에서 이미 보여 준 줄은 다시 붙이지 않는다.
//   시술 금액 줄이 있으면 → 마지막 금액 줄 바로 아래에 금액 안내 한 줄 (상담비 줄만 있으면 붙이지 않는다)
//   정체를 물었으면   → 맨 앞에 "자동 응대가 먼저 답하고 …"
//   가예약이 찼거나 바뀌었으면 → 맨 끝에 가예약 요약 + (채팅 예약 혜택 한 줄) + 확정 약속
//   답에 병원 메신저 연락처가 들어 있으면 → 맨 끝에 "이 번호를 보내 주세요: 4827" (2027-01 — 손님 번호는 프로그램이 넣는다)

/** 조립한 글의 길이 한도 (043 의 글 길이 한도 4000 안쪽) — 계산 줄과 관련 프로모션 줄이 늘어 3000 에서 올렸다 */
export const MAX_ASSEMBLED_CHARS = 3600;
/** 한 답의 금액 줄 — AI가 쓰는 꼬리표는 guards.ts 의 MAX_TAGS(6)까지, 프로그램이 붙이는 줄까지 합쳐 이만큼 */
export const MAX_PRICE_LINES = 8;
/** 물은 시술 하나에 함께 보이는 프로모션 줄(AI가 쓴 것 포함) */
export const MAX_RELATED_PER_TREATMENT = 2;

/** 금액 줄 · 제안 줄 · 혜택 문장의 꼬리표 */
const ANY_TAG_RE = /\{\{([PMFT]\d{2,3}|C\d{2}|B\d{2})\}\}/g;
/** 맺음말이 따로 오지 않았을 때 끝의 질문 줄을 알아보는 물음표 (라틴 · 전각 · 아랍어) */
const QUESTION_RE = /[?？؟]/;

export interface AssembleArgs {
  locale: VisitorLocale;
  /** AI가 쓴 글 — 검사를 통과하고 상한을 적용한 것, 꼬리표 포함 */
  reply: string;
  /** AI가 쓴 맺음말(확인사항 · 연락처 요청 · 예약 질문). 관련 프로모션 묶음은 이 앞에 들어간다. 없으면 reply 끝의 질문 줄 앞 */
  closing?: string;
  rowById: ReadonlyMap<string, PriceRow>;
  /** 오늘의 제안 줄 (제안형 응대가 꺼져 있으면 비어 있다) */
  offerById?: ReadonlyMap<string, OfferRow>;
  /** {{B01}} 자리에 넣을 문장 */
  benefitText?: string;
  /** 가예약 요약 아래에 붙일 채팅 예약 혜택 한 줄. 없으면 붙이지 않는다 */
  benefitLine?: string | null;
  identityQuestion: boolean;
  /** 이번 차례에 가예약이 처음 찼는가(requested) · 찬 뒤에 바뀌었는가(changed) */
  bookingEvent: BookingEvent;
  booking: BookingFields;
  /** 확정을 알릴 연락처. 없으면 가예약 요약을 붙이지 않는다 */
  contact: ContactRef | null;
  promise: ReplyPromise;
  /** 부가세 표기 규칙 — 기본은 scope.ts 의 VAT_DISPLAY */
  vat?: VatDisplay;
  /** 손님이 부가세 · 5%를 넣은 금액을 물었다 — 시술 금액 줄마다 예상 결제 금액 줄을 붙인다 */
  totalRequested?: boolean;
  /** 이 대화에서 이미 보여 준 프로모션 줄의 key — 프로그램이 다시 붙이지 않는다 */
  shownPromoKeys?: ReadonlySet<string>;
  /** 이 대화의 손님 번호(roomName.guestNumber). 답에 병원 메신저 연락처가 들어가면 이 번호를 보내 달라는 한 줄을 붙인다. 없으면 붙이지 않는다 */
  guestNumber?: string | null;
}

export interface Assembled {
  /** 손님에게 나가는 글 */
  text: string;
  /** 다음 차례의 대화 이력에 넣는 글 — 금액 숫자가 없다(AI가 숫자를 따라 쓰지 않게) */
  historyText: string;
  /** 이 답에 쓰인 가격 줄 (나온 순서, 겹치지 않게) — 직원에게 "안내한 금액"을 보여 줄 때 쓴다 */
  usedRows: PriceRow[];
  /** 이 답에 나간 제안 줄 */
  usedOffers: OfferRow[];
  /** 이 답에 나간 것의 key — 가격 줄 key · 제안 줄 key · 'benefit'(혜택 문장) · 'benefit-line'(요약 아래 줄) (기록 chat_ai_turns.shown_keys) */
  shownKeys: string[];
  /** 프로그램이 만든 직원 확인 항목 — 5% 겹침을 직원이 확인해야 하는 줄의 예상 결제 금액을 손님이 물었을 때 */
  autoChecksKo: string[];
}

type ItemKind = 'text' | 'price' | 'estimate' | 'benefit' | 'caveat';

interface Item {
  kind: ItemKind;
  text: string;
  /** 이력용 글의 그 줄. null 이면 이력에 남기지 않는다 */
  history: string | null;
  /** 금액 줄: 상담비 같은 '그 밖의 금액'인가 */
  fee?: boolean;
  /** 금액 줄: AI가 꼬리표로 직접 쓴 프로모션 줄인가 */
  taggedPromo?: boolean;
}

const ESTIMATE_HISTORY = {
  yes: '[estimated total with VAT and the 5% chat-booking discount shown]',
  ask: '[told the visitor that our team will confirm whether the 5% discount applies to this offer]',
  no: '[told the visitor that the 5% discount does not apply to this offer]',
} as const;

const GUEST_NUMBER_HISTORY = '[asked the visitor to send their chat code when they message us on a messenger — the system adds the code]';
/** 병원 WhatsApp 번호에서 나라 번호를 뺀 뒷자리 — `+82 10-6888-2773` · `010 6888 2773` 어느 쪽으로 적어도 들어 있다 */
const CLINIC_WHATSAPP_TAIL = WHATSAPP_NUMBER.replace(/^82/, '');
const CLINIC_LINE_URL = SOCIAL_LINKS.line.toLowerCase();

/**
 * 글에 병원 메신저 연락처가 들어 있는가 — WeChat 아이디 · WhatsApp 번호(띄어 쓴 꼴 포함) · LINE 친구 추가 링크 · wa.me 링크.
 * 손님이 그 메신저로 병원에 먼저 말을 걸 것이라는 신호다.
 */
export function mentionsClinicMessenger(text: string): boolean {
  const lower = text.toLowerCase();
  if (lower.includes(WECHAT_ID.toLowerCase()) || lower.includes(CLINIC_LINE_URL) || lower.includes('wa.me/')) return true;
  // 숫자 사이의 공백 · 붙임표 · 괄호만 걷어 내고 견준다(글 전체의 숫자를 이어 붙이지 않는다 — 금액과 날짜가 우연히 이어지지 않게)
  return text.replace(/(?<=\d)[\s\-().]+(?=\d)/g, '').includes(CLINIC_WHATSAPP_TAIL);
}

export function assembleReply(args: AssembleArgs): Assembled {
  const { locale, rowById } = args;
  const vat = args.vat ?? VAT_DISPLAY;
  const rowByKey = new Map([...rowById.values()].map((r) => [r.key, r]));
  const usedRows: PriceRow[] = [];
  const usedOffers: OfferRow[] = [];
  const shownKeys = new Set<string>();
  const autoChecksKo: string[] = [];
  /** AI가 꼬리표로 직접 쓴 기본 가격 줄 — 관련 프로모션 줄을 찾을 시술 */
  const taggedBaseRows: PriceRow[] = [];
  /** 바로 앞에 낸 금액 줄 — 같은 꼬리표를 잇달아 쓰면 한 번만 보여 준다 */
  let previousRow: PriceRow | null = null;

  const pushRow = (target: Item[], row: PriceRow, taggedPromo = false) => {
    if (!usedRows.includes(row)) usedRows.push(row);
    shownKeys.add(row.key);
    // "대략적인 금액" 안내는 시술 금액에 붙는 말이다 — 상담비(fee) 줄만 있으면 붙이지 않는다
    target.push({
      kind: 'price',
      text: renderPriceLine(row, locale, vat),
      history: `[price line shown: ${row.labelKo}]`,
      fee: row.group === 'fee',
      taggedPromo,
    });
    if (!args.totalRequested) return;
    const estimate = estimateLine(row, locale);
    if (!estimate) return;
    const stack = row.benefitStack ?? 'yes';
    target.push({ kind: 'estimate', text: estimate, history: ESTIMATE_HISTORY[stack] });
    if (stack === 'ask') {
      const check = `「${row.labelKo}」 채팅 예약 5% 적용 여부`;
      if (!autoChecksKo.includes(check)) autoChecksKo.push(check);
    }
  };

  const pushLines = (target: Item[], source: string) => {
    for (const line of source.split('\n')) {
      const ids = [...line.matchAll(ANY_TAG_RE)].map((m) => m[1]);
      if (ids.length === 0) {
        target.push({ kind: 'text', text: line, history: line });
        if (line.trim()) previousRow = null;
        continue;
      }
      // 꼬리표가 문장 안에 섞여 있으면(검사 C-4 가 막지만, 지나왔다면) 문장을 먼저 두고 금액 줄을 그 아래에 둔다.
      // 글머리표·번호만 남았으면 버린다.
      const rest = line.replace(ANY_TAG_RE, ' ').replace(/[ \t]{2,}/g, ' ').trim();
      if (!TAG_LINE_REST_RE.test(rest)) {
        target.push({ kind: 'text', text: rest, history: rest });
        previousRow = null;
      }
      for (const id of ids) {
        if (id === BENEFIT_TAG) {
          if (!args.benefitText || shownKeys.has('benefit')) continue;
          shownKeys.add('benefit');
          target.push({ kind: 'benefit', text: args.benefitText, history: '[direct-booking benefit sentence shown]' });
          previousRow = null;
          continue;
        }
        if (id.startsWith('C')) {
          const offer = args.offerById?.get(id);
          if (!offer || usedOffers.includes(offer)) continue;
          const rows = offer.rowKeys.map((k) => rowByKey.get(k)).filter((r): r is PriceRow => Boolean(r));
          if (rows.length === 0) continue;
          usedOffers.push(offer);
          shownKeys.add(offer.key);
          target.push({ kind: 'text', text: offerLead(offer, locale), history: `[suggestion shown: ${offer.forKo} — ${offer.slot}]` });
          for (const row of rows) pushRow(target, row);
          target.push({ kind: 'text', text: offerClosing(offer, locale), history: null });
          previousRow = null;
          continue;
        }
        const row = rowById.get(id);
        if (!row || row === previousRow) continue;
        // 떨어진 자리에 다시 쓴 꼬리표는 다시 보여 준다(소제목 아래가 비지 않게). 쓰인 가격 줄 목록에는 한 번만 넣는다
        previousRow = row;
        pushRow(target, row, row.group === 'promo');
        if (row.group === 'base' && !taggedBaseRows.includes(row)) taggedBaseRows.push(row);
      }
    }
  };

  const body: Item[] = [];
  const closing: Item[] = [];
  pushLines(body, args.reply);
  if (args.closing?.trim()) pushLines(closing, args.closing.trim());

  // 손님이 물은 시술이 든 진행 중 프로모션 줄 — 지시문에도 있지만 실제 모델이 자주 빠뜨렸다(2026-10-22 재생: 써마지 5번 중 2번).
  // 제안 줄 안의 기본 가격 줄로는 붙이지 않는다(제안 구성이 흐트러진다).
  const attached: PriceRow[] = [];
  const present = (row: PriceRow): boolean => usedRows.includes(row) || attached.includes(row);
  for (const base of taggedBaseRows) {
    const candidates = promoRowsIncluding(base, rowById.values());
    let count = candidates.filter(present).length;
    for (const promo of candidates) {
      if (count >= MAX_RELATED_PER_TREATMENT || usedRows.length + attached.length >= MAX_PRICE_LINES) break;
      if (present(promo) || args.shownPromoKeys?.has(promo.key)) continue;
      attached.push(promo);
      count += 1;
    }
  }
  if (attached.length > 0) {
    const block: Item[] = [];
    for (const row of attached) pushRow(block, row);
    // AI가 직접 쓴 프로모션 줄이 있으면 머리 줄 없이 그 아래(계산 줄까지 지나)에 잇는다
    const home = [closing, body].find((list) => list.some((item) => item.taggedPromo));
    if (home) {
      let at = home.length - 1;
      while (!home[at].taggedPromo) at -= 1;
      if (home[at + 1]?.kind === 'estimate') at += 1;
      home.splice(at + 1, 0, ...block);
    } else {
      const lead = relatedPromotionsLead(locale);
      block.unshift({ kind: 'text', text: lead, history: lead });
      // 맺음말이 따로 왔으면 그 앞(= 본문 끝). 아니면 본문 끝의 질문 · 혜택 줄 앞
      let at = body.length;
      if (closing.length === 0) {
        while (at > 0) {
          const item = body[at - 1];
          const closingLike = item.kind === 'benefit' || (item.kind === 'text' && (!item.text.trim() || QUESTION_RE.test(item.text)));
          if (!closingLike) break;
          at -= 1;
        }
      }
      body.splice(at, 0, ...block);
    }
  }

  const items = [...body, ...closing];
  let lastPrice = -1;
  items.forEach((item, i) => {
    if (item.kind === 'estimate' || (item.kind === 'price' && !item.fee)) lastPrice = i;
  });
  if (lastPrice >= 0) items.splice(lastPrice + 1, 0, { kind: 'caveat', text: priceCaveat(locale, vat), history: null });

  const parts: string[] = [];
  const historyParts: string[] = [];
  if (args.identityQuestion) {
    parts.push(identityAnswer(locale));
    historyParts.push('[told the visitor that an automated assistant answers first and that our team confirms all bookings]');
  }
  parts.push(items.map((item) => item.text).join('\n').trim());
  historyParts.push(
    items
      .filter((item) => item.history !== null)
      .map((item) => item.history)
      .join('\n')
      .trim()
  );

  if (args.bookingEvent && args.contact) {
    const block = renderBookingBlock({
      locale,
      booking: args.booking,
      contact: args.contact,
      changed: args.bookingEvent === 'changed',
      promise: args.promise,
      benefitLine: args.benefitLine ?? null,
    });
    if (block) {
      parts.push(`\n${block}`);
      historyParts.push(
        `[tentative booking summary shown (${args.bookingEvent === 'changed' ? 'updated' : 'new'}): ${bookingWhenKo(args.booking)}; told the visitor when we will send the confirmation${args.benefitLine ? ' and the direct-booking benefit' : ''}]`
      );
      if (args.benefitLine) shownKeys.add('benefit-line');
    }
  }

  let text = parts.filter((p) => p.trim().length > 0).join('\n');
  let historyText = historyParts.filter((p) => p.trim().length > 0).join('\n');
  // 병원 메신저 연락처가 나간 답(AI가 적었거나 LINE 안내가 붙었다)에는 손님 번호를 보내 달라는 한 줄을 붙인다.
  // 손님이 메신저에서 이 번호를 보내면 직원이 Slack 방과 관리자 화면에서 이 대화를 찾는다. 길이 한도를 넘기면 붙이지 않는다.
  if (args.guestNumber && mentionsClinicMessenger(text)) {
    const hint = guestNumberHint(locale, args.guestNumber);
    if (text.length + hint.length + 1 <= MAX_ASSEMBLED_CHARS) {
      text = `${text}\n${hint}`;
      historyText = historyText ? `${historyText}\n${GUEST_NUMBER_HISTORY}` : GUEST_NUMBER_HISTORY;
    }
  }

  return {
    text,
    historyText,
    usedRows,
    usedOffers,
    shownKeys: [...shownKeys],
    autoChecksKo,
  };
}

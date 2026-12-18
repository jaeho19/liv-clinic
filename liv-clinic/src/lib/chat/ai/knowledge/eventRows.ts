import { CHAT_VISITOR_LOCALES, type VisitorLocale } from '@/lib/chat/chatApi';
import { isValidPriceAmount } from '@/lib/prices/amounts';
import type { BenefitStack, PriceRowSource, PriceUnit } from './types';

// 관리자 이벤트 화면에서 넣은 가격 줄(event_price_rows, 054)을 AI 가격 줄로 바꾼다 (스펙 2026-12-18 §5). 순수 함수.
// 유효 기간과 공개 여부는 이벤트의 것을 따른다 — 직원이 이벤트를 고치거나 내리면 AI 자료도 같이 바뀐다.
// DB 는 eventRows.server.ts 가 읽는다. 이상한 줄(금액 · 이름)은 버린다 — 그 줄만 AI에게 가지 않는다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const LABEL_MAX = 300;
const NOTE_MAX = 200;
/** 페이지 주소로 AI에게 주는 slug — 한글 slug 는 주소가 깨질 수 있어 주지 않는다 */
const ASCII_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;
const INCLUDES_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

export interface EventPage {
  slug: string;
  validFrom: string;
  validUntil: string;
}

export interface EventPriceData {
  /** 공개된 이벤트의 가격 줄 — 기간이 지난 것도 들어 있다(오늘 유효한지는 getPriceRows 가 본다) */
  rows: PriceRowSource[];
  /** 가격 줄이 있는 이벤트의 페이지(영문 주소만) */
  pages: EventPage[];
  /** 내용의 짧은 서명 — 같으면 프롬프트가 글자 하나까지 같다 */
  signature: string;
}

export const EMPTY_EVENT_PRICE_DATA: EventPriceData = { rows: [], pages: [], signature: '0' };

const str = (v: unknown, max: number): string => (typeof v === 'string' ? Array.from(v.replace(/\s+/g, ' ').trim()).slice(0, max).join('') : '');

/** 한국 날짜 'YYYY-MM-DD'. 읽지 못하면 null */
function kstDateKeyOf(iso: unknown): string | null {
  if (typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10) : null;
}

function localized(raw: unknown, fallback: string, max: number): Record<VisitorLocale, string> {
  const o = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const en = str(o.en, max);
  return Object.fromEntries(CHAT_VISITOR_LOCALES.map((l) => [l, str(o[l], max) || en || fallback])) as Record<VisitorLocale, string>;
}

function fnv(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

interface EventInfo {
  id: string;
  slug: string;
  validFrom: string;
  validUntil: string;
}

/** DB 에서 읽은 이벤트와 가격 줄 → AI 가격 줄. 공개된 이벤트의 줄만, 이벤트 시작일 · 정렬 순서대로. */
export function buildEventPriceData(rawEvents: unknown, rawRows: unknown): EventPriceData {
  const events = new Map<string, EventInfo>();
  for (const e of Array.isArray(rawEvents) ? rawEvents : []) {
    if (!e || typeof e !== 'object') continue;
    const o = e as Record<string, unknown>;
    const validFrom = kstDateKeyOf(o.start_date);
    const validUntil = kstDateKeyOf(o.end_date);
    if (typeof o.id !== 'string' || typeof o.slug !== 'string' || o.is_published !== true || !validFrom || !validUntil) continue;
    events.set(o.id, { id: o.id, slug: o.slug, validFrom, validUntil });
  }

  const found: Array<{ event: EventInfo; order: number; row: PriceRowSource }> = [];
  for (const r of Array.isArray(rawRows) ? rawRows : []) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const event = typeof o.event_id === 'string' ? events.get(o.event_id) : undefined;
    const labelKo = str(o.label_ko, LABEL_MAX);
    const amount = typeof o.amount === 'string' && /^\d{1,11}$/.test(o.amount) ? Number(o.amount) : o.amount;
    if (!event || typeof o.id !== 'string' || !labelKo || !isValidPriceAmount(amount)) continue;
    const includes = (Array.isArray(o.includes) ? o.includes : []).filter((p): p is string => typeof p === 'string' && INCLUDES_RE.test(p));
    const stack: BenefitStack = o.benefit_stack === 'no' || o.benefit_stack === 'ask' ? o.benefit_stack : 'yes';
    const unit: PriceUnit = o.unit === 'starting' ? 'starting' : 'fixed';
    const noteKo = str(o.note_ko, NOTE_MAX);
    found.push({
      event,
      order: typeof o.sort_order === 'number' ? o.sort_order : 0,
      row: {
        key: `event.${event.id.slice(0, 8)}.${o.id.slice(0, 8)}`,
        group: 'promo',
        labelKo,
        amount,
        unit,
        validFrom: event.validFrom,
        validUntil: event.validUntil,
        ...(includes.length > 0 ? { includes } : {}),
        labels: localized(o.labels, labelKo, LABEL_MAX),
        benefitStack: stack,
        ...(noteKo ? { noteKo, notes: localized(o.notes, noteKo, NOTE_MAX) } : {}),
        eventSlug: event.slug,
      },
    });
  }
  if (found.length === 0) return EMPTY_EVENT_PRICE_DATA;
  found.sort((a, b) => a.event.validFrom.localeCompare(b.event.validFrom) || a.event.id.localeCompare(b.event.id) || a.order - b.order);

  const pages: EventPage[] = [];
  for (const { event } of found) {
    if (!ASCII_SLUG_RE.test(event.slug) || pages.some((p) => p.slug === event.slug)) continue;
    pages.push({ slug: event.slug, validFrom: event.validFrom, validUntil: event.validUntil });
  }
  const rows = found.map((f) => f.row);
  const signature = fnv(
    rows
      .map((r) =>
        [r.key, r.amount, r.unit, r.labelKo, r.benefitStack, r.validFrom, r.validUntil, (r.includes ?? []).join(','), r.noteKo ?? '', Object.values(r.labels).join('|')].join('~')
      )
      .join('\n')
  );
  return { rows, pages, signature };
}

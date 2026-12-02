// 리브 CRM 전달함(crm_inbox)에 넣는 내용 — 순수 함수. 약속은 리브 CRM 저장소 docs/crm-inbox.md.
// 같은 DB 행이면 언제 만들어도 같은 내용이 나와야 한다: crm_inbox_put 이 마지막 줄과 내용이 같으면 넣지 않고,
// CRM은 판이 더 새것이면 '손님이 바꿈'을 표시하기 때문이다. 그래서 요청 머리글(referer 등)이나 지금 시각을 쓰지 않는다.
// 빈 값은 키째 뺀다. CRM은 모양이 틀린 칸을 버리고 까닭을 남기므로 여기서는 길이만 맞춘다.
import { sessionContactOf, type ContactRef } from '@/lib/chat/ai/booking';
import { benefitKo } from '@/lib/chat/ai/knowledge/offers';
import { localeKoName } from '@/lib/chat/slackText';
import type { ChannelCategory } from '@/lib/inflow/taxonomy';
import { AI_REFERRAL_MEDIUM } from '@/lib/utm';

// intake = 접수 양식(리브 CRM 7번 묶음, src/lib/crm/intake.ts) — 따로 저장하지 않고 전달함에만 넣는다
export type CrmInboxKind = 'chat_booking' | 'consultation' | 'intake';

export interface CrmInboxItem {
  kind: CrmInboxKind;
  external_id: string;
  payload: CrmPayload;
}

/** docs/crm-inbox.md §1 의 payload. name · applied_at 말고는 없어도 된다 */
export interface CrmPayload {
  name: string;
  applied_at: string;
  wish_date?: string;
  wish_time?: string;
  time_note?: string;
  treatment?: string;
  message?: string;
  party_size?: number;
  language?: string;
  messenger?: 'whatsapp' | 'wechat' | 'line' | 'kakao' | 'instagram' | 'email' | 'other';
  messenger_id?: string;
  phone?: string;
  email?: string;
  arrival_date?: string;
  departure_date?: string;
  benefit?: string;
  slack_url?: string;
  inflow_category?: ChannelCategory;
  utm?: { source?: string; medium?: string; campaign?: string; content?: string };
  ad_consent?: boolean;
  ad_consent_at?: string;
}

/** chat_bookings.contact_channel 의 값 (043) */
const CONTACT_CHANNELS = ['whatsapp', 'wechat', 'line', 'email'] as const;
const EXTERNAL_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE_RE = /^\+?[\d\s().-]{6,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LANG_RE = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

export function isCrmExternalId(id: string): boolean {
  return EXTERNAL_ID_RE.test(id);
}

/** 공백을 하나로 줄이고 앞뒤를 자른 뒤 max 글자까지. 비면 undefined */
function clip(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  return t ? Array.from(t).slice(0, max).join('') : undefined;
}

/** 여러 줄 글 — 줄바꿈은 두고 앞뒤 공백만 자른다 */
function clipText(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\r\n?/g, '\n').trim();
  return t ? Array.from(t).slice(0, max).join('') : undefined;
}

/** timestamptz → ISO(UTC). 읽지 못하면 undefined */
function iso(v: unknown): string | undefined {
  if (typeof v !== 'string' || !v) return undefined;
  const t = Date.parse(v);
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}

const dateKey = (v: unknown): string | undefined => (typeof v === 'string' && DATE_RE.test(v.trim()) ? v.trim() : undefined);

/** undefined 인 키를 뺀다 — 같은 내용이면 같은 JSON 이 되게 */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

function adConsent(row: { ad_consent?: boolean | null; ad_consent_at?: string | null }): Pick<CrmPayload, 'ad_consent' | 'ad_consent_at'> {
  if (typeof row.ad_consent !== 'boolean') return {};
  return compact({ ad_consent: row.ad_consent, ad_consent_at: row.ad_consent ? iso(row.ad_consent_at) : undefined });
}

// ── Slack 방 링크 ──────────────────────────────────────────────

const CHANNEL_ID_RE = /^[A-Z0-9]{6,20}$/;
const TS_RE = /^\d{6,12}\.\d{1,9}$/;

export interface SlackPlace {
  slack_mode: string | null;
  slack_channel_id: string | null;
  slack_thread_ts: string | null;
}

/**
 * 손님 방(또는 #해외문의의 스레드)으로 가는 링크. base 는 'https://<워크스페이스>.slack.com'.
 * 방이 없거나 base 를 모르면 undefined. CRM은 https://*.slack.com 만 받는다.
 */
export function slackLinkFor(s: SlackPlace, base: string | null, legacyChannelId: string | null): string | undefined {
  if (!base) return undefined;
  let host: URL;
  try {
    host = new URL(base);
  } catch {
    return undefined;
  }
  if (host.protocol !== 'https:' || !(host.hostname === 'slack.com' || host.hostname.endsWith('.slack.com'))) return undefined;
  const origin = host.origin;
  if (s.slack_mode === 'room' && s.slack_channel_id && CHANNEL_ID_RE.test(s.slack_channel_id)) {
    return `${origin}/archives/${s.slack_channel_id}`;
  }
  if (s.slack_mode === 'thread') {
    const channel = s.slack_channel_id ?? legacyChannelId;
    if (channel && CHANNEL_ID_RE.test(channel) && s.slack_thread_ts && TS_RE.test(s.slack_thread_ts)) {
      return `${origin}/archives/${channel}/p${s.slack_thread_ts.replace('.', '')}`;
    }
  }
  return undefined;
}

// ── 채팅 가예약 ────────────────────────────────────────────────

export interface ChatBookingRow {
  id: string;
  status: string;
  visit_date: string | null;
  visit_time: string | null;
  time_note: string | null;
  treatment: string | null;
  treatment_ko: string | null;
  party_size: number | null;
  visitor_name: string | null;
  contact_channel: string | null;
  contact_handle: string | null;
  arrival_date: string | null;
  departure_date: string | null;
  requested_at: string | null;
  benefit: string | null;
  created_at: string;
}

export interface ChatSessionRow extends SlackPlace {
  id: string;
  visitor_locale: string;
  visitor_name: string | null;
  visitor_email: string | null;
  visitor_messenger_channel: string | null;
  visitor_messenger_handle: string | null;
  ad_consent?: boolean | null;
  ad_consent_at?: string | null;
}

export const CHAT_BOOKING_COLUMNS =
  'id, status, visit_date, visit_time, time_note, treatment, treatment_ko, party_size, visitor_name, contact_channel, contact_handle, arrival_date, departure_date, requested_at, benefit, created_at';
export const CHAT_SESSION_COLUMNS =
  'id, visitor_locale, visitor_name, visitor_email, visitor_messenger_channel, visitor_messenger_handle, slack_mode, slack_channel_id, slack_thread_ts, ad_consent, ad_consent_at';

/** '혜택: 5% + …' → '5% + …' (CRM의 '안내한 혜택' 칸, 100자) */
function benefitText(benefit: string | null): string | undefined {
  if (benefit !== 'full' && benefit !== 'five') return undefined;
  return clip(benefitKo(benefit).replace(/^혜택:\s*/, ''), 100);
}

/**
 * 채팅 가예약(chat_bookings 의 requested) → 전달함 한 줄. 아직 차지 않은 가예약이면 null.
 * 이름이 없으면 '영어 손님'처럼 언어로 부른다(CRM은 이름이 꼭 있어야 넣는다).
 */
export function buildChatBookingItem(
  b: ChatBookingRow,
  s: ChatSessionRow,
  slack: { base: string | null; legacyChannelId: string | null }
): CrmInboxItem | null {
  if (b.status !== 'requested' || !isCrmExternalId(b.id)) return null;
  const appliedAt = iso(b.requested_at) ?? iso(b.created_at);
  if (!appliedAt) return null;
  const name = clip(b.visitor_name, 60) ?? clip(s.visitor_name, 60) ?? `${localeKoName(s.visitor_locale)} 손님`;

  // 가예약에 받은 연락처가 먼저, 없으면 대화의 연락처(메신저, 없으면 이메일) — Slack 가예약 알림과 같은 규칙(booking.effectiveContact)
  const bookingChannel = (b.contact_channel ?? '').toLowerCase();
  const contact: ContactRef | null =
    b.contact_handle && (CONTACT_CHANNELS as readonly string[]).includes(bookingChannel)
      ? { channel: bookingChannel as ContactRef['channel'], handle: b.contact_handle }
      : sessionContactOf(s);
  const handle = contact ? clip(contact.handle, 254) : undefined;
  const sessionEmail = s.visitor_email && EMAIL_RE.test(s.visitor_email.trim()) ? s.visitor_email.trim() : undefined;
  const contactEmail = contact?.channel === 'email' && handle && EMAIL_RE.test(handle) ? handle : undefined;

  const payload: CrmPayload = compact({
    name,
    applied_at: appliedAt,
    wish_date: dateKey(b.visit_date),
    wish_time: b.visit_time && TIME_RE.test(b.visit_time) ? b.visit_time : undefined,
    time_note: clip(b.time_note, 60),
    treatment: clip(b.treatment_ko, 200) ?? clip(b.treatment, 200),
    party_size: typeof b.party_size === 'number' && Number.isInteger(b.party_size) && b.party_size >= 1 && b.party_size <= 20 ? b.party_size : undefined,
    language: LANG_RE.test(s.visitor_locale) ? s.visitor_locale : undefined,
    messenger: contact && handle ? contact.channel : undefined,
    messenger_id: contact && handle ? handle : undefined,
    phone: contact?.channel === 'whatsapp' && handle && PHONE_RE.test(handle) ? handle : undefined,
    email: contactEmail ?? sessionEmail,
    arrival_date: dateKey(b.arrival_date),
    departure_date: dateKey(b.departure_date),
    benefit: benefitText(b.benefit),
    slack_url: slackLinkFor(s, slack.base, slack.legacyChannelId),
    ...adConsent(s),
  });
  return { kind: 'chat_booking', external_id: b.id, payload };
}

// ── 상담 신청 양식 세 가지 ─────────────────────────────────────

export interface ConsultationRow {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  treatment_type: string | null;
  preferred_date: string | null;
  preferred_time: string | null;
  message: string | null;
  source: string | null;
  created_at: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  ad_consent?: boolean | null;
  ad_consent_at?: string | null;
  page_locale?: string | null;
}

export const CONSULTATION_COLUMNS =
  'id, name, phone, email, treatment_type, preferred_date, preferred_time, message, source, created_at, utm_source, utm_medium, utm_campaign, utm_content, ad_consent, ad_consent_at, page_locale';

/** 상담 폼(/api/consultation)의 진료과목 키 → 한국어(ko.json contact.form.treatmentOptions) */
const CONSULT_TREATMENT_KO: Record<string, string> = {
  laser: '레이저 시술',
  filler: '필러 시술',
  botox: '보톡스',
  skincare: '피부 관리',
  lifting: '리프팅',
  antiaging: '안티에이징',
  other: '기타',
};

/** 빠른 상담바는 시술을 묻지 않는다 — treatment_type 에 이 글자가 들어 있다 */
const QUICK_TREATMENT = '빠른 상담';

/** 어느 양식에서 왔는가 — CRM의 문의사항 첫 줄 */
export function consultationFormLabel(source: string | null): string {
  if (source === 'consultation-form') return '홈페이지 상담 폼';
  if (source === 'website') return '홈페이지 문의 페이지';
  if (source === 'quick-bar' || (source ?? '').startsWith('/')) return '홈페이지 빠른 상담';
  return '홈페이지 문의';
}

/**
 * 광고 클릭 정보(UTM)에서 분명한 것만 유입 대분류로 읽는다. 모르면 undefined(CRM에서 직원이 고른다).
 * 홈페이지 자체('homepage')는 거쳐 온 곳이지 처음 알게 된 곳이 아니라서 넣지 않는다(리브 CRM 2026-12-01 결정).
 */
export function inflowCategoryFromUtm(utm: { source?: string | null; medium?: string | null }): ChannelCategory | undefined {
  const source = (utm.source ?? '').trim().toLowerCase();
  const medium = (utm.medium ?? '').trim().toLowerCase();
  if (medium === AI_REFERRAL_MEDIUM || /(^|\.)(chatgpt|openai|perplexity|gemini|copilot|claude)(\.|$)/.test(source)) return 'ai_search';
  if (source === 'instagram' || source === 'ig' || source === 'instagram.com') return 'instagram';
  if (source === 'youtube' || source === 'yt' || source === 'youtube.com') return 'youtube';
  return undefined;
}

/** 상담 신청 한 건 → 전달함 한 줄. 이름이 없으면 null */
export function buildConsultationItem(c: ConsultationRow): CrmInboxItem | null {
  if (!isCrmExternalId(c.id)) return null;
  const name = clip(c.name, 60);
  const appliedAt = iso(c.created_at);
  if (!name || !appliedAt) return null;

  const rawTreatment = clip(c.treatment_type, 200);
  const treatment =
    rawTreatment && rawTreatment !== QUICK_TREATMENT ? (CONSULT_TREATMENT_KO[rawTreatment] ?? rawTreatment) : undefined;

  const prefDate = clip(c.preferred_date, 50);
  const prefTime = clip(c.preferred_time, 50);
  const wishDate = dateKey(prefDate);
  const wishTime = wishDate && prefTime && TIME_RE.test(prefTime) ? prefTime : undefined;
  // 날짜 꼴이 아닌 희망 일시(문의 페이지는 글자로 받는다)는 시간 메모로 남긴다
  const loose = [prefDate && !wishDate ? prefDate : undefined, prefTime && !wishTime ? prefTime : undefined].filter(Boolean).join(' ');

  const body = clipText(c.message, 900);
  const message = clipText([`[${consultationFormLabel(c.source)}]`, body].filter(Boolean).join('\n'), 1000);

  const utm = compact({
    source: clip(c.utm_source, 200),
    medium: clip(c.utm_medium, 200),
    campaign: clip(c.utm_campaign, 200),
    content: clip(c.utm_content, 200),
  });
  const phone = clip(c.phone, 30);
  const email = c.email && EMAIL_RE.test(c.email.trim()) ? c.email.trim() : undefined;

  const payload: CrmPayload = compact({
    name,
    applied_at: appliedAt,
    wish_date: wishDate,
    wish_time: wishTime,
    time_note: clip(loose, 60),
    treatment,
    message,
    language: c.page_locale && LANG_RE.test(c.page_locale) ? c.page_locale : undefined,
    phone: phone && PHONE_RE.test(phone) ? phone : undefined,
    email,
    inflow_category: inflowCategoryFromUtm({ source: c.utm_source, medium: c.utm_medium }),
    utm: Object.keys(utm).length > 0 ? utm : undefined,
    ...adConsent(c),
  });
  return { kind: 'consultation', external_id: c.id, payload };
}

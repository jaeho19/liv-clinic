import 'server-only';
import type { ChatAdminClient } from '@/lib/chat/db';
import { getSlackChannelId, getSlackWorkspaceUrl } from '@/lib/chat/slack';
import {
  buildChatBookingItem,
  buildConsultationItem,
  CHAT_BOOKING_COLUMNS,
  CHAT_SESSION_COLUMNS,
  CONSULTATION_COLUMNS,
  type ChatBookingRow,
  type ChatSessionRow,
  type ConsultationRow,
  type CrmInboxItem,
} from './payload';

// 리브 CRM 전달함에 넣기 (약속: 리브 CRM 저장소 docs/crm-inbox.md). throw 하지 않는다 — 실패는 경고 한 줄이고,
// 운영 작업(15분마다)의 다시 훑기가 빠진 것을 채운다. 같은 내용은 crm_inbox_put 이 한 번만 넣는다.
//   syncChatBookingToCrm   : AI 응대 한 차례 뒤 — 그 대화의 가예약이 '요청됨'이면 넣는다(바뀌었으면 새 판)
//   syncConsultationToCrm  : 상담 신청 양식이 저장된 뒤
//   sweepCrmInbox          : 최근 이틀의 요청됨 가예약과 상담 신청을 다시 훑는다(넣지 못했던 것을 채운다)

/** CRM_INBOX=on 일 때만 켜진다(기본 꺼짐) — 원내 CRM 서버가 연결될 때 켠다. 광고 수신 동의를 받는 일은 이 스위치와 무관하다 */
export function isCrmInboxEnabled(): boolean {
  return (process.env.CRM_INBOX ?? '').trim().toLowerCase() === 'on';
}

/** 다시 훑는 기간 */
export const SWEEP_DAYS = 2;
const SWEEP_LIMIT = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 가예약 행과 그 대화 번호 */
type BookingWithSession = ChatBookingRow & { session_id: string };

/** 전달함에 넣는다. 돌려주는 값 = 새로 넣은 줄 수, 실패하면 null */
export async function putCrmInbox(admin: ChatAdminClient, items: CrmInboxItem[]): Promise<number | null> {
  if (items.length === 0) return 0;
  try {
    const { data, error } = await admin.rpc('crm_inbox_put', { p_items: items as unknown as never });
    if (error) {
      console.warn('[crm inbox] put failed:', error.code ?? 'unknown');
      return null;
    }
    return typeof data === 'number' ? data : 0;
  } catch (e) {
    console.warn('[crm inbox] put threw:', e);
    return null;
  }
}

async function slackLinkParts(): Promise<{ base: string | null; legacyChannelId: string | null }> {
  const base = await getSlackWorkspaceUrl().catch(() => null);
  return { base, legacyChannelId: getSlackChannelId() };
}

/** 대화 여러 개의 가예약을 전달함 줄로 바꾼다 — 대화 행을 한 번에 읽는다 */
async function chatBookingItems(admin: ChatAdminClient, bookings: BookingWithSession[]): Promise<CrmInboxItem[] | null> {
  const requested = bookings.filter((b) => b.status === 'requested');
  if (requested.length === 0) return [];
  const sessionIds = [...new Set(requested.map((b) => b.session_id))];
  const { data, error } = await admin.from('chat_sessions').select(CHAT_SESSION_COLUMNS).in('id', sessionIds);
  if (error) {
    console.warn('[crm inbox] session read failed:', error.code ?? 'unknown');
    return null;
  }
  const sessions = new Map(((data ?? []) as unknown as ChatSessionRow[]).map((s) => [s.id, s]));
  const slack = await slackLinkParts();
  const items: CrmInboxItem[] = [];
  for (const b of requested) {
    const s = sessions.get(b.session_id);
    if (!s) continue;
    const item = buildChatBookingItem(b, s, slack);
    if (item) items.push(item);
  }
  return items;
}

/** AI 응대 한 차례 뒤에 부른다. 이 대화의 가예약이 '요청됨'이 아니면 아무것도 하지 않는다 */
export async function syncChatBookingToCrm(admin: ChatAdminClient, sessionId: string): Promise<void> {
  if (!isCrmInboxEnabled()) return;
  try {
    const { data, error } = await admin
      .from('chat_bookings')
      .select(`${CHAT_BOOKING_COLUMNS}, session_id`)
      .eq('session_id', sessionId)
      .maybeSingle();
    if (error) {
      console.warn('[crm inbox] booking read failed:', error.code ?? 'unknown');
      return;
    }
    if (!data) return;
    const items = await chatBookingItems(admin, [data as unknown as BookingWithSession]);
    if (items && items.length > 0) await putCrmInbox(admin, items);
  } catch (e) {
    console.warn('[crm inbox] booking sync threw:', e);
  }
}

/** 상담 신청이 저장된 뒤 부른다(after). DB 에 저장된 값으로만 만든다 */
export async function syncConsultationToCrm(admin: ChatAdminClient, consultationId: string): Promise<void> {
  if (!isCrmInboxEnabled()) return;
  try {
    const { data, error } = await admin.from('consultation_requests').select(CONSULTATION_COLUMNS).eq('id', consultationId).maybeSingle();
    if (error) {
      console.warn('[crm inbox] consultation read failed:', error.code ?? 'unknown');
      return;
    }
    if (!data) return;
    const item = buildConsultationItem(data as unknown as ConsultationRow);
    if (item) await putCrmInbox(admin, [item]);
  } catch (e) {
    console.warn('[crm inbox] consultation sync threw:', e);
  }
}

export interface SweepResult {
  /** 살펴본 줄 수 */
  checked: number;
  /** 새로 넣은 줄 수 (null = 넣기 실패) */
  added: number | null;
}

/**
 * 최근 SWEEP_DAYS 일의 요청됨 가예약(마지막으로 바뀐 때 기준)과 상담 신청(신청 시각 기준)을 다시 넣어 본다.
 * 같은 내용은 넣지 않으므로, 바로 넣기에 실패했거나 그 뒤에 바뀐 것(대화의 연락처 · 광고 수신 동의)만 새 줄이 된다.
 */
export async function sweepCrmInbox(admin: ChatAdminClient, now: Date): Promise<SweepResult | null> {
  if (!isCrmInboxEnabled()) return null;
  try {
    const since = new Date(now.getTime() - SWEEP_DAYS * DAY_MS).toISOString();
    const [bookings, consultations] = await Promise.all([
      admin
        .from('chat_bookings')
        .select(`${CHAT_BOOKING_COLUMNS}, session_id`)
        .eq('status', 'requested')
        .gte('updated_at', since)
        .order('updated_at', { ascending: false })
        .limit(SWEEP_LIMIT),
      admin
        .from('consultation_requests')
        .select(CONSULTATION_COLUMNS)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(SWEEP_LIMIT),
    ]);
    const items: CrmInboxItem[] = [];
    if (bookings.error) console.warn('[crm inbox] sweep booking read failed:', bookings.error.code ?? 'unknown');
    else {
      const chat = await chatBookingItems(admin, (bookings.data ?? []) as unknown as BookingWithSession[]);
      if (chat) items.push(...chat);
    }
    if (consultations.error) console.warn('[crm inbox] sweep consultation read failed:', consultations.error.code ?? 'unknown');
    else {
      for (const c of (consultations.data ?? []) as unknown as ConsultationRow[]) {
        const item = buildConsultationItem(c);
        if (item) items.push(item);
      }
    }
    return { checked: items.length, added: await putCrmInbox(admin, items) };
  } catch (e) {
    console.warn('[crm inbox] sweep threw:', e);
    return null;
  }
}

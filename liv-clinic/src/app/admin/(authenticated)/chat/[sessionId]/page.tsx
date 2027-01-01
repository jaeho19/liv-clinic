import { notFound } from 'next/navigation';
import { createChatAdminClient } from '@/lib/chat/db';
import type { ChatMessage, VisitorLocale } from '@/lib/chat/chatApi';
import { adminBookingLine, adminCrmResultOf } from '@/lib/chat/adminBooking';
import { sessionContactOf } from '@/lib/chat/ai/booking';
import { loadBooking } from '@/lib/chat/ai/bookingStore';
import { guestNickname } from '@/lib/chat/roomName';
import { linkedMessengerLabel } from '@/lib/chat/messengerLink';
import { readStoredSummaries } from '@/lib/chat/ai/summaryStore';
import { findPriorSessions } from '@/lib/chat/visitorHistory';
import { describeUserAgent, kstMonthDay } from '@/lib/chat/visitorInfo';
import ChatDetailClient from './ChatDetailClient';

export const dynamic = 'force-dynamic';

export default async function AdminChatDetailPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const admin = createChatAdminClient();

  const { data: session } = await admin
    .from('chat_sessions')
    .select(
      'id, visitor_locale, visitor_name, visitor_email, visitor_messenger_channel, visitor_messenger_handle, status, last_message_at, unread_admin_count, created_at, assigned_label, resolved_at'
    )
    .eq('id', sessionId)
    .single();

  if (!session) notFound();

  const { data: messages } = await admin
    .from('chat_messages')
    .select(
      'id, session_id, sender, original_text, original_lang, translated_text, translated_lang, translation_status, created_at, sender_label, source'
    )
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .limit(200);

  // 가예약 한 줄 (스펙 2026-10-02 chat-ai-first-response §4.12). 읽지 못하면(043 미적용) 줄 없이 그린다.
  const booking = await loadBooking(admin, sessionId);
  // 리브 CRM 의 결과(049). 따로 읽는다 — 049 를 적용하기 전이면 조회만 실패하고 가예약 줄은 그대로 나온다
  const { data: crmRow } = await admin
    .from('chat_bookings')
    .select('crm_state, crm_visit_at')
    .eq('session_id', sessionId)
    .maybeSingle();
  const bookingLine = adminBookingLine(booking, sessionContactOf(session), adminCrmResultOf(crmRow));

  // 손님 식별에 쓰는 것 (스펙 2026-12-18 §4) — 따로 읽는다. 새 칸(054)이 없거나 조회가 실패하면 그 줄만 빠진다.
  const { data: trail } = await admin.from('chat_sessions').select('user_agent, visitor_key').eq('id', sessionId).maybeSingle();
  const trailRow = trail as { user_agent?: string | null; visitor_key?: string | null } | null;
  const previous = await findPriorSessions(admin, {
    sessionId,
    visitorKey: trailRow?.visitor_key ?? null,
    email: session.visitor_email,
    messengerChannel: session.visitor_messenger_channel,
    messengerHandle: session.visitor_messenger_handle,
  });
  // AI가 마지막으로 낸 「직원 확인 필요」 목록 — Slack 빨간 막대와 같은 항목
  const { data: checkRow } = await admin
    .from('chat_ai_turns')
    .select('staff_checks_ko, created_at')
    .eq('session_id', sessionId)
    .eq('needs_staff', true)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const staffChecks = ((checkRow as { staff_checks_ko?: string[] | null } | null)?.staff_checks_ko ?? []).filter((c) => typeof c === 'string');
  // 상담 요지 — AI가 답할 때마다 적은 한 줄(chat_ai_turns.staff_note_ko). 메신저로 넘어온 손님과 앞에서 무슨 이야기를 했는지 빨리 본다.
  // 읽지 못하면(043 적용 전 등) 그 칸만 빠진다.
  const { data: noteRows } = await admin
    .from('chat_ai_turns')
    .select('created_at, staff_note_ko')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .limit(40);
  const aiNotes = ((noteRows ?? []) as Array<{ created_at: string; staff_note_ko: string | null }>)
    .map((r) => ({ at: r.created_at, note: (r.staff_note_ko ?? '').trim() }))
    .filter((r) => r.note.length > 0);
  // 메신저에서 찾은 손님 이름과 AI 응대 요약(059) — 따로 읽는다. 칸이 아직 없으면 조회만 실패하고 그 줄만 빠진다.
  const { data: extraRow } = await admin
    .from('chat_sessions')
    .select('linked_messenger_channel, linked_messenger_name, ai_summaries')
    .eq('id', sessionId)
    .maybeSingle();
  const extra = extraRow as { linked_messenger_channel?: string | null; linked_messenger_name?: string | null; ai_summaries?: unknown } | null;
  const linkedLabel = linkedMessengerLabel(extra?.linked_messenger_channel, extra?.linked_messenger_name);
  const aiSummaries = readStoredSummaries(extra?.ai_summaries);
  // 메신저(위챗 · 라인 · 카카오톡)에 이 손님을 저장할 때 쓰는 이름 — Slack 방에 올라가는 것과 같은 규칙
  const nickname = guestNickname({
    sessionId,
    visitorName: session.visitor_name || booking?.fields.name || null,
    visitorLocale: session.visitor_locale,
    at: session.created_at,
    treatment: booking?.fields.treatmentKo ?? null,
  });

  return (
    <ChatDetailClient
      session={{
        id: session.id,
        visitor_locale: session.visitor_locale as VisitorLocale,
        visitor_name: session.visitor_name,
        visitor_email: session.visitor_email,
        visitor_messenger_channel: session.visitor_messenger_channel,
        visitor_messenger_handle: session.visitor_messenger_handle,
        status: session.status as 'open' | 'closed' | 'abandoned',
        created_at: session.created_at,
        assigned_label: session.assigned_label,
        resolved_at: session.resolved_at,
      }}
      initialMessages={(messages ?? []) as unknown as ChatMessage[]}
      bookingLine={bookingLine}
      accessLabel={describeUserAgent(trailRow?.user_agent ?? null)}
      priorSessions={previous.map((p) => ({ id: p.id, day: kstMonthDay(p.createdAt) }))}
      staffChecks={staffChecks}
      nickname={nickname}
      aiNotes={aiNotes}
      linkedLabel={linkedLabel}
      aiSummaries={aiSummaries}
    />
  );
}

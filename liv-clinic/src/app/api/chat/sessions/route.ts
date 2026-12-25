import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createChatAdminClient } from '@/lib/chat/db';
import { isBusinessHours } from '@/lib/chat/businessHours';
import { checkIpSessionDailyLimit } from '@/lib/chat/rateLimit';
import { extractIp, hashIp } from '@/lib/chat/ipHash';
import { broadcastToSession } from '@/lib/chat/broadcast';
import { getChatSystemMessage, VISITOR_LOCALES } from '@/lib/chat/serverI18n';
import { newSessionAiFlags, sessionAiFlags } from '@/lib/chat/ai/visitorFlags';
import { inheritedContact, newSessionInsertAttempts } from '@/lib/chat/visitorHistory';
import { createServerClient } from '@/lib/supabase-server';
import { adConsentColumns, isMissingColumnError } from '@/lib/crm/consent';

export const runtime = 'nodejs';

const CreateSessionSchema = z.object({
  visitorLocale: z.enum(VISITOR_LOCALES),
  visitorName: z.string().trim().max(60).optional().or(z.literal('')),
  visitorEmail: z.string().trim().email().optional().or(z.literal('')),
  // 광고성 정보 수신 동의(선택) — 시작 칸의 체크 상자. 바로 시작 단추와 옛 화면은 보내지 않는다(= 묻지 않았다)
  adConsent: z.boolean().optional(),
  // 이 브라우저의 식별값(무작위 UUID) — 같은 손님의 이전 상담을 잇는다(스펙 2026-12-18 §4.2). 옛 화면은 보내지 않는다
  visitorKey: z.string().uuid().optional(),
});

export async function POST(req: NextRequest) {
  let parsed;
  try {
    parsed = CreateSessionSchema.safeParse(await req.json());
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.format() }, { status: 400 });
  }
  const { visitorLocale, visitorName, visitorEmail, adConsent, visitorKey } = parsed.data;

  const ip = extractIp(req.headers);
  const ipHash = hashIp(ip);
  const ipDecision = checkIpSessionDailyLimit(ipHash);
  if (!ipDecision.allowed) {
    return NextResponse.json({ error: 'rate_limited', reason: ipDecision.reason }, { status: 429 });
  }

  const admin = createChatAdminClient();
  const userAgent = req.headers.get('user-agent')?.slice(0, 500) ?? null;

  const row = {
    visitor_locale: visitorLocale,
    visitor_name: visitorName || null,
    visitor_email: visitorEmail || null,
    ip_hash: ipHash,
    user_agent: userAgent,
  };
  const create = (values: Record<string, unknown>) =>
    admin
      .from('chat_sessions')
      .insert(values as typeof row)
      .select('id, session_token, visitor_locale, status, created_at')
      .single();
  // 같은 브라우저의 이전 대화에 남은 연락처를 옮겨 온다 — AI가 다시 묻지 않고 직원도 바로 본다(읽지 못하면 없는 것으로 본다)
  const inherited = await inheritedContact(admin, visitorKey);
  // 식별값은 054, 광고 수신 동의는 049 의 칸 — 아직 없는 DB 면 그 칸을 빼고 다시 만든다(대화는 시작된다)
  const attempts = newSessionInsertAttempts(row, adConsentColumns(adConsent, new Date()), visitorKey, inherited);
  let created = await create(attempts[0]);
  for (const next of attempts.slice(1)) {
    if (!(created.error && isMissingColumnError(created.error))) break;
    created = await create(next);
  }
  const { data: session, error } = created;

  if (error || !session) {
    console.error('[chat/sessions] insert failed:', error?.code || 'unknown');
    return NextResponse.json({ error: 'db_error' }, { status: 500 });
  }

  // 운영자 presence: MVP는 단순 운영시간 판정으로 대체 (정확한 presence는 후속)
  const businessHours = isBusinessHours();

  // AI가 먼저 답하는 대화인가 — 그러면 상담 시간 밖에도 몇 초 안에 답이 간다 (스펙 2026-10-02 chat-ai-first-response §4.10)
  const ai = newSessionAiFlags(visitorName || null);

  // §5.1, §6.2: 세션 생성 직후 system 메시지 1건 자동 INSERT
  const systemKey = businessHours || ai.instantReply ? 'welcome' : 'delayedResponseNotice';
  const systemText = getChatSystemMessage(visitorLocale, systemKey);

  const { data: systemMsg, error: msgError } = await admin
    .from('chat_messages')
    .insert({
      session_id: session.id,
      sender: 'system',
      original_text: systemText,
      original_lang: visitorLocale,
      translation_status: 'skipped',
    })
    .select('id')
    .single();

  if (msgError) {
    // system 메시지 실패는 세션 생성 자체를 막지 않음 — warn만 기록
    console.warn('[chat/sessions] system message insert failed:', msgError.code || 'unknown');
  } else if (systemMsg) {
    // 방문자 위젯이 broadcast로 system 메시지를 수신할 수 있도록 알림
    await broadcastToSession(session.id, {
      type: 'message_created',
      payload: { messageId: systemMsg.id, sender: 'system' },
    });
  }

  return NextResponse.json(
    {
      sessionId: session.id,
      sessionToken: session.session_token,
      visitorLocale: session.visitor_locale,
      status: session.status,
      createdAt: session.created_at,
      businessHours,
      operatorOnline: businessHours, // MVP: 운영시간 = 운영자 온라인 가정
      instantReply: ai.instantReply,
      assistantNotice: ai.assistantNotice,
    },
    { status: 201 }
  );
}

// Visitor: GET /api/chat/sessions?token=xxx — 세션 메타 조회
// Admin: GET /api/chat/sessions — 전체 세션 목록(미응답 우선)
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token');

  const admin = createChatAdminClient();

  if (token) {
    // Visitor 측: token으로 단건 조회
    const { data, error } = await admin
      .from('chat_sessions')
      .select('id, visitor_locale, status, last_message_at, created_at, visitor_name, visitor_email, visitor_messenger_handle')
      .eq('session_token', token)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    // 연락처 값은 돌려주지 않는다 — 손님 화면은 연락처 카드를 띄울지 판단할 유무(hasContact)만 필요하다.
    const { visitor_name, visitor_email, visitor_messenger_handle, ...session } = data;
    // instantReply: 이 대화의 다음 손님 글에 AI가 몇 초 안에 답한다(직원이 맡으면 꺼진다). assistantNotice: 고지 한 줄.
    const ai = await sessionAiFlags(admin, { id: data.id, visitor_name });
    return NextResponse.json({
      session,
      hasContact: Boolean(visitor_email || visitor_messenger_handle),
      instantReply: ai.instantReply,
      assistantNotice: ai.assistantNotice,
    });
  }

  // Admin 측: 쿠키 기반 Supabase 세션으로 인증 확인
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const status = url.searchParams.get('status') ?? 'open';
  const { data, error } = await admin
    .from('chat_sessions')
    .select('id, visitor_locale, visitor_name, visitor_email, visitor_messenger_channel, visitor_messenger_handle, status, last_message_at, unread_admin_count, created_at')
    .eq('status', status)
    .order('unread_admin_count', { ascending: false })
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .limit(100);

  if (error) {
    console.error('[chat/sessions] list failed:', error);
    return NextResponse.json({ error: 'db_error' }, { status: 500 });
  }
  return NextResponse.json({ sessions: data ?? [] });
}

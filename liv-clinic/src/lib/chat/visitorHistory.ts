import 'server-only';
import type { ChatAdminClient } from '@/lib/chat/db';
import type { PriorSession, VisitorContactFields } from '@/lib/chat/visitorInfo';
import { isVisitorKeyShape } from '@/lib/chat/visitorKey';

// 다시 온 손님 잇기 (스펙 2026-12-18 chat-ai-staff-feedback §4.2). throw 하지 않는다.
// 같은 브라우저 · 같은 언어로 30일 안에 다시 오면 같은 대화가 이어진다(지금까지와 같다).
// 새 대화가 만들어지는 경우(언어를 바꿈 · 30일 지남 · 종료된 대화)에는 여기서 이전 상담을 찾는다:
//   같은 브라우저 = chat_sessions.visitor_key(054 — 손님 브라우저에 둔 무작위 값), 같은 연락처 = 이메일 · 메신저 아이디.
// visitor_key 칸이 아직 없으면(054 적용 전) 그 조회만 건너뛴다.

const PRIOR_LIMIT = 5;
const COLUMNS = 'id, created_at, slack_channel_id';
/** 손님 브라우저가 보낸 식별값이 쓸 수 있는 꼴(UUID)인가 */
export function isVisitorKey(value: unknown): value is string {
  return isVisitorKeyShape(value);
}

/** LIKE 의 와일드카드(% · _)를 글자 그대로 견주게 한다 — 아이디 · 메일 주소에는 밑줄이 흔하다 */
const likeLiteral = (value: string): string => value.replace(/[\\%_]/g, '\\$&');

interface Row {
  id: string;
  created_at: string;
  slack_channel_id: string | null;
}

const rowsOf = (data: unknown): Row[] =>
  (Array.isArray(data) ? data : []).filter((r): r is Row => Boolean(r) && typeof (r as Row).id === 'string' && typeof (r as Row).created_at === 'string');

export interface PriorLookup extends VisitorContactFields {
  /** 지금 대화 — 결과에서 뺀다 */
  sessionId: string;
  visitorKey: string | null;
}

/**
 * 같은 손님의 이전 상담 — 최근 것부터 5건까지. 같은 브라우저로 찾은 것과 같은 연락처로 찾은 것을 합친다.
 * 조회가 실패하면 찾은 데까지만 돌려준다.
 */
export async function findPriorSessions(admin: ChatAdminClient, who: PriorLookup): Promise<PriorSession[]> {
  const found = new Map<string, PriorSession>();
  const add = (rows: Row[], by: PriorSession['by']) => {
    for (const r of rows) {
      if (r.id === who.sessionId || found.has(r.id)) continue;
      found.set(r.id, { id: r.id, createdAt: r.created_at, slackChannelId: r.slack_channel_id ?? null, by });
    }
  };
  const run = async (by: PriorSession['by'], query: () => PromiseLike<{ data: unknown; error: { code?: string } | null }>) => {
    try {
      const { data, error } = await query();
      if (error) {
        console.warn(`[visitor history] ${by} lookup failed:`, error.code ?? 'unknown');
        return;
      }
      add(rowsOf(data), by);
    } catch (e) {
      console.warn(`[visitor history] ${by} lookup threw:`, e);
    }
  };
  const base = () => admin.from('chat_sessions').select(COLUMNS).order('created_at', { ascending: false }).limit(PRIOR_LIMIT + 1);

  const jobs: Array<Promise<void>> = [];
  if (isVisitorKey(who.visitorKey)) jobs.push(run('browser', () => base().eq('visitor_key', who.visitorKey as string)));
  // 대소문자만 무시하고 같은 값인지 본다(ilike + 와일드카드 없음)
  if (who.email) jobs.push(run('contact', () => base().ilike('visitor_email', likeLiteral(who.email as string))));
  if (who.messengerChannel && who.messengerHandle) {
    jobs.push(
      run('contact', () =>
        base()
          .eq('visitor_messenger_channel', who.messengerChannel as string)
          .ilike('visitor_messenger_handle', likeLiteral(who.messengerHandle as string))
      )
    );
  }
  await Promise.all(jobs);
  return [...found.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, PRIOR_LIMIT);
}

/**
 * 같은 브라우저의 이전 대화에 남아 있는 연락처 — 새 대화에 옮겨 둔다(AI가 다시 묻지 않고 직원도 바로 본다).
 * 가장 최근에 남긴 것 하나. 없거나 읽지 못하면 null.
 */
export async function inheritedContact(admin: ChatAdminClient, visitorKey: string | null | undefined): Promise<VisitorContactFields | null> {
  if (!isVisitorKey(visitorKey)) return null;
  try {
    const { data, error } = await admin
      .from('chat_sessions')
      .select('visitor_email, visitor_messenger_channel, visitor_messenger_handle, created_at')
      .eq('visitor_key', visitorKey)
      .order('created_at', { ascending: false })
      .limit(10);
    if (error) {
      console.warn('[visitor history] inherit lookup failed:', error.code ?? 'unknown');
      return null;
    }
    const rows = (Array.isArray(data) ? data : []) as Array<{
      visitor_email: string | null;
      visitor_messenger_channel: string | null;
      visitor_messenger_handle: string | null;
    }>;
    const messenger = rows.find((r) => r.visitor_messenger_channel && r.visitor_messenger_handle);
    const email = rows.find((r) => r.visitor_email);
    if (!messenger && !email) return null;
    return {
      email: email?.visitor_email ?? null,
      messengerChannel: messenger?.visitor_messenger_channel ?? null,
      messengerHandle: messenger?.visitor_messenger_handle ?? null,
    };
  } catch (e) {
    console.warn('[visitor history] inherit lookup threw:', e);
    return null;
  }
}

/**
 * 새 대화를 넣을 때 차례로 시도할 값 — 새 칸이 아직 없는 DB에서도 대화는 시작돼야 한다.
 *   1. 다 넣는다(식별값 054 · 광고 동의 049)  2. 식별값을 뺀다  3. 광고 동의도 뺀다
 * 같은 브라우저의 이전 대화에 남은 연락처(inherited)는 어느 시도에나 넣는다 — 이번에 적은 이메일이 있으면 그것이 먼저다.
 * 호출자는 "칸이 없다"는 오류(isMissingColumnError)일 때만 다음 것으로 넘어간다.
 */
export function newSessionInsertAttempts<Base extends { visitor_email: string | null }, Consent extends object>(
  base: Base,
  consent: Consent,
  visitorKey: string | null | undefined,
  inherited: VisitorContactFields | null
): Array<Record<string, unknown>> {
  const row: Record<string, unknown> = { ...base };
  if (inherited) {
    row.visitor_email = base.visitor_email ?? inherited.email;
    if (inherited.messengerChannel && inherited.messengerHandle) {
      row.visitor_messenger_channel = inherited.messengerChannel;
      row.visitor_messenger_handle = inherited.messengerHandle;
    }
  }
  const hasConsent = Object.keys(consent).length > 0;
  const attempts: Array<Record<string, unknown>> = [];
  if (isVisitorKey(visitorKey)) attempts.push({ ...row, ...consent, visitor_key: visitorKey });
  if (hasConsent) attempts.push({ ...row, ...consent });
  attempts.push(row);
  // 식별값도 광고 동의도 없으면 위의 두 줄이 같은 값을 넣지 않는다 — 겹치는 시도는 뺀다
  return attempts.filter((a, i) => i === 0 || JSON.stringify(a) !== JSON.stringify(attempts[i - 1]));
}

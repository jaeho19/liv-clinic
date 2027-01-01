import Link from 'next/link';
import { createChatAdminClient } from '@/lib/chat/db';
import { isFollowupDue } from '@/lib/chat/followupDigest';
import { parseChatSearch, searchChatSessions, type SearchableBooking } from '@/lib/chat/adminSearch';
import { guestNumber } from '@/lib/chat/roomName';
import { linkedMessengerLabel } from '@/lib/chat/messengerLink';
import type { ChatAdminClient } from '@/lib/chat/db';
import type { VisitorLocale } from '@/lib/chat/chatApi';

export const dynamic = 'force-dynamic';

interface SessionRow {
  id: string;
  visitor_locale: string;
  visitor_name: string | null;
  visitor_email: string | null;
  visitor_messenger_channel: string | null;
  visitor_messenger_handle: string | null;
  status: string;
  last_message_at: string | null;
  unread_admin_count: number;
  created_at: string;
  assigned_label: string | null;
  resolved_at: string | null;
  awaiting_since: string | null;
  /** 직원이 메신저에서 찾아 적어 둔 이름(059) — 따로 읽어 붙인다 */
  linked_messenger_channel?: string | null;
  linked_messenger_name?: string | null;
}

const SESSION_COLUMNS =
  'id, visitor_locale, visitor_name, visitor_email, visitor_messenger_channel, visitor_messenger_handle, status, last_message_at, unread_admin_count, created_at, assigned_label, resolved_at, awaiting_since';

/** 손님 찾기가 훑는 최근 대화 수 — 한 달에 수십 건이라 몇 해 치가 들어간다 */
const SEARCH_POOL = 1000;

// 방문자가 남긴 채널 표기 (미지의 값은 원문 그대로 — 채널 확장 대비)
function messengerLabel(channel: string | null): string {
  if (channel === 'whatsapp') return 'WhatsApp';
  if (channel === 'wechat') return 'WeChat';
  if (channel === 'line') return 'LINE';
  return channel ?? '';
}

// 인덱싱은 DB에서 온 임의 문자열(visitor_locale)로 하므로 선언 타입은 Record<string, string>을
// 유지하고, 누락 로케일은 satisfies로 컴파일 타임에 잡는다.
const LOCALE_FLAG: Record<string, string> = {
  en: '🇬🇧',
  ja: '🇯🇵',
  zh: '🇨🇳',
  'zh-TW': '🇹🇼',
  vi: '🇻🇳',
  th: '🇹🇭',
  ru: '🇷🇺',
  fr: '🇫🇷',
  mn: '🇲🇳',
  ar: '🇸🇦',
} satisfies Record<VisitorLocale, string>;

function relativeTime(iso: string | null): string {
  if (!iso) return '-';
  const ms = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}초 전`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  const day = Math.floor(hr / 24);
  return `${day}일 전`;
}

/** 대화를 시작한 날 — 한국 시각 `12월 18일` */
function startedDay(iso: string): string {
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });
}

function statusLabel(s: Pick<SessionRow, 'status' | 'resolved_at'>): string {
  if (s.status !== 'open') return '종료';
  return s.resolved_at ? '완료' : '진행 중';
}

type Tab = 'open' | 'resolved' | 'closed';

/**
 * 메신저 이름(059 의 칸)을 따로 읽어 줄에 붙인다 — 칸이 아직 없으면(059 적용 전) 조회만 실패하고 목록은 그대로 나온다.
 * 메신저 이름이 적힌 대화만 읽는다(적은 수).
 */
async function withLinkedNames(admin: ChatAdminClient, rows: SessionRow[]): Promise<SessionRow[]> {
  if (rows.length === 0) return rows;
  const { data, error } = await admin
    .from('chat_sessions')
    .select('id, linked_messenger_channel, linked_messenger_name')
    .not('linked_messenger_name', 'is', null)
    .order('linked_messenger_at', { ascending: false })
    .limit(SEARCH_POOL);
  if (error || !data) return rows;
  const byId = new Map(
    (data as Array<{ id: string; linked_messenger_channel: string | null; linked_messenger_name: string | null }>).map((r) => [r.id, r])
  );
  return rows.map((r) => {
    const linked = byId.get(r.id);
    return linked ? { ...r, linked_messenger_channel: linked.linked_messenger_channel, linked_messenger_name: linked.linked_messenger_name } : r;
  });
}

async function loadSessions(tab: Tab): Promise<SessionRow[]> {
  const admin = createChatAdminClient();
  let query = admin.from('chat_sessions').select(SESSION_COLUMNS);
  if (tab === 'open') query = query.eq('status', 'open').is('resolved_at', null);
  else if (tab === 'resolved') query = query.eq('status', 'open').not('resolved_at', 'is', null);
  else query = query.eq('status', 'closed');
  const { data, error } = await query
    .order('unread_admin_count', { ascending: false })
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .limit(100);
  if (error) {
    console.error('[admin/chat] list failed:', error);
    return [];
  }
  return withLinkedNames(admin, (data ?? []) as SessionRow[]);
}

/** 손님 찾기가 견줄 자료 — 상태와 상관없이 최근 대화와, 가예약에 적힌 이름 · 시술. */
async function loadSearchPool(): Promise<{ sessions: SessionRow[]; bookings: Array<SearchableBooking & { treatment_ko: string | null }> }> {
  const admin = createChatAdminClient();
  const { data, error } = await admin
    .from('chat_sessions')
    .select(SESSION_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(SEARCH_POOL);
  if (error) {
    console.error('[admin/chat] search pool failed:', error);
    return { sessions: [], bookings: [] };
  }
  // 가예약을 읽지 못해도(043 적용 전 등) 찾기는 이름 · 연락처 · 손님 번호로 된다
  const { data: bookingRows } = await admin
    .from('chat_bookings')
    .select('session_id, visitor_name, treatment_ko')
    .order('updated_at', { ascending: false })
    .limit(SEARCH_POOL);
  return {
    sessions: await withLinkedNames(admin, (data ?? []) as SessionRow[]),
    bookings: (bookingRows ?? []) as Array<SearchableBooking & { treatment_ko: string | null }>,
  };
}

/** 목록 한 줄. note = 찾기 결과에만 붙는 작은 글(시작한 날 · 상태 · 가예약의 시술). */
function SessionItem({ s, note }: { s: SessionRow; note?: string }) {
  return (
    <li>
      <Link
        href={`/admin/chat/${s.id}`}
        className="flex items-center justify-between gap-3 px-3 sm:px-4 py-3 min-h-[64px] hover:bg-[#f6f6f6] active:bg-[#f6f6f6] transition"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-xl flex-shrink-0" aria-hidden>
            {LOCALE_FLAG[s.visitor_locale] ?? '🌐'}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-[#6d4e42] truncate">
              {s.visitor_name || '익명'}
              <span className="ml-2 text-xs text-gray-400">({s.visitor_locale.toUpperCase()})</span>
              {/* 손님 번호 — 메신저로 넘어온 손님이 보내는 번호이고 Slack 방 이름 끝에도 붙는다 */}
              <span className="ml-2 text-xs text-[#6d4e42] font-mono whitespace-nowrap">번호 {guestNumber(s.id)}</span>
            </div>
            <div className="text-xs text-gray-500 truncate">{s.visitor_email || '이메일 없음'}</div>
            {s.visitor_messenger_handle && (
              <div className="text-xs text-emerald-700 truncate">
                📱 {messengerLabel(s.visitor_messenger_channel)} {s.visitor_messenger_handle}
              </div>
            )}
            {/* 직원이 메신저에서 찾아 적어 둔 이름 — Slack 방에 「연결 위챗 小雨」라고 쓰면 적힌다 */}
            {s.linked_messenger_name && (
              <div className="text-xs text-emerald-700 truncate">
                🔗 {linkedMessengerLabel(s.linked_messenger_channel, s.linked_messenger_name)}
              </div>
            )}
            {note && <div className="text-xs text-gray-500 truncate">{note}</div>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          {/* 연락처를 남기고 답을 기다리는 손님 — Slack의 '오늘 연락할 손님'과 같은 기준 */}
          {isFollowupDue(s) && (
            <span className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 whitespace-nowrap">
              오늘 연락
            </span>
          )}
          {s.assigned_label && (
            <span className="text-[11px] text-[#6d4e42] bg-[#b4988d]/10 rounded-full px-2 py-0.5 whitespace-nowrap">
              담당 {s.assigned_label}
            </span>
          )}
          {s.unread_admin_count > 0 && (
            <span className="inline-flex items-center justify-center text-[11px] bg-red-500 text-white rounded-full px-2 py-0.5 whitespace-nowrap">
              미응답 {s.unread_admin_count}
            </span>
          )}
          <span className="text-xs text-gray-400 whitespace-nowrap">{relativeTime(s.last_message_at ?? s.created_at)}</span>
        </div>
      </Link>
    </li>
  );
}

export default async function AdminChatListPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const tab: Tab = sp.status === 'closed' ? 'closed' : sp.status === 'resolved' ? 'resolved' : 'open';
  const rawQuery = (sp.q ?? '').trim().slice(0, 100);
  const query = parseChatSearch(rawQuery);

  // 손님 찾기: 진행 중 · 완료 · 종료를 가리지 않고 찾는다. 찾는 중에는 탭 목록을 읽지 않는다.
  let hits: Array<{ s: SessionRow; note: string }> = [];
  let sessions: SessionRow[] = [];
  if (query) {
    const pool = await loadSearchPool();
    const treatmentOf = new Map<string, string | null>();
    for (const b of pool.bookings) if (!treatmentOf.has(b.session_id)) treatmentOf.set(b.session_id, b.treatment_ko);
    hits = searchChatSessions(query, pool.sessions, pool.bookings).map(({ session }) => ({
      s: session,
      note: [`${startedDay(session.created_at)} 시작`, statusLabel(session), treatmentOf.get(session.id) || null].filter(Boolean).join(' · '),
    }));
  } else {
    sessions = await loadSessions(tab);
  }
  const unreadCount = sessions.reduce((acc, s) => acc + (s.unread_admin_count || 0), 0);

  return (
    <div className="p-3 sm:p-6 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-xl sm:text-2xl font-semibold text-[#6d4e42]">
          채팅 상담
          {unreadCount > 0 && (
            <span className="ml-2 inline-flex items-center justify-center text-xs bg-red-500 text-white rounded-full px-2 py-0.5 align-middle">
              미응답 {unreadCount}
            </span>
          )}
        </h1>
        <div className="flex gap-2 text-sm">
          {(
            [
              ['open', '진행 중'],
              ['resolved', '완료'],
              ['closed', '종료'],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={`/admin/chat?status=${key}`}
              className={`px-3 inline-flex items-center min-h-[40px] rounded-md ${
                !query && tab === key ? 'bg-[#b4988d] text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {/* 손님 찾기 — 메신저(위챗 · 라인 · 카카오톡)로 넘어온 손님을 손님 번호나 이름, 연락처로 찾는다 */}
      <form action="/admin/chat" method="get" role="search" className="mb-4 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={rawQuery}
          maxLength={100}
          placeholder="손님 번호, 이름, 연락처, 메신저 이름으로 찾기"
          aria-label="손님 찾기"
          enterKeyHint="search"
          className="flex-1 min-w-0 px-3 h-11 text-sm bg-white border border-[#e5e5e5] rounded-md focus:outline-none focus:border-[#b4988d]"
        />
        <button type="submit" className="px-4 h-11 text-sm rounded-md bg-[#b4988d] text-white hover:bg-[#a3877d] transition whitespace-nowrap">
          찾기
        </button>
      </form>

      {rawQuery && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
          <span>{query ? `「${rawQuery}」 찾은 대화 ${hits.length}건` : '찾을 말을 두 글자 이상 넣어 주세요.'}</span>
          <Link href={`/admin/chat?status=${tab}`} className="text-[#6d4e42] underline underline-offset-2 inline-flex items-center min-h-[40px]">
            찾기 끝내기
          </Link>
        </div>
      )}

      <div className="bg-white border border-[#e5e5e5] rounded-lg overflow-hidden">
        {query ? (
          hits.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-400">
              찾은 대화가 없습니다. 손님 번호 네 자리나 이름, 위챗 아이디, 전화번호, 이메일, 메신저에 보이는 이름의 일부로 찾아 보세요.
            </div>
          ) : (
            <ul className="divide-y divide-[#e5e5e5]">
              {hits.map(({ s, note }) => (
                <SessionItem key={s.id} s={s} note={note} />
              ))}
            </ul>
          )
        ) : sessions.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">
            {tab === 'open' ? '진행 중인 대화가 없습니다.' : tab === 'resolved' ? '완료한 대화가 없습니다.' : '종료된 대화가 없습니다.'}
          </div>
        ) : (
          <ul className="divide-y divide-[#e5e5e5]">
            {sessions.map((s) => (
              <SessionItem key={s.id} s={s} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

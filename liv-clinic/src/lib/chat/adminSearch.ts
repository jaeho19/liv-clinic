// 관리자 채팅 화면의 손님 찾기 — 순수 함수. 페이지(app/admin/(authenticated)/chat/page.tsx)가 최근 대화를 읽어 여기에 넘긴다.
// 메신저(위챗 · 라인 · 카카오톡)로 넘어온 손님을 휴대폰에서 찾는 데 쓴다:
//   손님 번호(숫자 네 자리) · 메신저 저장 이름(`1218 Emma 4827 울쎄라`) · 예전 8자리 코드 · 이름 · 연락처 · 메신저에 보이는 이름(小雨).
// 대화 수가 적어(한 달에 수십 건) DB에서 거르지 않고 읽어 온 줄을 여기서 견준다 — 검색어를 쿼리 식에 끼워 넣지 않는다.
import { buildChatRefCode } from '@/lib/chat/contactChannels';
import { guestNumber } from '@/lib/chat/roomName';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const MIN_TEXT_LENGTH = 2;

export interface SearchableSession {
  id: string;
  created_at: string;
  visitor_name: string | null;
  visitor_email: string | null;
  visitor_messenger_handle: string | null;
  /** 직원이 메신저에서 찾아 적어 둔 손님 이름(059 — Slack 방의 「연결 위챗 小雨」). 칸이 없거나 안 읽었으면 비운다 */
  linked_messenger_name?: string | null;
}

/** 가예약에 적힌 이름 — AI가 대화에서 받은 이름은 대화 행이 아니라 가예약에 있다 */
export interface SearchableBooking {
  session_id: string;
  visitor_name: string | null;
}

export type ChatSearchQuery =
  /** 숫자 네 자리 — 손님 번호. 연락처 끝자리일 수도 있어 글자로도 찾는다 */
  | { kind: 'number'; number: string; text: string }
  /** 메신저 저장 이름을 그대로 붙여 넣음 — 날짜(MMDD)와 손님 번호 */
  | { kind: 'nickname'; date: string; number: string }
  /** 예전 참조코드(16진수 8자리). 숫자로만 된 8자리는 전화번호 조각일 수 있어 글자로도 찾는다 */
  | { kind: 'code'; code: string; text: string }
  | { kind: 'text'; text: string };

/** 무엇으로 찾았는가 — number · nickname · code 는 대화를 가리키는 값, name · contact 는 글자가 들어 있음 */
export type ChatSearchMatch = 'number' | 'code' | 'name' | 'contact';

const FOUR_DIGITS = /^\d{4}$/;
const EIGHT_HEX = /^[0-9a-f]{8}$/i;

/** 검색어를 읽는다. 앞의 `#` 은 뗀다. 비었거나 한 글자면 null. */
export function parseChatSearch(raw: string | null | undefined): ChatSearchQuery | null {
  const q = (raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().replace(/^#\s*/, '');
  if (!q) return null;
  if (FOUR_DIGITS.test(q)) return { kind: 'number', number: q, text: q };
  if (EIGHT_HEX.test(q)) return { kind: 'code', code: q.toUpperCase(), text: q };
  const tokens = q.split(' ');
  if (tokens.length >= 3 && FOUR_DIGITS.test(tokens[0])) {
    // `1218 Emma 4827 울쎄라` — 이름 뒤에 오는 마지막 네 자리 숫자가 손님 번호다
    const number = [...tokens.slice(2)].reverse().find((t) => FOUR_DIGITS.test(t));
    if (number) return { kind: 'nickname', date: tokens[0], number };
  }
  return Array.from(q).length >= MIN_TEXT_LENGTH ? { kind: 'text', text: q } : null;
}

/** 한국 시각의 날짜 네 자리 `1218` */
function kstMonthDay4(iso: string): string {
  const d = new Date(Date.parse(iso) + KST_OFFSET_MS);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
}

const fold = (v: string | null | undefined): string => (v ?? '').normalize('NFKC').toLowerCase();
/** 전화번호 · 아이디를 견줄 때 쓰는 꼴 — 공백과 `+ - ( ) .` 를 뺀다 */
const compact = (v: string): string => v.replace(/[\s+\-().]/g, '');

function contains(value: string | null | undefined, needle: string): boolean {
  const hay = fold(value);
  if (!hay) return false;
  const n = fold(needle);
  if (hay.includes(n)) return true;
  const c = compact(n);
  return c.length >= MIN_TEXT_LENGTH && compact(hay).includes(c);
}

function textMatch(text: string, s: SearchableSession, bookingName: string | null): ChatSearchMatch | null {
  if (contains(s.visitor_name, text) || contains(bookingName, text)) return 'name';
  if (contains(s.visitor_email, text) || contains(s.visitor_messenger_handle, text) || contains(s.linked_messenger_name, text)) return 'contact';
  return null;
}

export interface ChatSearchHit<S extends SearchableSession> {
  session: S;
  by: ChatSearchMatch;
}

const RANK: Record<ChatSearchMatch, number> = { number: 0, code: 0, name: 1, contact: 1 };

/**
 * 손님을 찾는다. 손님 번호 · 코드가 맞은 대화가 먼저, 그다음 이름 · 연락처에 글자가 든 대화. 같은 순위 안에서는 최근 대화가 먼저.
 * 메신저 저장 이름으로 찾을 때 날짜까지 맞는 대화가 있으면 그것만 돌려준다(손님 번호는 날짜가 다른 손님과 겹칠 수 있다).
 */
export function searchChatSessions<S extends SearchableSession>(
  query: ChatSearchQuery,
  sessions: readonly S[],
  bookings: readonly SearchableBooking[] = []
): Array<ChatSearchHit<S>> {
  const bookingName = new Map<string, string | null>();
  for (const b of bookings) if (!bookingName.has(b.session_id)) bookingName.set(b.session_id, b.visitor_name);

  let hits: Array<ChatSearchHit<S>> = [];
  for (const s of sessions) {
    let by: ChatSearchMatch | null = null;
    if (query.kind === 'number' || query.kind === 'nickname') {
      if (guestNumber(s.id) === query.number) by = 'number';
    } else if (query.kind === 'code') {
      if (buildChatRefCode(s.id) === query.code) by = 'code';
    }
    if (!by && query.kind !== 'nickname') by = textMatch(query.text, s, bookingName.get(s.id) ?? null);
    if (by) hits.push({ session: s, by });
  }
  if (query.kind === 'nickname') {
    const sameDay = hits.filter((h) => kstMonthDay4(h.session.created_at) === query.date);
    if (sameDay.length > 0) hits = sameDay;
  }
  return hits.sort((a, b) => RANK[a.by] - RANK[b.by] || b.session.created_at.localeCompare(a.session.created_at));
}

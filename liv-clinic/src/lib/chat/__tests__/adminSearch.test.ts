import { describe, it, expect } from 'vitest';
import { parseChatSearch, searchChatSessions, type SearchableSession } from '../adminSearch';
import { guestNickname, guestNumber } from '../roomName';

// 손님 번호: a1b2c3d4 → 5316, 11111111 → 6153, 47f8a01a → 1250
const EMMA: SearchableSession = {
  id: 'a1b2c3d4-0000-0000-0000-000000000000',
  created_at: '2026-12-18T07:21:00Z',
  visitor_name: 'Emma',
  visitor_email: null,
  visitor_messenger_handle: 'emma_0328',
};
const THU: SearchableSession = {
  id: '11111111-2222-3333-4444-555555555555',
  created_at: '2026-10-01T07:40:00Z',
  visitor_name: 'Thu Nguyen',
  visitor_email: 'thu@example.com',
  visitor_messenger_handle: null,
};
const ANON: SearchableSession = {
  id: '47f8a01a-0000-0000-0000-000000000000',
  created_at: '2026-12-20T01:00:00Z',
  visitor_name: null,
  visitor_email: null,
  visitor_messenger_handle: '+65 9123 4567',
};
const ALL = [EMMA, THU, ANON];
const ids = (hits: Array<{ session: SearchableSession }>) => hits.map((h) => h.session.id);
const find = (raw: string, sessions = ALL, bookings: Parameters<typeof searchChatSessions>[2] = []) => {
  const q = parseChatSearch(raw);
  return q ? searchChatSessions(q, sessions, bookings) : null;
};

describe('parseChatSearch — 검색어 읽기', () => {
  it('숫자 네 자리는 손님 번호 (앞의 # 과 공백은 뗀다)', () => {
    expect(parseChatSearch('5316')).toEqual({ kind: 'number', number: '5316', text: '5316' });
    expect(parseChatSearch(' #5316 ')).toEqual({ kind: 'number', number: '5316', text: '5316' });
    expect(parseChatSearch('５３１６')).toEqual({ kind: 'number', number: '5316', text: '5316' });
  });
  it('16진수 8자리는 예전 참조코드', () => {
    expect(parseChatSearch('#a1b2c3d4')).toEqual({ kind: 'code', code: 'A1B2C3D4', text: 'a1b2c3d4' });
  });
  it('메신저 저장 이름을 붙여 넣으면 날짜와 손님 번호를 읽는다', () => {
    expect(parseChatSearch('1218 Emma 5316 울쎄라')).toEqual({ kind: 'nickname', date: '1218', number: '5316' });
    expect(parseChatSearch('1001 Thu Nguyen 6153')).toEqual({ kind: 'nickname', date: '1001', number: '6153' });
    // 이름에 네 자리 숫자가 있어도 마지막 것이 손님 번호다
    expect(parseChatSearch('1218 room 1001 5316 써마지 FLX')).toEqual({ kind: 'nickname', date: '1218', number: '5316' });
  });
  it('그 밖은 글자 찾기. 비었거나 한 글자면 찾지 않는다', () => {
    expect(parseChatSearch('Emma')).toEqual({ kind: 'text', text: 'Emma' });
    expect(parseChatSearch('1218 Emma')).toEqual({ kind: 'text', text: '1218 Emma' });
    expect(parseChatSearch('')).toBeNull();
    expect(parseChatSearch('   ')).toBeNull();
    expect(parseChatSearch('E')).toBeNull();
    expect(parseChatSearch(null)).toBeNull();
  });
});

describe('searchChatSessions — 손님 찾기', () => {
  it('손님 번호로 찾는다 — 손님 화면 · Slack 방 이름과 같은 번호다', () => {
    expect(guestNumber(EMMA.id)).toBe('5316');
    expect(ids(find('5316')!)).toEqual([EMMA.id]);
    expect(find('5316')![0].by).toBe('number');
    expect(ids(find('6153')!)).toEqual([THU.id]);
    expect(find('9999')).toEqual([]);
  });

  it('메신저 저장 이름 그대로 찾는다 (Slack 방에 올라간 이름을 붙여 넣음)', () => {
    const nickname = guestNickname({ sessionId: EMMA.id, visitorName: EMMA.visitor_name, visitorLocale: 'en', at: EMMA.created_at, treatment: '울쎄라' });
    expect(nickname).toBe('1218 Emma 5316 울쎄라');
    expect(ids(find(nickname)!)).toEqual([EMMA.id]);
  });

  it('손님 번호가 겹치면 모두 보여 주되, 저장 이름으로 찾을 때는 날짜가 맞는 대화만', () => {
    // 같은 번호(5316)가 되는 다른 대화 — 앞 8자가 9,000 만큼 차이 난다
    const twin: SearchableSession = { ...THU, id: 'a1b2a0ac-0000-0000-0000-000000000000' };
    expect(guestNumber(twin.id)).toBe('5316');
    const pool = [EMMA, twin, ANON];
    // 최근 대화가 먼저
    expect(ids(find('5316', pool)!)).toEqual([EMMA.id, twin.id]);
    expect(ids(find('1218 Emma 5316', pool)!)).toEqual([EMMA.id]);
    expect(ids(find('1001 Thu Nguyen 5316', pool)!)).toEqual([twin.id]);
    // 날짜가 어느 대화와도 맞지 않으면(직원이 날짜를 다르게 적음) 번호가 맞는 대화를 모두 보여 준다
    expect(ids(find('0105 Emma 5316', pool)!)).toEqual([EMMA.id, twin.id]);
  });

  it('예전 8자리 코드로도 찾는다', () => {
    expect(ids(find('#A1B2C3D4')!)).toEqual([EMMA.id]);
    expect(find('a1b2c3d4')![0].by).toBe('code');
  });

  it('이름 · 이메일 · 메신저 아이디의 일부로 찾는다 (대소문자 무시)', () => {
    expect(ids(find('emma')!)).toEqual([EMMA.id]);
    expect(find('emma')![0].by).toBe('name');
    expect(ids(find('NGUYEN')!)).toEqual([THU.id]);
    expect(ids(find('thu@example')!)).toEqual([THU.id]);
    expect(find('thu@example')![0].by).toBe('contact');
    expect(ids(find('_0328')!)).toEqual([EMMA.id]);
  });

  it('전화번호는 공백 · 붙임표 · + 없이 적어도 찾는다. 끝 네 자리로도 찾는다', () => {
    expect(ids(find('91234567')!)).toEqual([ANON.id]);
    expect(ids(find('+65-9123-4567')!)).toEqual([ANON.id]);
    expect(ids(find('4567')!)).toEqual([ANON.id]);
    expect(find('4567')![0].by).toBe('contact');
  });

  it('AI가 대화에서 받은 이름(가예약)으로도 찾는다', () => {
    expect(ids(find('Sophie', ALL, [{ session_id: ANON.id, visitor_name: 'Sophie Martin' }])!)).toEqual([ANON.id]);
    expect(find('Sophie')).toEqual([]);
  });

  it('직원이 메신저에서 찾아 적어 둔 이름(Slack 방의 「연결 위챗 小雨」)으로도 찾는다', () => {
    const linked: SearchableSession = { ...ANON, linked_messenger_name: '小雨 Rain' };
    expect(ids(find('小雨', [EMMA, linked])!)).toEqual([ANON.id]);
    expect(find('rain', [EMMA, linked])![0].by).toBe('contact');
    expect(find('小雨')).toEqual([]);
  });

  it('손님 번호가 맞은 대화가 글자가 든 대화보다 먼저 나온다', () => {
    // 5316 이 손님 번호인 대화와, 전화번호에 5316 이 든 더 최근 대화
    const phone: SearchableSession = { ...ANON, created_at: '2026-12-30T00:00:00Z', visitor_messenger_handle: '+82 10 5316 0000' };
    expect(ids(find('5316', [phone, EMMA])!)).toEqual([EMMA.id, phone.id]);
  });
});

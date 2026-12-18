import { describe, it, expect, vi } from 'vitest';
import { findPriorSessions, inheritedContact, isVisitorKey } from '../visitorHistory';
import { fakeAdmin, hasFilter, type FakeOp } from './fakeAdmin';

// 다시 온 손님 잇기 (스펙 2026-12-18 §4.2)

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e';
const SELF = 'aaaaaaaa-0000-4000-8000-000000000001';
const row = (id: string, at: string, room: string | null = null) => ({ id, created_at: at, slack_channel_id: room });
const hasIlike = (op: FakeOp, column: string) => op.filters.some(([c, o]) => c === column && o === 'ilike');

describe('isVisitorKey', () => {
  it('UUID 꼴만 받는다', () => {
    expect(isVisitorKey(KEY)).toBe(true);
    for (const bad of ['', 'abc', null, undefined, 42, `${KEY}x`, "'; drop table"]) expect(isVisitorKey(bad), String(bad)).toBe(false);
  });
});

describe('findPriorSessions', () => {
  const who = { sessionId: SELF, visitorKey: KEY, email: 'Emma@Example.com', messengerChannel: 'wechat', messengerHandle: 'emma_0328' };

  it('같은 브라우저 · 같은 이메일 · 같은 메신저 아이디로 찾아 합친다 — 지금 대화는 빼고, 최근 것부터', async () => {
    const admin = fakeAdmin((op) => {
      if (hasFilter(op, 'visitor_key', KEY)) return { data: [row(SELF, '2026-12-18T07:20:00Z'), row('s-browser', '2026-10-01T07:40:00Z', 'C0OLD1')] };
      if (hasIlike(op, 'visitor_email')) return { data: [row('s-mail', '2026-11-02T03:00:00Z'), row('s-browser', '2026-10-01T07:40:00Z', 'C0OLD1')] };
      if (hasIlike(op, 'visitor_messenger_handle')) return { data: [row('s-wechat', '2026-09-14T02:00:00Z', 'C0OLD0')] };
      return { data: [] };
    });
    expect(await findPriorSessions(admin as never, who)).toEqual([
      { id: 's-mail', createdAt: '2026-11-02T03:00:00Z', slackChannelId: null, by: 'contact' },
      { id: 's-browser', createdAt: '2026-10-01T07:40:00Z', slackChannelId: 'C0OLD1', by: 'browser' },
      { id: 's-wechat', createdAt: '2026-09-14T02:00:00Z', slackChannelId: 'C0OLD0', by: 'contact' },
    ]);
    const mail = admin.ops.find((o) => hasIlike(o, 'visitor_email'))!;
    expect(mail.filters).toContainEqual(['visitor_email', 'ilike', 'Emma@Example.com']);
    const wechat = admin.ops.find((o) => hasIlike(o, 'visitor_messenger_handle'))!;
    expect(hasFilter(wechat, 'visitor_messenger_channel', 'wechat')).toBe(true);
    // 밑줄은 LIKE 의 와일드카드라 글자 그대로 견주게 바꾼다
    expect(wechat.filters).toContainEqual(['visitor_messenger_handle', 'ilike', 'emma\\_0328']);
  });

  it('아는 것이 없으면 조회하지 않는다', async () => {
    const admin = fakeAdmin(() => ({ data: [] }));
    expect(await findPriorSessions(admin as never, { sessionId: SELF, visitorKey: null, email: null, messengerChannel: null, messengerHandle: null })).toEqual([]);
    expect(admin.ops).toHaveLength(0);
  });

  it('visitor_key 칸이 아직 없어(054 적용 전) 그 조회가 실패해도 연락처로 찾은 것은 돌려준다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const admin = fakeAdmin((op) => {
      if (hasFilter(op, 'visitor_key', KEY)) return { error: { code: '42703' } };
      if (hasIlike(op, 'visitor_email')) return { data: [row('s-mail', '2026-11-02T03:00:00Z')] };
      return { data: [] };
    });
    const found = await findPriorSessions(admin as never, who);
    expect(found.map((p) => p.id)).toEqual(['s-mail']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('다섯 건까지만. 줄이 아닌 값이 와도 죽지 않는다', async () => {
    const many = Array.from({ length: 9 }, (_, i) => row(`s-${i}`, `2026-0${i + 1}-01T00:00:00Z`));
    const admin = fakeAdmin((op) => (hasFilter(op, 'visitor_key', KEY) ? { data: many } : { data: { id: SELF } }));
    const found = await findPriorSessions(admin as never, who);
    expect(found).toHaveLength(5);
    expect(found[0].id).toBe('s-8');
  });
});

describe('inheritedContact — 같은 브라우저의 이전 대화에 남은 연락처', () => {
  it('가장 최근의 메신저와 이메일을 돌려준다', async () => {
    const admin = fakeAdmin(() => ({
      data: [
        { visitor_email: null, visitor_messenger_channel: null, visitor_messenger_handle: null },
        { visitor_email: null, visitor_messenger_channel: 'wechat', visitor_messenger_handle: 'emma_0328' },
        { visitor_email: 'emma@example.com', visitor_messenger_channel: 'whatsapp', visitor_messenger_handle: '+65 9123 4567' },
      ],
    }));
    expect(await inheritedContact(admin as never, KEY)).toEqual({ email: 'emma@example.com', messengerChannel: 'wechat', messengerHandle: 'emma_0328' });
    expect(hasFilter(admin.ops[0], 'visitor_key', KEY)).toBe(true);
  });

  it('없거나, 식별값이 없거나, 조회가 실패하면 null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await inheritedContact(fakeAdmin(() => ({ data: [] })) as never, KEY)).toBeNull();
    const untouched = fakeAdmin(() => ({ data: [] }));
    expect(await inheritedContact(untouched as never, 'not-a-key')).toBeNull();
    expect(untouched.ops).toHaveLength(0);
    expect(await inheritedContact(fakeAdmin(() => ({ error: { code: '42703' } })) as never, KEY)).toBeNull();
    warn.mockRestore();
  });
});

/**
 * 관리자 채팅 목록 — 손님 번호 표시와 손님 찾기 (2027-01).
 * 환경은 `node`(jsdom 없음)라 서버 컴포넌트를 그대로 불러 처음 그려지는 모습(정적 마크업)을 검사한다.
 * DB 는 가짜(fakeAdmin)로 대신한다. 찾기 규칙 자체는 lib/chat/__tests__/adminSearch.test.ts 가 고정한다.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children?: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock('@/lib/chat/db', () => ({ createChatAdminClient: vi.fn() }));

import { createChatAdminClient } from '@/lib/chat/db';
import { fakeAdmin, hasFilter, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import AdminChatListPage from '../page';

// 손님 번호: a1b2c3d4 → 5316, 11111111 → 6153
const EMMA = {
  id: 'a1b2c3d4-0000-0000-0000-000000000000',
  visitor_locale: 'en',
  visitor_name: 'Emma',
  visitor_email: null,
  visitor_messenger_channel: 'wechat',
  visitor_messenger_handle: 'emma_0328',
  status: 'open',
  last_message_at: '2026-12-18T07:30:00Z',
  unread_admin_count: 0,
  // 2026-12-18 16:21 KST
  created_at: '2026-12-18T07:21:00Z',
  assigned_label: null,
  resolved_at: null,
  awaiting_since: null,
};
const THU = {
  ...EMMA,
  id: '11111111-2222-3333-4444-555555555555',
  visitor_locale: 'vi',
  visitor_name: 'Thu Nguyen',
  visitor_email: 'thu@example.com',
  visitor_messenger_channel: null,
  visitor_messenger_handle: null,
  status: 'closed',
  created_at: '2026-10-01T07:40:00Z',
  last_message_at: '2026-10-01T08:00:00Z',
};

function setDb() {
  const admin = fakeAdmin((op: FakeOp) => {
    if (op.table === 'chat_bookings') return { data: [{ session_id: EMMA.id, visitor_name: 'Emma Watson', treatment_ko: '울쎄라' }] };
    if (op.table !== 'chat_sessions') return { data: null };
    // 탭 목록: 상태로 거른다. 찾기: 거르지 않고 최근 대화를 모두 읽는다
    if (hasFilter(op, 'status', 'open')) return { data: [EMMA] };
    if (hasFilter(op, 'status', 'closed')) return { data: [THU] };
    return { data: [EMMA, THU] };
  });
  vi.mocked(createChatAdminClient).mockReturnValue(admin as never);
  return admin;
}

const render = async (searchParams: { status?: string; q?: string }) =>
  renderToStaticMarkup(await AdminChatListPage({ searchParams: Promise.resolve(searchParams) }));

describe('관리자 채팅 목록', () => {
  beforeEach(() => {
    vi.mocked(createChatAdminClient).mockReset();
  });

  it('목록의 줄마다 손님 번호가 보인다', async () => {
    setDb();
    const html = await render({});
    expect(html).toContain('Emma');
    expect(html).toContain('번호 5316');
    expect(html).not.toContain('Thu Nguyen');
  });

  it('찾기 칸이 있다 — 손님 번호, 이름, 연락처로 찾는다', async () => {
    setDb();
    const html = await render({});
    expect(html).toContain('action="/admin/chat"');
    expect(html).toContain('name="q"');
    expect(html).toContain('placeholder="손님 번호, 이름, 연락처, 메신저 이름으로 찾기"');
  });

  it('손님 번호로 찾으면 상태와 상관없이 그 대화가 나오고, 시작한 날 · 상태 · 시술이 붙는다', async () => {
    const admin = setDb();
    const html = await render({ q: '6153' });
    expect(html).toContain('「6153」 찾은 대화 1건');
    expect(html).toContain(`href="/admin/chat/${THU.id}"`);
    expect(html).toContain('번호 6153');
    expect(html).toContain('10월 1일 시작 · 종료');
    expect(html).not.toContain(`href="/admin/chat/${EMMA.id}"`);
    // 찾는 중에는 탭 목록을 읽지 않는다
    expect(admin.ops.some((o) => o.table === 'chat_sessions' && hasFilter(o, 'status', 'open'))).toBe(false);

    const emma = await render({ q: '#5316' });
    expect(emma).toContain(`href="/admin/chat/${EMMA.id}"`);
    expect(emma).toContain('12월 18일 시작 · 진행 중 · 울쎄라');
  });

  it('메신저 저장 이름을 그대로 붙여 넣어도 찾는다', async () => {
    setDb();
    const html = await render({ q: '1218 Emma 5316 울쎄라' });
    expect(html).toContain('찾은 대화 1건');
    expect(html).toContain(`href="/admin/chat/${EMMA.id}"`);
  });

  it('이름 · 연락처의 일부로 찾는다. AI가 대화에서 받은 이름(가예약)으로도 찾는다', async () => {
    setDb();
    expect(await render({ q: 'nguyen' })).toContain(`href="/admin/chat/${THU.id}"`);
    expect(await render({ q: 'emma_03' })).toContain(`href="/admin/chat/${EMMA.id}"`);
    expect(await render({ q: 'Watson' })).toContain(`href="/admin/chat/${EMMA.id}"`);
  });

  it('찾은 대화가 없으면 무엇으로 찾을 수 있는지 알려 준다', async () => {
    setDb();
    const html = await render({ q: '9999' });
    expect(html).toContain('「9999」 찾은 대화 0건');
    expect(html).toContain('찾은 대화가 없습니다.');
  });

  it('한 글자만 넣으면 찾지 않고 목록을 그대로 보여 준다', async () => {
    setDb();
    const html = await render({ q: 'E' });
    expect(html).toContain('찾을 말을 두 글자 이상 넣어 주세요.');
    expect(html).toContain(`href="/admin/chat/${EMMA.id}"`);
  });

  it('직원이 메신저에서 찾아 적어 둔 이름이 줄에 보이고, 그 이름으로도 찾는다', async () => {
    const admin = fakeAdmin((op: FakeOp) => {
      if (op.table === 'chat_bookings') return { data: [] };
      // 메신저 이름은 따로 읽는다(059 의 칸)
      if (op.columns === 'id, linked_messenger_channel, linked_messenger_name') {
        return { data: [{ id: THU.id, linked_messenger_channel: 'wechat', linked_messenger_name: '小雨' }] };
      }
      return { data: [EMMA, THU] };
    });
    vi.mocked(createChatAdminClient).mockReturnValue(admin as never);
    const html = await render({ q: '小雨' });
    expect(html).toContain('찾은 대화 1건');
    expect(html).toContain(`href="/admin/chat/${THU.id}"`);
    expect(html).toContain('🔗 WeChat 小雨');
    expect(html).not.toContain(`href="/admin/chat/${EMMA.id}"`);
  });

  it('메신저 이름 칸이 아직 없어도(059 적용 전) 목록과 찾기는 그대로 된다', async () => {
    const admin = fakeAdmin((op: FakeOp) => {
      if (op.table === 'chat_bookings') return { data: [] };
      if (op.columns === 'id, linked_messenger_channel, linked_messenger_name') return { error: { code: '42703' } };
      return { data: [EMMA, THU] };
    });
    vi.mocked(createChatAdminClient).mockReturnValue(admin as never);
    expect(await render({})).toContain('번호 5316');
    const html = await render({ q: '5316' });
    expect(html).toContain(`href="/admin/chat/${EMMA.id}"`);
    expect(html).not.toContain('🔗');
  });

  it('가예약을 읽지 못해도(043 적용 전) 찾기는 된다', async () => {
    const admin = fakeAdmin((op: FakeOp) => {
      if (op.table === 'chat_bookings') return { error: { code: '42P01' } };
      return { data: [EMMA, THU] };
    });
    vi.mocked(createChatAdminClient).mockReturnValue(admin as never);
    const html = await render({ q: '5316' });
    expect(html).toContain(`href="/admin/chat/${EMMA.id}"`);
    expect(html).toContain('12월 18일 시작 · 진행 중');
  });
});

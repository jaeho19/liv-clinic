import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/chat/slack', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/chat/slack')>()),
  getSlackWorkspaceUrl: vi.fn(async () => 'https://livps.slack.com'),
  getSlackChannelId: vi.fn(() => 'C0FEED0001'),
}));

import { fakeAdmin, hasFilter, hasFilterOp, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import { getSlackWorkspaceUrl } from '@/lib/chat/slack';
import { isCrmInboxEnabled, putCrmInbox, sweepCrmInbox, syncChatBookingToCrm, syncConsultationToCrm } from '../inbox';

const SESSION_ID = '11111111-2222-3333-4444-555555555555';
const BOOKING = {
  id: '6f1e2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b',
  session_id: SESSION_ID,
  status: 'requested',
  visit_date: '2026-12-05',
  visit_time: '14:00',
  time_note: null,
  treatment: null,
  treatment_ko: '써마지',
  party_size: 1,
  visitor_name: 'Emma',
  contact_channel: 'line',
  contact_handle: 'emma_line',
  arrival_date: null,
  departure_date: null,
  requested_at: '2026-12-02T03:00:00+00:00',
  benefit: null,
  created_at: '2026-12-02T03:00:00+00:00',
};
const SESSION = {
  id: SESSION_ID,
  visitor_locale: 'en',
  visitor_name: null,
  visitor_email: null,
  visitor_messenger_channel: null,
  visitor_messenger_handle: null,
  slack_mode: 'room',
  slack_channel_id: 'C0ABCDEF12',
  slack_thread_ts: null,
  ad_consent: null,
  ad_consent_at: null,
};
const CONSULT = {
  id: 'a7b8c9d0-1111-4222-8333-944455556666',
  name: '김리브',
  phone: '01012345678',
  email: null,
  treatment_type: '빠른 상담',
  preferred_date: null,
  preferred_time: null,
  message: null,
  source: 'quick-bar',
  created_at: '2026-12-02T05:00:00+00:00',
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  utm_content: null,
  ad_consent: false,
  ad_consent_at: null,
  page_locale: 'ko',
};

const rpcOps = (ops: FakeOp[]) => ops.filter((o) => o.op === 'rpc');
const putItems = (op: FakeOp) => (op.payload as { p_items: Array<{ kind: string; external_id: string; payload: Record<string, unknown> }> }).p_items;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRM_INBOX = 'on';
});
afterEach(() => {
  delete process.env.CRM_INBOX;
});

describe('isCrmInboxEnabled', () => {
  it('CRM_INBOX=on 일 때만 켜진다(기본 꺼짐)', () => {
    expect(isCrmInboxEnabled()).toBe(true);
    process.env.CRM_INBOX = ' ON ';
    expect(isCrmInboxEnabled()).toBe(true);
    process.env.CRM_INBOX = 'off';
    expect(isCrmInboxEnabled()).toBe(false);
    delete process.env.CRM_INBOX;
    expect(isCrmInboxEnabled()).toBe(false);
  });
});

describe('putCrmInbox', () => {
  it('crm_inbox_put 을 한 번 부르고 새로 넣은 줄 수를 돌려준다. 실패하면 null(경고만)', async () => {
    const ok = fakeAdmin(() => ({ data: 1 }));
    expect(await putCrmInbox(ok as never, [{ kind: 'consultation', external_id: 'x', payload: { name: 'a', applied_at: 'b' } }])).toBe(1);
    expect(rpcOps(ok.ops)).toHaveLength(1);
    expect(rpcOps(ok.ops)[0].table).toBe('crm_inbox_put');

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = fakeAdmin(() => ({ error: { code: 'PGRST202' } }));
    expect(await putCrmInbox(bad as never, [{ kind: 'consultation', external_id: 'x', payload: { name: 'a', applied_at: 'b' } }])).toBeNull();
    expect(warn).toHaveBeenCalledWith('[crm inbox] put failed:', 'PGRST202');

    const none = fakeAdmin(() => ({}));
    expect(await putCrmInbox(none as never, [])).toBe(0);
    expect(none.ops).toHaveLength(0);
  });
});

describe('syncChatBookingToCrm — AI 응대 한 차례 뒤', () => {
  it('요청됨 가예약이면 대화 행과 함께 읽어 전달함에 넣는다(슬랙 방 링크 포함)', async () => {
    const admin = fakeAdmin((op) => {
      if (op.table === 'chat_bookings') return { data: BOOKING };
      if (op.table === 'chat_sessions') return { data: [SESSION] };
      if (op.op === 'rpc') return { data: 1 };
      return {};
    });
    await syncChatBookingToCrm(admin as never, SESSION_ID);
    expect(hasFilter(admin.ops[0], 'session_id', SESSION_ID)).toBe(true);
    const [put] = rpcOps(admin.ops);
    expect(putItems(put)).toEqual([
      {
        kind: 'chat_booking',
        external_id: BOOKING.id,
        payload: {
          name: 'Emma',
          applied_at: '2026-12-02T03:00:00.000Z',
          wish_date: '2026-12-05',
          wish_time: '14:00',
          treatment: '써마지',
          party_size: 1,
          language: 'en',
          messenger: 'line',
          messenger_id: 'emma_line',
          slack_url: 'https://livps.slack.com/archives/C0ABCDEF12',
        },
      },
    ]);
  });

  it('아직 받는 중인 가예약 · 가예약이 없는 대화 · 꺼진 스위치는 아무것도 넣지 않는다', async () => {
    const collecting = fakeAdmin((op) => (op.table === 'chat_bookings' ? { data: { ...BOOKING, status: 'collecting' } } : {}));
    await syncChatBookingToCrm(collecting as never, SESSION_ID);
    expect(rpcOps(collecting.ops)).toHaveLength(0);
    expect(collecting.ops.some((o) => o.table === 'chat_sessions')).toBe(false);

    const none = fakeAdmin(() => ({ data: null }));
    await syncChatBookingToCrm(none as never, SESSION_ID);
    expect(rpcOps(none.ops)).toHaveLength(0);

    process.env.CRM_INBOX = 'off';
    const off = fakeAdmin(() => ({ data: BOOKING }));
    await syncChatBookingToCrm(off as never, SESSION_ID);
    expect(off.ops).toHaveLength(0);
  });

  it('워크스페이스 주소를 모르면 링크만 빼고 넣는다. 읽기가 실패해도 throw 하지 않는다', async () => {
    vi.mocked(getSlackWorkspaceUrl).mockResolvedValueOnce(null);
    const admin = fakeAdmin((op) => {
      if (op.table === 'chat_bookings') return { data: BOOKING };
      if (op.table === 'chat_sessions') return { data: [SESSION] };
      return { data: 1 };
    });
    await syncChatBookingToCrm(admin as never, SESSION_ID);
    expect(putItems(rpcOps(admin.ops)[0])[0].payload.slack_url).toBeUndefined();

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = fakeAdmin(() => ({ error: { code: '42703' } }));
    await expect(syncChatBookingToCrm(broken as never, SESSION_ID)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[crm inbox] booking read failed:', '42703');
  });
});

describe('syncConsultationToCrm — 상담 신청이 저장된 뒤', () => {
  it('DB 에 저장된 행으로 만든다', async () => {
    const admin = fakeAdmin((op) => (op.table === 'consultation_requests' ? { data: CONSULT } : { data: 1 }));
    await syncConsultationToCrm(admin as never, CONSULT.id);
    expect(hasFilter(admin.ops[0], 'id', CONSULT.id)).toBe(true);
    expect(putItems(rpcOps(admin.ops)[0])).toEqual([
      {
        kind: 'consultation',
        external_id: CONSULT.id,
        payload: { name: '김리브', applied_at: '2026-12-02T05:00:00.000Z', message: '[홈페이지 빠른 상담]', language: 'ko', phone: '01012345678', ad_consent: false },
      },
    ]);
  });
});

describe('sweepCrmInbox — 운영 작업의 다시 훑기', () => {
  it('최근 이틀의 요청됨 가예약과 상담 신청을 한 번에 넣어 본다(같은 내용은 DB 함수가 거른다)', async () => {
    const now = new Date('2026-12-02T06:00:00Z');
    const admin = fakeAdmin((op) => {
      if (op.table === 'chat_bookings') return { data: [BOOKING, { ...BOOKING, id: 'b2', session_id: 'missing-session' }] };
      if (op.table === 'chat_sessions') return { data: [SESSION] };
      if (op.table === 'consultation_requests') return { data: [CONSULT] };
      if (op.op === 'rpc') return { data: 1 };
      return {};
    });
    const r = await sweepCrmInbox(admin as never, now);
    expect(r).toEqual({ checked: 2, added: 1 });
    const bookings = admin.ops.find((o) => o.table === 'chat_bookings')!;
    expect(hasFilter(bookings, 'status', 'requested')).toBe(true);
    expect(bookings.filters).toContainEqual(['updated_at', 'gte', '2026-11-30T06:00:00.000Z']);
    const consults = admin.ops.find((o) => o.table === 'consultation_requests')!;
    expect(hasFilterOp(consults, 'created_at', 'gte')).toBe(true);
    const puts = rpcOps(admin.ops);
    expect(puts).toHaveLength(1);
    expect(putItems(puts[0]).map((i) => i.kind)).toEqual(['chat_booking', 'consultation']);
  });

  it('한쪽 읽기가 실패해도 다른 쪽은 넣는다. 꺼져 있으면 null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const admin = fakeAdmin((op) => {
      if (op.table === 'chat_bookings') return { error: { code: '42P01' } };
      if (op.table === 'consultation_requests') return { data: [CONSULT] };
      return { data: 1 };
    });
    expect(await sweepCrmInbox(admin as never, new Date())).toEqual({ checked: 1, added: 1 });
    expect(warn).toHaveBeenCalledWith('[crm inbox] sweep booking read failed:', '42P01');

    process.env.CRM_INBOX = 'off';
    expect(await sweepCrmInbox(fakeAdmin(() => ({})) as never, new Date())).toBeNull();
  });
});

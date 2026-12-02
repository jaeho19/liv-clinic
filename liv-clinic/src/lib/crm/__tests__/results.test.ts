import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/chat/slackRelay', () => ({ relayCrmResultToSlack: vi.fn() }));

import { fakeAdmin, hasFilter, hasFilterOp } from '@/lib/chat/__tests__/fakeAdmin';
import { relayCrmResultToSlack } from '@/lib/chat/slackRelay';
import { adConsentColumns, isMissingColumnError } from '../consent';
import { applyCrmResults, crmResultChanged } from '../results';

const relay = vi.mocked(relayCrmResultToSlack);

const ROW = {
  booking_id: 'b1',
  session_id: 's1',
  state: 'held',
  visit_at: '2026-12-05 14:00',
  hold_until: '2026-12-04 10:00',
  updated_at: '2026-12-02T02:00:00+00:00',
  prev_state: null,
  prev_visit_at: null,
  prev_hold_until: null,
  prev_updated_at: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRM_INBOX = 'on';
  relay.mockResolvedValue(true);
});
afterEach(() => {
  delete process.env.CRM_INBOX;
});

describe('applyCrmResults — CRM 결과를 채팅 가예약과 손님 방에', () => {
  it('아직 옮기지 않은 결과를 조건부로 옮기고, 보이는 것이 바뀌었으면 방에 알린다', async () => {
    const admin = fakeAdmin((op) => {
      if (op.op === 'rpc') return { data: [ROW, { ...ROW, booking_id: 'b2', session_id: 's2', state: 'confirmed', hold_until: null, prev_state: 'held', prev_visit_at: '2026-12-05 14:00', prev_hold_until: '2026-12-04 10:00', prev_updated_at: '2026-12-01T00:00:00+00:00' }] };
      if (op.op === 'update') return { data: [{ id: 'x' }] };
      return {};
    });
    expect(await applyCrmResults(admin as never)).toEqual({ applied: 2, posted: 2 });
    const [rpc, first, second] = admin.ops;
    expect(rpc).toMatchObject({ op: 'rpc', table: 'crm_chat_results_pending', payload: { p_limit: 50 } });
    expect(first.payload).toEqual({ crm_state: 'held', crm_visit_at: '2026-12-05 14:00', crm_hold_until: '2026-12-04 10:00', crm_updated_at: '2026-12-02T02:00:00+00:00' });
    expect(hasFilter(first, 'id', 'b1') && hasFilterOp(first, 'crm_updated_at', 'is')).toBe(true);
    expect(hasFilter(second, 'crm_updated_at', '2026-12-01T00:00:00+00:00')).toBe(true);
    expect(relay).toHaveBeenNthCalledWith(1, { sessionId: 's1', notice: { state: 'held', prevState: null, visitAt: '2026-12-05 14:00', holdUntil: '2026-12-04 10:00' } });
    expect(relay).toHaveBeenNthCalledWith(2, { sessionId: 's2', notice: { state: 'confirmed', prevState: 'held', visitAt: '2026-12-05 14:00', holdUntil: null } });
  });

  it('다른 실행이 먼저 옮겼으면(0행) 알리지 않는다. 보이는 것이 같으면 옮기기만 한다', async () => {
    const lost = fakeAdmin((op) => (op.op === 'rpc' ? { data: [ROW] } : { data: [] }));
    expect(await applyCrmResults(lost as never)).toEqual({ applied: 0, posted: 0 });
    expect(relay).not.toHaveBeenCalled();

    const same = { ...ROW, prev_state: 'held', prev_visit_at: ROW.visit_at, prev_hold_until: ROW.hold_until, prev_updated_at: '2026-12-01T00:00:00Z' };
    const quiet = fakeAdmin((op) => (op.op === 'rpc' ? { data: [same] } : { data: [{ id: 'b1' }] }));
    expect(await applyCrmResults(quiet as never)).toEqual({ applied: 1, posted: 0 });
    expect(relay).not.toHaveBeenCalled();
  });

  it('모르는 상태는 건너뛰고, 슬랙에 못 올려도 옮긴 것은 그대로다', async () => {
    relay.mockResolvedValue(false);
    const admin = fakeAdmin((op) => (op.op === 'rpc' ? { data: [{ ...ROW, state: 'weird' }, ROW] } : { data: [{ id: 'b1' }] }));
    expect(await applyCrmResults(admin as never)).toEqual({ applied: 1, posted: 0 });
    expect(admin.ops.filter((o) => o.op === 'update')).toHaveLength(1);
  });

  it('결과 함수가 없거나(049 전) 꺼져 있으면 null', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await applyCrmResults(fakeAdmin(() => ({ error: { code: 'PGRST202' } })) as never)).toBeNull();
    expect(warn).toHaveBeenCalledWith('[crm results] pending read failed:', 'PGRST202');
    process.env.CRM_INBOX = '';
    expect(await applyCrmResults(fakeAdmin(() => ({})) as never)).toBeNull();
  });
});

describe('crmResultChanged', () => {
  const base = { state: 'held', visit_at: 'a', hold_until: 'h', prev_state: 'held', prev_visit_at: 'a', prev_hold_until: 'h' };
  it('상태 · 예약 일시 · (가예약이면) 기한이 바뀌었을 때만', () => {
    expect(crmResultChanged(base)).toBe(false);
    expect(crmResultChanged({ ...base, state: 'confirmed' })).toBe(true);
    expect(crmResultChanged({ ...base, visit_at: 'b' })).toBe(true);
    expect(crmResultChanged({ ...base, hold_until: 'h2' })).toBe(true);
    expect(crmResultChanged({ ...base, state: 'confirmed', prev_state: 'confirmed', hold_until: null })).toBe(false);
  });
});

describe('광고 수신 동의 칸', () => {
  it('참이면 서버가 받은 시각, 거짓이면 시각 없이, 보내지 않았으면 적지 않는다', () => {
    const now = new Date('2026-12-02T01:02:03Z');
    expect(adConsentColumns(true, now)).toEqual({ ad_consent: true, ad_consent_at: '2026-12-02T01:02:03.000Z' });
    expect(adConsentColumns(false, now)).toEqual({ ad_consent: false, ad_consent_at: null });
    expect(adConsentColumns(undefined, now)).toEqual({});
    expect(adConsentColumns('true', now)).toEqual({});
  });

  it('새 칸이 아직 없는 DB 의 오류만 다시 저장할 까닭이다', () => {
    expect(isMissingColumnError({ code: 'PGRST204' })).toBe(true);
    expect(isMissingColumnError({ code: '42703' })).toBe(true);
    expect(isMissingColumnError({ code: '23505' })).toBe(false);
    expect(isMissingColumnError(null)).toBe(false);
  });
});

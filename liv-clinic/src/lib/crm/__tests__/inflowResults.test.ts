import { describe, it, expect, beforeEach, afterEach } from 'vitest';

// 상담 신청의 CRM 결과 → 유입 통계(inflow_leads) — 리브 CRM 7번 묶음. 예약 · 내원 · 노쇼 · 취소만 옮긴다(결제는 옮기지 않는다, 2026-12-02 사용자 결정).

import { fakeAdmin, hasFilter, hasFilterOp, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import { applyConsultationResults, inflowPatchFromCrm, type PendingLeadResult } from '../inflowResults';

const BASE: PendingLeadResult = {
  lead_id: 'l1',
  state: 'waiting',
  visit_at: null,
  updated_at: '2026-12-02T16:30:00+00:00', // 한국 날짜 12/3
  prev_state: null,
  prev_updated_at: null,
  reserved: false,
  reserved_date: null,
  visited: false,
  visited_date: null,
  outcome: null,
};

beforeEach(() => {
  process.env.CRM_INBOX = 'on';
});
afterEach(() => {
  delete process.env.CRM_INBOX;
});

describe('inflowPatchFromCrm — 옮기는 규칙', () => {
  it('처음 받은 대기는 직원이 적어 둔 값을 건드리지 않고 CRM 결과만 적어 둔다', () => {
    expect(inflowPatchFromCrm({ ...BASE, reserved: true, reserved_date: '2026-12-01' })).toEqual({ crm_state: 'waiting', crm_visit_at: null, crm_updated_at: BASE.updated_at });
  });

  it('가예약 · 확정이면 예약됨, 예약일은 처음 예약으로 바뀐 날(한국 날짜)이고 그 뒤로는 그대로 둔다', () => {
    const held = inflowPatchFromCrm({ ...BASE, state: 'held', visit_at: '2026-12-05 14:00', prev_state: 'waiting', prev_updated_at: '2026-12-02T01:00:00Z' });
    expect(held).toEqual({
      crm_state: 'held', crm_visit_at: '2026-12-05 14:00', crm_updated_at: BASE.updated_at,
      reserved: true, reserved_date: '2026-12-03', visited: false, visited_date: null, outcome: null,
    });
    const confirmed = inflowPatchFromCrm({ ...BASE, state: 'confirmed', visit_at: '2026-12-05 15:00', updated_at: '2026-12-04T01:00:00Z', prev_state: 'held', reserved: true, reserved_date: '2026-12-03' });
    expect(confirmed).toMatchObject({ reserved: true, reserved_date: '2026-12-03', outcome: null });
  });

  it('이용완료면 내원(내원일은 예약 일시의 날짜), 노쇼면 outcome no_show, 취소면 cancelled', () => {
    expect(inflowPatchFromCrm({ ...BASE, state: 'visited', visit_at: '2026-12-05 14:00', prev_state: 'confirmed', reserved: true, reserved_date: '2026-12-03' }))
      .toMatchObject({ reserved: true, reserved_date: '2026-12-03', visited: true, visited_date: '2026-12-05', outcome: null });
    expect(inflowPatchFromCrm({ ...BASE, state: 'no_show', visit_at: '2026-12-05 14:00', prev_state: 'confirmed', reserved: true, reserved_date: '2026-12-03', visited: true, visited_date: '2026-12-05' }))
      .toMatchObject({ reserved: true, visited: false, visited_date: null, outcome: 'no_show' });
    const canceled = inflowPatchFromCrm({ ...BASE, state: 'canceled', prev_state: 'confirmed', reserved: true, reserved_date: '2026-12-03' })!;
    expect(canceled).toMatchObject({ visited: false, visited_date: null, outcome: 'cancelled' });
    expect('reserved' in canceled).toBe(false); // 예약했다가 취소한 것은 예약 전환으로 남는다
  });

  it('예약했다가 풀려 다시 대기가 되면 예약 · 내원 · 결과를 비운다. 결제 칸은 어느 경우에도 건드리지 않는다', () => {
    const back = inflowPatchFromCrm({ ...BASE, state: 'waiting', prev_state: 'held', reserved: true, reserved_date: '2026-12-03' })!;
    expect(back).toMatchObject({ reserved: false, reserved_date: null, visited: false, visited_date: null, outcome: null });
    for (const state of ['waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled']) {
      const p = inflowPatchFromCrm({ ...BASE, state, prev_state: 'waiting', visit_at: '2026-12-05 14:00' })!;
      expect(Object.keys(p).some((k) => k.startsWith('paid')), state).toBe(false);
    }
    expect(inflowPatchFromCrm({ ...BASE, state: 'unknown' })).toBeNull();
  });
});

describe('applyConsultationResults — 운영 작업', () => {
  it('아직 옮기지 않은 결과를 조건부로 옮긴다(겹쳐 돌아도 한 번만)', async () => {
    const admin = fakeAdmin((op: FakeOp) => {
      if (op.op === 'rpc') return { data: [{ ...BASE, state: 'held', visit_at: '2026-12-05 14:00' }, { ...BASE, lead_id: 'l2', state: 'visited', visit_at: '2026-12-05 10:00', prev_state: 'confirmed', prev_updated_at: '2026-12-01T00:00:00Z' }] };
      if (op.op === 'update') return { data: hasFilter(op, 'id', 'l2') ? [] : [{ id: 'l1' }] };
      return {};
    });
    expect(await applyConsultationResults(admin as never)).toEqual({ applied: 1 });
    const [rpc, first, second] = admin.ops;
    expect(rpc).toMatchObject({ op: 'rpc', table: 'crm_consultation_results_pending', payload: { p_limit: 100 } });
    expect(first.table).toBe('inflow_leads');
    expect(hasFilter(first, 'id', 'l1') && hasFilterOp(first, 'crm_updated_at', 'is')).toBe(true);
    expect(hasFilter(second, 'crm_updated_at', '2026-12-01T00:00:00Z')).toBe(true);
  });

  it('스위치가 꺼져 있으면 하지 않는다', async () => {
    delete process.env.CRM_INBOX;
    const admin = fakeAdmin(() => ({}));
    expect(await applyConsultationResults(admin as never)).toBeNull();
    expect(admin.ops).toHaveLength(0);
  });
});

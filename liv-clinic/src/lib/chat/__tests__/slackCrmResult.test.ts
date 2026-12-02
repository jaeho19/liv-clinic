import { describe, it, expect } from 'vitest';
import { adminBookingLine, adminCrmResultOf } from '../adminBooking';
import { EMPTY_BOOKING } from '../ai/booking';
import { BAR_COLOR, styledCrmResult } from '../slackLook';
import { buildCrmResultText, crmResultHeadline, crmResultShortKo, crmWhenKo } from '../slackText';

// 리브 CRM 의 결과를 손님 방에 알리는 문구 (049 · 리브 CRM docs/crm-inbox.md §2)

describe('crmWhenKo', () => {
  it("'YYYY-MM-DD HH:MM' → 12/5(토) 14:00, 틀린 꼴 · 없는 날짜는 null", () => {
    expect(crmWhenKo('2026-12-05 14:00')).toBe('12/5(토) 14:00');
    expect(crmWhenKo('2026-02-30 10:00')).toBeNull();
    expect(crmWhenKo('2026-12-05T14:00')).toBeNull();
    expect(crmWhenKo(null)).toBeNull();
  });
});

describe('crmResultHeadline', () => {
  const at = { visitAt: '2026-12-05 14:00', holdUntil: '2026-12-04 10:00' };
  it('상태마다 한 줄', () => {
    expect(crmResultHeadline({ state: 'waiting', prevState: null, visitAt: null, holdUntil: null })).toBe('🏥 *CRM 통합예약관리에 들어갔습니다* · 대기');
    expect(crmResultHeadline({ state: 'held', prevState: 'waiting', ...at })).toBe(
      '🏥 *CRM · 가예약을 잡았습니다* · 12/5(토) 14:00 · 12/4(금) 10:00까지 확정하지 않으면 풀림'
    );
    expect(crmResultHeadline({ state: 'confirmed', prevState: 'held', ...at, holdUntil: null })).toBe(
      '✅ *CRM · 예약 확정* · 12/5(토) 14:00 · 손님에게 확정을 알려 주세요'
    );
    expect(crmResultHeadline({ state: 'waiting', prevState: 'held', visitAt: null, holdUntil: null })).toBe(
      '🏥 *CRM · 가예약이 풀렸습니다* · 기한 안에 확정하지 않아 다시 대기'
    );
    expect(crmResultHeadline({ state: 'waiting', prevState: 'canceled', visitAt: null, holdUntil: null })).toBe('🏥 *CRM · 다시 대기*');
    expect(crmResultHeadline({ state: 'visited', prevState: 'confirmed', ...at })).toBe('🏥 *CRM · 내원* · 12/5(토) 14:00');
    expect(crmResultHeadline({ state: 'no_show', prevState: 'confirmed', ...at })).toBe('🏥 *CRM · 노쇼* · 12/5(토) 14:00');
    expect(crmResultHeadline({ state: 'canceled', prevState: 'held', visitAt: null, holdUntil: null })).toBe('🏥 *CRM · 예약 취소*');
  });

  it('글자만 문구도 같은 한 줄이고, 막대는 가예약 · 확정만 파랑, 멘션은 없다', () => {
    const held = { state: 'held' as const, prevState: null, ...at };
    expect(buildCrmResultText(held)).toBe(crmResultHeadline(held));
    const s = styledCrmResult(held);
    expect(s.text).toBe('');
    expect(s.attachments?.[0].color).toBe(BAR_COLOR.booking);
    expect(styledCrmResult({ state: 'canceled', prevState: 'held', visitAt: null, holdUntil: null }).attachments?.[0].color).toBe(BAR_COLOR.info);
  });
});

describe('관리자 채팅 화면의 가예약 줄', () => {
  const booking = {
    status: 'requested' as const,
    requestedAt: null,
    fields: { ...EMPTY_BOOKING, date: '2026-12-05', time: '14:00' },
  };

  it('CRM 결과가 있으면 끝에 붙인다', () => {
    expect(adminBookingLine(booking, null, adminCrmResultOf({ crm_state: 'confirmed', crm_visit_at: '2026-12-05 14:00' }))).toBe(
      '🗓 가예약 · 12/5(토) 14:00 · CRM: 예약 확정 12/5(토) 14:00'
    );
    expect(adminBookingLine(booking, null, adminCrmResultOf({ crm_state: 'waiting', crm_visit_at: null }))).toBe('🗓 가예약 · 12/5(토) 14:00 · CRM: 대기');
    expect(adminBookingLine(booking, null, null)).toBe('🗓 가예약 · 12/5(토) 14:00');
  });

  it('모르는 상태 · 빈 행은 없는 것으로', () => {
    expect(adminCrmResultOf({ crm_state: 'odd', crm_visit_at: null })).toBeNull();
    expect(adminCrmResultOf(null)).toBeNull();
    expect(crmResultShortKo({ state: 'canceled', visitAt: '2026-12-05 14:00' })).toBe('CRM: 취소');
  });
});

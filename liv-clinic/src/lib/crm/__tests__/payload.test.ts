import { describe, it, expect } from 'vitest';
import {
  buildChatBookingItem,
  buildConsultationItem,
  consultationFormLabel,
  inflowCategoryFromUtm,
  slackLinkFor,
  type ChatBookingRow,
  type ChatSessionRow,
  type ConsultationRow,
} from '../payload';

// 전달함 약속: 리브 CRM 저장소 docs/crm-inbox.md §1. CRM 쪽 검사(server/src/inbox.ts OPTIONAL)와 같은 모양을 낸다.

const BOOKING: ChatBookingRow = {
  id: '6f1e2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b',
  status: 'requested',
  visit_date: '2026-12-05',
  visit_time: '14:00',
  time_note: null,
  treatment: 'Thermage FLX 600',
  treatment_ko: '써마지 FLX 600샷',
  party_size: 2,
  visitor_name: 'Emma',
  contact_channel: 'whatsapp',
  contact_handle: '+65 9123 4567',
  arrival_date: '2026-12-03',
  departure_date: '2026-12-09',
  requested_at: '2026-12-02T03:04:05.678+00:00',
  benefit: 'full',
  created_at: '2026-12-02T03:00:00+00:00',
};

const SESSION: ChatSessionRow = {
  id: '11111111-2222-3333-4444-555555555555',
  visitor_locale: 'en',
  visitor_name: 'Emma W',
  visitor_email: 'emma@example.com',
  visitor_messenger_channel: null,
  visitor_messenger_handle: null,
  slack_mode: 'room',
  slack_channel_id: 'C0ABCDEF12',
  slack_thread_ts: null,
  ad_consent: true,
  ad_consent_at: '2026-12-02T02:59:00+00:00',
};

const SLACK = { base: 'https://livps.slack.com', legacyChannelId: 'C0FEED0001' };

describe('buildChatBookingItem — 채팅 가예약', () => {
  it('요청됨 가예약을 약속의 칸으로 옮긴다', () => {
    const item = buildChatBookingItem(BOOKING, SESSION, SLACK)!;
    expect(item.kind).toBe('chat_booking');
    expect(item.external_id).toBe(BOOKING.id);
    expect(item.payload).toEqual({
      name: 'Emma',
      applied_at: '2026-12-02T03:04:05.678Z',
      wish_date: '2026-12-05',
      wish_time: '14:00',
      treatment: '써마지 FLX 600샷',
      party_size: 2,
      language: 'en',
      messenger: 'whatsapp',
      messenger_id: '+65 9123 4567',
      phone: '+65 9123 4567',
      email: 'emma@example.com',
      arrival_date: '2026-12-03',
      departure_date: '2026-12-09',
      benefit: '5% + 피부관리 또는 수액 1회(그날 결제 30만 원 이상 · 방문한 날 선택)',
      slack_url: 'https://livps.slack.com/archives/C0ABCDEF12',
      ad_consent: true,
      ad_consent_at: '2026-12-02T02:59:00.000Z',
    });
  });

  it('같은 행이면 언제 만들어도 같은 내용이다(전달함이 같은 내용을 두 번 넣지 않게)', () => {
    const a = JSON.stringify(buildChatBookingItem(BOOKING, SESSION, SLACK));
    const b = JSON.stringify(buildChatBookingItem({ ...BOOKING }, { ...SESSION }, { ...SLACK }));
    expect(a).toBe(b);
    // 빈 칸은 키째 뺀다
    expect(a).not.toContain('null');
    expect(a).not.toContain('time_note');
  });

  it('아직 차지 않은 가예약 · 모양이 틀린 번호는 넣지 않는다', () => {
    expect(buildChatBookingItem({ ...BOOKING, status: 'collecting' }, SESSION, SLACK)).toBeNull();
    expect(buildChatBookingItem({ ...BOOKING, id: 'bad id!' }, SESSION, SLACK)).toBeNull();
  });

  it('이름이 없으면 대화의 이름, 그것도 없으면 언어로 부른다', () => {
    expect(buildChatBookingItem({ ...BOOKING, visitor_name: null }, SESSION, SLACK)!.payload.name).toBe('Emma W');
    expect(buildChatBookingItem({ ...BOOKING, visitor_name: '  ' }, { ...SESSION, visitor_name: null, visitor_locale: 'ja' }, SLACK)!.payload.name).toBe('일본어 손님');
  });

  it('가예약에 연락처가 없으면 대화의 메신저(없으면 이메일)를 쓴다. 전화번호 칸은 WhatsApp 번호만', () => {
    const wechat = buildChatBookingItem(
      { ...BOOKING, contact_channel: null, contact_handle: null },
      { ...SESSION, visitor_messenger_channel: 'wechat', visitor_messenger_handle: 'emma_wx' },
      SLACK
    )!.payload;
    expect(wechat).toMatchObject({ messenger: 'wechat', messenger_id: 'emma_wx', email: 'emma@example.com' });
    expect(wechat.phone).toBeUndefined();

    const email = buildChatBookingItem({ ...BOOKING, contact_channel: null, contact_handle: null }, { ...SESSION, visitor_email: 'e@x.io' }, SLACK)!.payload;
    expect(email).toMatchObject({ messenger: 'email', messenger_id: 'e@x.io', email: 'e@x.io' });
  });

  it('시각이 없으면 시간 메모, 혜택 five 는 5%만, 동의를 묻지 않았으면 동의 칸이 없다', () => {
    const p = buildChatBookingItem(
      { ...BOOKING, visit_time: null, time_note: 'afternoon', benefit: 'five' },
      { ...SESSION, ad_consent: null, ad_consent_at: null },
      SLACK
    )!.payload;
    expect(p.wish_time).toBeUndefined();
    expect(p.time_note).toBe('afternoon');
    expect(p.benefit).toBe('5%만(첫방문 체험가만 안내함)');
    expect('ad_consent' in p).toBe(false);
  });

  it('동의하지 않음(false)은 시각 없이 보낸다', () => {
    const p = buildChatBookingItem(BOOKING, { ...SESSION, ad_consent: false, ad_consent_at: null }, SLACK)!.payload;
    expect(p.ad_consent).toBe(false);
    expect('ad_consent_at' in p).toBe(false);
  });
});

describe('slackLinkFor — 슬랙 방 링크', () => {
  it('방은 archives/<방>, 스레드는 archives/<채널>/p<ts>', () => {
    expect(slackLinkFor({ slack_mode: 'room', slack_channel_id: 'C0ABCDEF12', slack_thread_ts: null }, SLACK.base, null)).toBe(
      'https://livps.slack.com/archives/C0ABCDEF12'
    );
    expect(slackLinkFor({ slack_mode: 'thread', slack_channel_id: null, slack_thread_ts: '1764644405.123456' }, SLACK.base, 'C0FEED0001')).toBe(
      'https://livps.slack.com/archives/C0FEED0001/p1764644405123456'
    );
  });

  it('워크스페이스를 모르거나, 방이 없거나, slack.com 이 아닌 주소면 링크가 없다', () => {
    const room = { slack_mode: 'room', slack_channel_id: 'C0ABCDEF12', slack_thread_ts: null };
    expect(slackLinkFor(room, null, null)).toBeUndefined();
    expect(slackLinkFor({ slack_mode: null, slack_channel_id: null, slack_thread_ts: null }, SLACK.base, null)).toBeUndefined();
    expect(slackLinkFor(room, 'https://evil.example.com', null)).toBeUndefined();
    expect(slackLinkFor(room, 'http://livps.slack.com', null)).toBeUndefined();
    expect(slackLinkFor({ ...room, slack_channel_id: 'C0/../x' }, SLACK.base, null)).toBeUndefined();
  });
});

const CONSULT: ConsultationRow = {
  id: 'a7b8c9d0-1111-4222-8333-944455556666',
  name: '김리브',
  phone: '01012345678',
  email: 'liv@example.com',
  treatment_type: 'lifting',
  preferred_date: '2026-12-10',
  preferred_time: '15:00',
  message: 'Email: liv@example.com / Country: Korea',
  source: 'consultation-form',
  created_at: '2026-12-02T05:06:07+00:00',
  utm_source: 'instagram',
  utm_medium: 'social',
  utm_campaign: '2612_winter',
  utm_content: null,
  ad_consent: true,
  ad_consent_at: '2026-12-02T05:06:07+00:00',
  page_locale: 'ko',
};

describe('buildConsultationItem — 상담 신청 양식 세 가지', () => {
  it('상담 폼: 진료과목 키를 한국어로, 어느 양식인지 문의사항 첫 줄에, 광고 클릭 정보와 동의', () => {
    const item = buildConsultationItem(CONSULT)!;
    expect(item.kind).toBe('consultation');
    expect(item.payload).toEqual({
      name: '김리브',
      applied_at: '2026-12-02T05:06:07.000Z',
      wish_date: '2026-12-10',
      wish_time: '15:00',
      treatment: '리프팅',
      message: '[홈페이지 상담 폼]\nEmail: liv@example.com / Country: Korea',
      language: 'ko',
      phone: '01012345678',
      email: 'liv@example.com',
      inflow_category: 'instagram',
      utm: { source: 'instagram', medium: 'social', campaign: '2612_winter' },
      ad_consent: true,
      ad_consent_at: '2026-12-02T05:06:07.000Z',
    });
  });

  it('빠른 상담: 시술 칸 없이 이름 · 전화만. 문의 페이지: 날짜 꼴이 아닌 희망 일시는 시간 메모로', () => {
    const quick = buildConsultationItem({
      ...CONSULT,
      treatment_type: '빠른 상담',
      email: null,
      message: null,
      preferred_date: null,
      preferred_time: null,
      source: '/en/lifting',
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      ad_consent: null,
      ad_consent_at: null,
      page_locale: 'en',
    })!.payload;
    expect(quick).toEqual({ name: '김리브', applied_at: '2026-12-02T05:06:07.000Z', message: '[홈페이지 빠른 상담]', language: 'en', phone: '01012345678' });

    const contact = buildConsultationItem({ ...CONSULT, source: 'website', treatment_type: '울쎄라피 프라임', preferred_date: '', preferred_time: '오후 2시쯤', message: '' })!.payload;
    expect(contact.treatment).toBe('울쎄라피 프라임');
    expect(contact.wish_date).toBeUndefined();
    expect(contact.time_note).toBe('오후 2시쯤');
    expect(contact.message).toBe('[홈페이지 문의 페이지]');
  });

  it('틀린 전화 · 이메일 · 언어는 빼고, 이름이 없으면 넣지 않는다', () => {
    const p = buildConsultationItem({ ...CONSULT, phone: '전화 주세요', email: 'not-an-email', page_locale: 'KO_kr' })!.payload;
    expect(p.phone).toBeUndefined();
    expect(p.email).toBeUndefined();
    expect(p.language).toBeUndefined();
    expect(buildConsultationItem({ ...CONSULT, name: ' ' })).toBeNull();
  });

  it('양식 이름', () => {
    expect(consultationFormLabel('consultation-form')).toBe('홈페이지 상담 폼');
    expect(consultationFormLabel('website')).toBe('홈페이지 문의 페이지');
    expect(consultationFormLabel('quick-bar')).toBe('홈페이지 빠른 상담');
    expect(consultationFormLabel(null)).toBe('홈페이지 문의');
  });
});

describe('inflowCategoryFromUtm — 분명한 것만', () => {
  it('AI 답변에서 온 방문 · 인스타그램 · 유튜브', () => {
    expect(inflowCategoryFromUtm({ source: 'chatgpt.com', medium: null })).toBe('ai_search');
    expect(inflowCategoryFromUtm({ source: 'perplexity.ai', medium: 'ai_referral' })).toBe('ai_search');
    expect(inflowCategoryFromUtm({ source: 'IG', medium: 'social' })).toBe('instagram');
    expect(inflowCategoryFromUtm({ source: 'youtube', medium: null })).toBe('youtube');
  });

  it('그 밖(네이버 · 구글 광고, 홈페이지 자체)은 모른다 — CRM 에서 직원이 고른다', () => {
    expect(inflowCategoryFromUtm({ source: 'naver', medium: 'cpc' })).toBeUndefined();
    expect(inflowCategoryFromUtm({ source: 'google', medium: 'cpc' })).toBeUndefined();
    expect(inflowCategoryFromUtm({ source: null, medium: null })).toBeUndefined();
  });
});

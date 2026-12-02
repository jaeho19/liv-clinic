import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// 접수 양식(/checkin, 리브 CRM 7번 묶음): 확인 규칙, 전달함 한 줄, 지우기, API(/api/checkin), 문구 11개 언어.

const h = vi.hoisted(() => ({ admin: null as unknown }));
vi.mock('@/lib/chat/db', () => ({ createChatAdminClient: () => h.admin }));

import { NextRequest } from 'next/server';
import { fakeAdmin, hasFilter, hasFilterOp, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import { buildIntakeItem, intakeRateLimited, parseIntake, purgeIntake, _resetIntakeRateLimitForTesting } from '../intake';
import { CHECKIN_COPY, CHECKIN_LANGUAGE_NAMES } from '../checkinCopy';
import { INTAKE_CHOICES_FOREIGN, INTAKE_CHOICES_KO, INTAKE_NOTE_CHOICES, intakeChoicesFor } from '../intakeChoices';
import { LOCALES } from '@/i18n/routing';
import { GET, POST } from '@/app/api/checkin/route';

const NOW = new Date('2026-12-02T03:00:00Z'); // 한국 시각 12:00
const KO = {
  name: ' 홍길동 ', phone: '010-1234-5678', email: '', birthDate: '1990-03-15', gender: 'F', locale: 'ko', choice: 'naver_place', note: '', adConsent: true, agreePrivacy: true,
};
const EN = {
  name: 'Anna Lee', phone: '', email: 'anna@example.com', birthDate: '2001-07-09', gender: 'F', locale: 'en', messenger: 'whatsapp', messengerId: '+1 555 0100',
  choice: 'referral', note: '  Mina   Park ', adConsent: false, agreePrivacy: true,
};
const err = (raw: unknown) => {
  const r = parseIntake(raw, NOW);
  return r.ok ? null : r.error;
};

beforeEach(() => {
  vi.clearAllMocks();
  _resetIntakeRateLimitForTesting();
  process.env.CRM_INBOX = 'on';
});
afterEach(() => {
  delete process.env.CRM_INBOX;
});

describe('parseIntake — 화면이 보낸 내용 확인', () => {
  it('한국어 화면은 휴대전화가 꼭 있어야 하고, 외국어 화면은 전화 · 이메일 · 메신저 가운데 하나면 된다', () => {
    expect(err(KO)).toBeNull();
    expect(err({ ...KO, phone: '' })).toBe('phone');
    expect(err({ ...KO, phone: '02-123' })).toBe('phone');
    expect(err(EN)).toBeNull();
    expect(err({ ...EN, email: '', messengerId: '' })).toBe('contact');
    expect(err({ ...EN, email: '', messenger: '', messengerId: 'abc' })).toBe('contact'); // 메신저 종류 없이 아이디만은 연락처가 아니다
    expect(err({ ...EN, email: 'not-mail' })).toBe('email');
  });

  it('이름 · 생년월일(1900년 이후, 오늘까지, 있는 날짜) · 성별 · 개인정보 동의는 꼭 있어야 한다', () => {
    expect(err({ ...KO, name: '   ' })).toBe('name');
    expect(err({ ...KO, name: '가'.repeat(61) })).toBe('name');
    expect(err({ ...KO, birthDate: '1990-02-30' })).toBe('birth');
    expect(err({ ...KO, birthDate: '1899-12-31' })).toBe('birth');
    expect(err({ ...KO, birthDate: '2026-12-03' })).toBe('birth');
    expect(err({ ...KO, birthDate: '2026-12-02' })).toBeNull();
    expect(err({ ...KO, gender: 'X' })).toBe('gender');
    expect(err({ ...KO, agreePrivacy: false })).toBe('privacy');
    expect(err({ ...KO, locale: 'de' })).toBe('bad');
  });

  it('처음 알게 된 곳은 그 언어 화면의 보기 하나만 받는다(한국어판 · 외국어판 보기가 다르다)', () => {
    expect(err({ ...KO, choice: '' })).toBe('inflow');
    expect(err({ ...KO, choice: 'tiktok' })).toBe('inflow'); // 외국어판에만 있는 보기
    expect(err({ ...EN, choice: 'naver_place' })).toBe('inflow'); // 한국어판에만 있는 보기
    expect(err({ ...EN, choice: 'xiaohongshu' })).toBeNull();
  });

  it('덧붙이는 글은 지인 소개 · 대행사 · 기타일 때만 남기고, 광고 수신은 고르지 않으면 null', () => {
    const en = parseIntake(EN, NOW);
    expect(en.ok && en.input.note).toBe('Mina Park');
    const ko = parseIntake({ ...KO, note: '무시됨' }, NOW);
    expect(ko.ok && ko.input.note).toBeNull();
    const none = parseIntake({ ...KO, adConsent: null }, NOW);
    expect(none.ok && none.input.adConsent).toBeNull();
    const bot = parseIntake({ ...KO, website: 'http://spam' }, NOW);
    expect(bot.ok && bot.bot).toBe(true);
  });
});

describe('buildIntakeItem — 전달함 한 줄(kind intake)', () => {
  it('약속의 칸만 넣고 빈 칸은 키째 뺀다. 동의 시각과 개인정보 동의 시각은 받은 시각', () => {
    const p = parseIntake(KO, NOW);
    if (!p.ok) throw new Error('parse');
    const item = buildIntakeItem(p.input, 'u-1', NOW);
    expect(item).toEqual({
      kind: 'intake',
      external_id: 'u-1',
      payload: {
        name: '홍길동', applied_at: NOW.toISOString(), phone: '010-1234-5678', birth_date: '1990-03-15', gender: 'F', language: 'ko',
        inflow_choice: 'naver_place', ad_consent: true, ad_consent_at: NOW.toISOString(), privacy_at: NOW.toISOString(),
      },
    });
    const e = parseIntake(EN, NOW);
    if (!e.ok) throw new Error('parse');
    expect(buildIntakeItem(e.input, 'u-2', NOW).payload).toEqual({
      name: 'Anna Lee', applied_at: NOW.toISOString(), email: 'anna@example.com', birth_date: '2001-07-09', gender: 'F', language: 'en',
      messenger: 'whatsapp', messenger_id: '+1 555 0100', inflow_choice: 'referral', inflow_note: 'Mina Park', ad_consent: false, ad_consent_at: NOW.toISOString(), privacy_at: NOW.toISOString(),
    });
  });
});

describe('purgeIntake — 병원 밖 DB 에 오래 두지 않는다', () => {
  it('가져간 지 하루, 가져가지 않은 채 사흘 지난 접수 양식 줄만 지운다', async () => {
    const admin = fakeAdmin((op: FakeOp) => (op.op === 'delete' ? { data: [{ id: 1 }] } : {}));
    expect(await purgeIntake(admin as never, NOW)).toBe(2);
    const [a, b] = admin.ops;
    expect(a.op).toBe('delete');
    expect(hasFilter(a, 'kind', 'intake') && hasFilter(a, 'delivered_at', '2026-12-01T03:00:00.000Z') && hasFilterOp(a, 'delivered_at', 'lt')).toBe(true);
    expect(hasFilter(b, 'kind', 'intake') && hasFilterOp(b, 'delivered_at', 'is') && hasFilter(b, 'created_at', '2026-11-29T03:00:00.000Z')).toBe(true);
  });
  it('실패해도 throw 하지 않는다', async () => {
    const admin = fakeAdmin(() => ({ error: { code: '42501' } }));
    expect(await purgeIntake(admin as never, NOW)).toBeNull();
  });
});

describe('같은 곳에서 너무 많이', () => {
  it('한 시간에 60번까지만 받는다', () => {
    for (let i = 0; i < 60; i++) expect(intakeRateLimited('1.2.3.4', 1_000 + i)).toBe(false);
    expect(intakeRateLimited('1.2.3.4', 2_000)).toBe(true);
    expect(intakeRateLimited('5.6.7.8', 2_000)).toBe(false);
    expect(intakeRateLimited('1.2.3.4', 3_700_000)).toBe(false);
  });
});

describe('/api/checkin', () => {
  const req = (body: unknown) => new NextRequest('https://liv-clinic.net/api/checkin', { method: 'POST', headers: { 'content-type': 'application/json', 'x-nf-client-connection-ip': '9.9.9.9' }, body: JSON.stringify(body) });
  const db = () => fakeAdmin((op: FakeOp) => (op.op === 'rpc' ? { data: 1 } : {}));

  it('GET 은 스위치(CRM_INBOX)를 알려 준다', async () => {
    expect(await (await GET()).json()).toEqual({ enabled: true });
    delete process.env.CRM_INBOX;
    expect(await (await GET()).json()).toEqual({ enabled: false });
  });

  it('스위치가 꺼져 있으면 받지 않는다(503)', async () => {
    delete process.env.CRM_INBOX;
    h.admin = db();
    const r = await POST(req(KO));
    expect(r.status).toBe(503);
    expect((h.admin as ReturnType<typeof db>).ops).toHaveLength(0);
  });

  it('맞으면 전달함에 넣고(crm_inbox_put, kind intake) 201', async () => {
    h.admin = db();
    const r = await POST(req(KO));
    expect(r.status).toBe(201);
    const [op] = (h.admin as ReturnType<typeof db>).ops;
    expect(op).toMatchObject({ op: 'rpc', table: 'crm_inbox_put' });
    const items = (op.payload as { p_items: { kind: string; external_id: string; payload: Record<string, unknown> }[] }).p_items;
    expect(items).toHaveLength(1);
    expect(items[0].kind).toBe('intake');
    expect(items[0].external_id).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(items[0].payload).toMatchObject({ name: '홍길동', inflow_choice: 'naver_place', ad_consent: true });
  });

  it('틀린 칸은 400 과 그 칸, 자동 입력 칸이 채워져 있으면 넣지 않고 201, 전달함 실패는 500', async () => {
    h.admin = db();
    const bad = await POST(req({ ...KO, birthDate: '1990-13-01' }));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: 'birth' });
    const bot = await POST(req({ ...KO, website: 'x' }));
    expect(bot.status).toBe(201);
    expect((h.admin as ReturnType<typeof db>).ops).toHaveLength(0);
    h.admin = fakeAdmin(() => ({ error: { code: '500' } }));
    expect((await POST(req(KO))).status).toBe(500);
  });
});

describe('접수 양식 문구(checkinCopy.ts)', () => {
  it('11개 언어 모두 같은 키이고, 그 언어 화면의 보기와 덧붙이는 글의 문구가 빠지지 않았다', () => {
    const keys = (o: unknown, prefix = ''): string[] =>
      o && typeof o === 'object' ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => (k === 'choices' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`))) : [prefix];
    const base = keys(CHECKIN_COPY.ko).sort();
    for (const l of LOCALES) {
      expect(CHECKIN_COPY[l], l).toBeDefined();
      expect(keys(CHECKIN_COPY[l]).sort(), l).toEqual(base);
      expect(CHECKIN_LANGUAGE_NAMES[l], l).toBeTruthy();
      for (const c of intakeChoicesFor(l)) expect(CHECKIN_COPY[l].inflow.choices[c], `${l}:${c}`).toBeTruthy();
      expect(CHECKIN_COPY[l].done.reset, l).toContain('{n}');
    }
    expect(intakeChoicesFor('ko')).toBe(INTAKE_CHOICES_KO);
    expect(intakeChoicesFor('vi')).toBe(INTAKE_CHOICES_FOREIGN);
    // 덧붙이는 글은 지인 소개 · 대행사 · 기타
    expect([...INTAKE_NOTE_CHOICES]).toEqual(['referral', 'agency', 'etc']);
  });
});

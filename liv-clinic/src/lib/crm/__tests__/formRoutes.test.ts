import { describe, it, expect, vi, beforeEach } from 'vitest';

// 상담 신청 양식 세 가지와 채팅 시작 — 광고 수신 동의(선택)와 페이지 언어를 저장하고, 049 전의 DB 에서는 새 칸을 빼고 다시 저장한다.
// 저장한 뒤에는 리브 CRM 전달함에 넣는다(after, CRM_INBOX=on 일 때만 — 스위치는 syncConsultationToCrm 안에서 본다).

const h = vi.hoisted(() => ({ admin: null as unknown, after: [] as Array<() => unknown> }));

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: (cb: () => unknown) => {
    h.after.push(cb);
  },
}));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => h.admin }));
vi.mock('@/lib/chat/db', () => ({ createChatAdminClient: () => h.admin }));
vi.mock('@/lib/inflow/consultationImport', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/inflow/consultationImport')>()),
  importConsultationToInflow: vi.fn(),
}));
vi.mock('@/lib/crm/inbox', () => ({ syncConsultationToCrm: vi.fn() }));
vi.mock('@/lib/chat/broadcast', () => ({ broadcastToSession: vi.fn() }));
vi.mock('@/lib/chat/rateLimit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/chat/rateLimit')>()),
  checkIpSessionDailyLimit: () => ({ allowed: true }),
}));

import { NextRequest } from 'next/server';
import { fakeAdmin, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import { syncConsultationToCrm } from '@/lib/crm/inbox';
import { POST as consultationPOST } from '@/app/api/consultation/route';
import { POST as contactPOST } from '@/app/api/contact/route';
import { POST as quickPOST } from '@/app/api/quick-consult/route';
import { POST as chatSessionPOST } from '@/app/api/chat/sessions/route';

const req = (path: string, body: unknown, referer = 'https://liv-clinic.net/ja/lifting') =>
  new NextRequest(`https://liv-clinic.net${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', referer },
    body: JSON.stringify(body),
  });

/** insert 를 받으면 저장된 행을 돌려준다. missingColumns 가 참이면 049 의 칸이 든 insert 를 PGRST204 로 거절한다(049 전의 DB) */
function db(opts: { missingColumns?: boolean } = {}) {
  return fakeAdmin((op: FakeOp) => {
    if (op.op !== 'insert') return { data: null };
    const row = op.payload as Record<string, unknown>;
    if (opts.missingColumns && ('ad_consent' in row || 'page_locale' in row)) return { error: { code: 'PGRST204', message: 'column not found' } };
    return { data: { id: op.table === 'chat_sessions' ? 'sess-1' : 'c-1', created_at: '2026-12-02T05:00:00Z', session_token: 't', visitor_locale: 'en', status: 'open' } };
  });
}
const inserts = (a: ReturnType<typeof fakeAdmin>, table: string) =>
  a.ops.filter((o) => o.op === 'insert' && o.table === table).map((o) => o.payload as Record<string, unknown>);

beforeEach(() => {
  vi.clearAllMocks();
  h.after = [];
});

describe('상담 폼 /api/consultation', () => {
  const body = { name: '김리브', phone: '010-1234-5678', treatment: 'lifting', agreePrivacy: true, email: 'liv@example.com', country: 'Japan' };

  it('동의하면 동의와 서버 시각, 페이지 언어, 이메일 칸을 저장하고 전달함에 넣는다', async () => {
    const a = db();
    h.admin = a;
    const res = await consultationPOST(req('/api/consultation', { ...body, agreeMarketing: true }));
    expect(res.status).toBe(201);
    const [row] = inserts(a, 'consultation_requests');
    expect(row).toMatchObject({ ad_consent: true, page_locale: 'ja', email: 'liv@example.com', message: 'Email: liv@example.com / Country: Japan' });
    expect(typeof row.ad_consent_at).toBe('string');
    for (const cb of h.after) await cb();
    expect(syncConsultationToCrm).toHaveBeenCalledWith(a, 'c-1');
  });

  it('동의하지 않으면 false(시각 없음), 옛 화면(보내지 않음)은 칸을 적지 않는다', async () => {
    const a = db();
    h.admin = a;
    await consultationPOST(req('/api/consultation', { ...body, agreeMarketing: false }));
    await consultationPOST(req('/api/consultation', body));
    const [no, old] = inserts(a, 'consultation_requests');
    expect(no).toMatchObject({ ad_consent: false, ad_consent_at: null });
    expect('ad_consent' in old).toBe(false);
  });

  it('049 전의 DB: 새 칸을 빼고 한 번 더 저장해 신청을 잃지 않는다', async () => {
    const a = db({ missingColumns: true });
    h.admin = a;
    const res = await consultationPOST(req('/api/consultation', { ...body, agreeMarketing: true }));
    expect(res.status).toBe(201);
    const [first, second] = inserts(a, 'consultation_requests');
    expect(first).toHaveProperty('ad_consent', true);
    expect(second).not.toHaveProperty('ad_consent');
    expect(second).not.toHaveProperty('page_locale');
    expect(second).toMatchObject({ name: '김리브', phone: '01012345678' });
  });

  it('다른 저장 오류는 다시 하지 않고 500', async () => {
    const a = fakeAdmin(() => ({ error: { code: '23514' } }));
    h.admin = a;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await consultationPOST(req('/api/consultation', body));
    expect(res.status).toBe(500);
    expect(inserts(a, 'consultation_requests')).toHaveLength(1);
    expect(h.after).toHaveLength(0);
  });
});

describe('문의 페이지 /api/contact · 빠른 상담 /api/quick-consult', () => {
  it('문의 페이지: 동의와 페이지 언어', async () => {
    const a = db();
    h.admin = a;
    const res = await contactPOST(req('/api/contact', { name: '김리브', phone: '010-1234-5678', treatment: 'laser', agreeMarketing: true }, 'https://liv-clinic.net/ko/contact'));
    expect(res.status).toBe(200);
    expect(inserts(a, 'consultation_requests')[0]).toMatchObject({ ad_consent: true, page_locale: 'ko', source: 'website' });
    for (const cb of h.after) await cb();
    expect(syncConsultationToCrm).toHaveBeenCalledWith(a, 'c-1');
  });

  it('빠른 상담: 페이지 경로에서 언어, 049 전이면 다시 저장', async () => {
    const a = db({ missingColumns: true });
    h.admin = a;
    const res = await quickPOST(req('/api/quick-consult', { name: '김리브', phone: '010-1234-5678', agreePrivacy: true, agreeMarketing: false, source: '/zh-TW/lifting' }, ''));
    expect(res.status).toBe(201);
    const [first, second] = inserts(a, 'consultation_requests');
    expect(first).toMatchObject({ ad_consent: false, page_locale: 'zh-TW' });
    expect(second).not.toHaveProperty('ad_consent');
  });
});

describe('채팅 시작 /api/chat/sessions', () => {
  it('시작 칸의 동의를 대화에 적는다. 049 전이면 빼고 다시 만든다', async () => {
    const a = db();
    h.admin = a;
    const res = await chatSessionPOST(req('/api/chat/sessions', { visitorLocale: 'en', visitorName: 'Emma', adConsent: true }));
    expect(res.status).toBe(201);
    expect(inserts(a, 'chat_sessions')[0]).toMatchObject({ visitor_name: 'Emma', ad_consent: true });

    const b = db({ missingColumns: true });
    h.admin = b;
    const res2 = await chatSessionPOST(req('/api/chat/sessions', { visitorLocale: 'en', adConsent: false }));
    expect(res2.status).toBe(201);
    const [first, second] = inserts(b, 'chat_sessions');
    expect(first).toMatchObject({ ad_consent: false, ad_consent_at: null });
    expect(second).not.toHaveProperty('ad_consent');

    const c = db();
    h.admin = c;
    await chatSessionPOST(req('/api/chat/sessions', { visitorLocale: 'en' }));
    expect(inserts(c, 'chat_sessions')[0]).not.toHaveProperty('ad_consent');
  });
});

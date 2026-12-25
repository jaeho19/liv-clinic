import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// 저장에 실패하면 DB 오류의 details 에 저장하려던 줄이 그대로 들어온다("Failing row contains (…)").
// 손님이 쓴 글과 연락처가 서버 로그로 새지 않는지 후기 · 설문 · 채팅 · 문의 조회 · 상담 준비에서 본다.
// 상담 신청 양식 세 가지는 lib/crm/__tests__/formRoutes.test.ts 에 있다.

const h = vi.hoisted(() => ({ admin: null as unknown }));

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), after: () => {} }));
vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: () => h.admin }));
vi.mock('@/lib/supabase-server', () => ({ createServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u-1' } } }) } }) }));
vi.mock('@/lib/chat/db', () => ({ createChatAdminClient: () => h.admin }));
vi.mock('@/lib/chat/broadcast', () => ({ broadcastToSession: vi.fn() }));
vi.mock('@/lib/chat/translation', () => ({ translate: async () => ({ status: 'success', text: 'x', latencyMs: 1 }) }));
vi.mock('@/lib/chat/visitorMessageFollowups', () => ({ startEarlyFollowups: async () => null, settleEarlyFollowups: vi.fn(), runVisitorMessageFollowups: vi.fn() }));
vi.mock('@/lib/chat/slackStaff', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/chat/slackStaff')>();
  return { ...actual, loadStaffDirectory: async () => actual.parseStaffDirectory('U0AAA:직원', ''), resolveStaffLabel: async () => '직원' };
});

import { fakeAdmin, type FakeOp } from '@/lib/chat/__tests__/fakeAdmin';
import { relaySlackReplyToVisitor } from '@/lib/chat/slackRelay';
import { SURVEY_VERSION } from '@/lib/survey/questions';
import { POST as consultPrepPOST } from '@/app/api/consult-prep/route';
import { POST as lookupPOST } from '@/app/api/consultation/lookup/route';
import { POST as reviewPOST } from '@/app/api/reviews/route';
import { POST as surveyPOST } from '@/app/api/survey/route';
import { POST as messagePOST } from '@/app/api/chat/messages/route';
import { POST as sessionPOST } from '@/app/api/chat/sessions/route';
import { PATCH as sessionPATCH } from '@/app/api/chat/sessions/[id]/route';

const SECRET = '김리브 010-1234-5678';
const SESSION_ID = '7b0b6c1e-6f0e-4b8c-9d53-0d8f3a1c2b4d';
const failing = { error: { code: '23514', message: 'new row violates check', details: `Failing row contains (${SECRET})` } };

const send = (path: string, body: unknown, method = 'POST') =>
  new NextRequest(`https://liv-clinic.net${path}`, { method, body: typeof body === 'string' ? body : JSON.stringify(body) });

/** 고른 표와 작업만 실패하게 한다. 나머지는 열린(또는 닫힌) 대화 한 건을 돌려준다 */
const failOn = (table: string, op: FakeOp['op'], status = 'open') =>
  fakeAdmin((o) =>
    o.table === table && o.op === op
      ? failing
      : { data: { id: SESSION_ID, status, visitor_locale: 'en', slack_mode: 'room', slack_channel_id: 'C9', created_at: '2026-12-25T00:00:00Z' } },
  );

let logged: () => string;
beforeEach(() => {
  const calls: unknown[][] = [];
  const keep = (...args: unknown[]) => void calls.push(args);
  vi.spyOn(console, 'error').mockImplementation(keep);
  vi.spyOn(console, 'warn').mockImplementation(keep);
  logged = () => calls.map((args) => args.map((a) => (a instanceof Error ? a.message : JSON.stringify(a))).join(' ')).join('\n');
});
afterEach(() => {
  vi.restoreAllMocks();
});

const review = { locale: 'ko', author_name: '김리브', rating: 5, treatment_category: 'lifting', content: '친절하게 설명해 주셨어요', consent: true };
const survey = { locale: 'ko', version: SURVEY_VERSION, first_visit: true, treatments: ['consult_only'], ratings: {}, recommend: 5, comment: SECRET };
const message = { sessionToken: SESSION_ID, text: SECRET };
const patch = (action: string) => sessionPATCH(send(`/api/chat/sessions/${SESSION_ID}`, { action }, 'PATCH'), { params: Promise.resolve({ id: SESSION_ID }) });
const slackReply = () =>
  relaySlackReplyToVisitor({ channel: 'C9', slackTs: '1.1', threadTs: null, isTopLevel: true, isBroadcast: false, text: SECRET, slackUserId: 'U0AAA' });

describe('저장에 실패하면 오류 코드만 로그에 남긴다', () => {
  it.each<[string, ReturnType<typeof fakeAdmin>, () => Promise<unknown>]>([
    ['후기', failOn('reviews', 'insert'), () => reviewPOST(send('/api/reviews', review))],
    ['설문', failOn('survey_responses', 'insert'), () => surveyPOST(send('/api/survey', survey))],
    ['설문 답례품 번호', failOn('survey_gift_codes', 'insert'), () => surveyPOST(send('/api/survey', survey))],
    ['문의 조회', failOn('consultation_requests', 'select'), () => lookupPOST(send('/api/consultation/lookup', { phone: '010-1234-5678', password: 'pw' }))],
    ['채팅 시작', failOn('chat_sessions', 'insert'), () => sessionPOST(send('/api/chat/sessions', { visitorLocale: 'en', visitorName: '김리브' }))],
    ['채팅 시작 안내', failOn('chat_messages', 'insert'), () => sessionPOST(send('/api/chat/sessions', { visitorLocale: 'en', visitorName: '김리브' }))],
    ['손님 글', failOn('chat_messages', 'insert'), () => messagePOST(send('/api/chat/messages', message))],
    ['손님 글의 번역', failOn('chat_messages', 'update'), () => messagePOST(send('/api/chat/messages', message))],
    ['손님이 다시 온 대화', failOn('chat_sessions', 'update', 'closed'), () => messagePOST(send('/api/chat/messages', message))],
    ['대화 완료', failOn('chat_sessions', 'update'), () => patch('resolve')],
    ['대화 완료 취소', failOn('chat_sessions', 'update'), () => patch('unresolve')],
    ['대화 종료', failOn('chat_sessions', 'update'), () => patch('close')],
    ['대화 종료 안내', failOn('chat_messages', 'insert'), () => patch('close')],
    ['Slack 답글', failOn('chat_messages', 'insert'), slackReply],
    ['Slack 답글로 되살린 대화', failOn('chat_sessions', 'update', 'closed'), slackReply],
  ])('%s', async (_name, admin, run) => {
    h.admin = admin;
    await run();
    expect(logged()).toContain('23514');
    expect(logged()).not.toMatch(/김리브|010-?1234/);
  });
});

describe('형식이 깨진 요청은 400 으로 돌려주고 보낸 내용을 로그에 남기지 않는다', () => {
  it.each([
    ['후기', reviewPOST, '/api/reviews'],
    ['문의 조회', lookupPOST, '/api/consultation/lookup'],
    ['상담 준비', consultPrepPOST, '/api/consult-prep'],
  ] as const)('%s', async (_name, POST, path) => {
    h.admin = fakeAdmin(() => ({ data: [] }));
    const res = await POST(send(path, '{"name":김리브,"phone":"010-1234-5678"}'));
    expect(res.status).toBe(400);
    expect(logged()).not.toMatch(/김리브|010-?1234/);
  });
});

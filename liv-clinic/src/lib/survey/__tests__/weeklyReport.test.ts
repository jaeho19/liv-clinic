import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase-admin', () => ({ createAdminClient: vi.fn() }));
vi.mock('@/lib/mail/gmail', () => ({ isGmailConfigured: vi.fn(() => true), sendGmail: vi.fn() }));
vi.mock('@/lib/chat/ai/openai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/chat/ai/openai')>()),
  callChatAi: vi.fn(),
}));

import { callChatAi } from '@/lib/chat/ai/openai';
import { isGmailConfigured, sendGmail } from '@/lib/mail/gmail';
import { createAdminClient } from '@/lib/supabase-admin';
import type { SurveyResponseLike } from '../summary';
import { buildWeeklyFacts, factLines, renderWeeklyMail, reportRange, type WeeklyReading } from '../weeklyReport';
import { buildReadingMessages, parseReading } from '../weeklyReportAi';
import { reportRecipients, runWeeklyReport } from '../weeklyReportRunner';

const ADMIN_URL = 'https://example.com/admin/survey';
const RANGE = { from: '2026-12-28', to: '2027-01-03', baseFrom: '2026-11-30', baseTo: '2026-12-27' };
const GIFTS = { issued: 0, redeemed: 0 };

function response(over: Partial<SurveyResponseLike> = {}): SurveyResponseLike {
  return {
    created_at: '2026-12-29T03:00:00Z',
    locale: 'ko',
    first_visit: true,
    treatments: ['botox'],
    treatment_other: null,
    ratings: { desk_kind: 5, skin_kind: 5, skin_care: 5 },
    skipped_parts: [],
    recommend: 5,
    praise_staff: null,
    comment: null,
    ...over,
  };
}
const many = (n: number, over: Partial<SurveyResponseLike> = {}) => Array.from({ length: n }, () => response(over));
const reading = (over: Partial<WeeklyReading> = {}): WeeklyReading => ({ summary: '대체로 좋습니다.', issues: [], translations: {}, ...over });

describe('보고 기간', () => {
  it('월요일 오전 9시(서울) → 전날까지의 월~일요일과 그 앞 4주', () => {
    expect(reportRange(new Date('2027-01-04T00:00:00Z'))).toEqual(RANGE);
    expect(reportRange(new Date('2027-01-04T00:45:00Z'))).toEqual(RANGE);
  });

  it('주 중간이나 일요일에 불러도 이미 끝난 주만 고른다', () => {
    expect(reportRange(new Date('2027-01-07T03:00:00Z')).from).toBe('2026-12-28');
    expect(reportRange(new Date('2027-01-10T14:59:00Z')).from).toBe('2026-12-28'); // 서울 일요일 23:59
    expect(reportRange(new Date('2027-01-10T15:00:00Z')).from).toBe('2027-01-04'); // 서울 월요일 0시
  });
});

describe('특이사항 찾기', () => {
  it('3점 이하가 하나라도 있으면 싣고, 넘긴 파트의 점수는 보지 않는다', () => {
    const facts = buildWeeklyFacts(
      RANGE,
      [
        response({ ratings: { doctor_explain: 2, doctor_risk: 4 }, recommend: 4, comment: '(예시) 설명이 짧았어요' }),
        response({ ratings: { nurse_kind: 1 }, skipped_parts: ['nurse'] }),
        response({ recommend: 3 }),
      ],
      [],
      GIFTS,
    );
    expect(facts.lows.map((l) => l.items)).toEqual([['원장: 상태를 보고 쉽게 설명 2점'], ['종합 평가 3점']]);
    expect(facts.lows[0].comment?.text).toBe('(예시) 설명이 짧았어요');
  });

  it('파트 평균이 앞 4주보다 0.2점 넘게 낮고 5명 이상 답했을 때만 알린다', () => {
    const base = many(10);
    const dropped = (week: SurveyResponseLike[]) =>
      buildWeeklyFacts(RANGE, week, base, GIFTS).parts.filter((p) => p.dropped).map((p) => p.id);
    const four = { ratings: { desk_kind: 5, skin_kind: 4, skin_care: 4 } };
    expect(dropped([...many(4), ...many(1, four)])).toEqual(['skincare']); // 5.00 → 4.80, 딱 0.2
    expect(dropped([...many(5), ...many(1, four)])).toEqual([]); // 4.83
    expect(dropped(many(4, four))).toEqual([]); // 4명뿐
  });

  it('응답이 평소의 절반 이하로 줄면 알린다. 평소에도 적으면 따지지 않는다', () => {
    expect(buildWeeklyFacts(RANGE, many(5), many(40), GIFTS).countDropped).toBe(true);
    expect(buildWeeklyFacts(RANGE, many(6), many(40), GIFTS).countDropped).toBe(false);
    expect(buildWeeklyFacts(RANGE, many(1), many(12), GIFTS).countDropped).toBe(false);
  });
});

describe('메일 내용', () => {
  const original = '(예시) 주차 자리를\n미리   알려 주시면 좋을듯요 <b>&"';
  const facts = buildWeeklyFacts(
    RANGE,
    [
      response({ comment: original }),
      response({ comment: '친절합니다', praise_staff: '상담실장님, 설명이 친절했어요' }),
      response({ locale: 'zh', comment: '(例) 预约很方便' }),
    ],
    many(8),
    { issued: 3, redeemed: 1 },
  );

  it('손님이 쓴 글은 줄바꿈과 빈칸까지 그대로 싣고, 태그로 해석되지 않게 한다', () => {
    const mail = renderWeeklyMail(facts, reading({ issues: [{ key: 'c1', topic: '주차 안내' }] }), ADMIN_URL);
    expect(mail.subject).toBe('[리브성형외과] 주간 만족도 보고 (12/28~1/3)');
    expect(mail.text).toContain(original);
    expect(mail.html).toContain('(예시) 주차 자리를\n미리   알려 주시면 좋을듯요 &lt;b&gt;&amp;&quot;');
    expect(mail.html).toContain('white-space:pre-wrap');
    expect(mail.html).not.toContain('<b>');
    expect(mail.text).toContain('상담실장님, 설명이 친절했어요');
    expect(mail.text).not.toContain('친절합니다'); // 고르지 않은 의견은 관리자 페이지에서 본다
    expect(mail.text).toContain('답례품 번호 3건 발급, 「드림」 처리 1건');
  });

  it('제출 시각은 싣지 않는다(익명)', () => {
    const mail = renderWeeklyMail(facts, null, ADMIN_URL);
    expect(mail.html + mail.text).not.toMatch(/2026-12-29|12\/29|12:00/);
  });

  it('외국어 글은 원문 아래에 번역을 붙인다', () => {
    const mail = renderWeeklyMail(facts, reading({ issues: [{ key: 'c3', topic: '전반' }], translations: { c3: '(예시) 예약이 편했습니다' } }), ADMIN_URL);
    expect(mail.text).toContain('"(例) 预约很方便"\n  (번역) (예시) 예약이 편했습니다');
  });

  it('특이사항이 없으면 「없음」, AI 가 실패하면 해석 없이 의견 전체를 싣는다', () => {
    const calm = renderWeeklyMail(facts, reading(), ADMIN_URL);
    expect(calm.text).toMatch(/■ 특이사항\n없음/);
    expect(calm.text).toContain('■ 해석\n대체로 좋습니다.');
    const failed = renderWeeklyMail(facts, null, ADMIN_URL);
    expect(failed.text).not.toContain('■ 해석');
    for (const c of facts.comments) expect(failed.text).toContain(c.text);
  });

  it('낮은 점수에 실은 의견은 되풀이하지 않는다', () => {
    const low = buildWeeklyFacts(RANGE, [response({ recommend: 2, comment: '오래 기다렸어요' })], [], GIFTS);
    for (const r of [reading({ issues: [{ key: 'c1', topic: '대기' }] }), null]) {
      expect(renderWeeklyMail(low, r, ADMIN_URL).text.split('오래 기다렸어요')).toHaveLength(2);
    }
  });

  it('응답이 0건이어도 메일을 만든다', () => {
    const mail = renderWeeklyMail(buildWeeklyFacts(RANGE, [], many(8), GIFTS), null, ADMIN_URL);
    expect(mail.text).toContain('지난주에는 들어온 설문 응답이 없습니다.');
    expect(mail.text).toContain('8건');
  });
});

describe('AI 해석 읽기', () => {
  const facts = buildWeeklyFacts(RANGE, [response({ comment: '대기가 길었어요' }), response({ locale: 'en', comment: 'Great' })], many(8), GIFTS);
  const parse = (o: unknown) => parseReading(JSON.stringify(o), facts);

  it('의견에는 번호를 붙이고 제출 시각은 건네지 않는다', () => {
    const user = buildReadingMessages(facts)[1].content;
    expect(user).toContain('c1 (보톡스 / 종합 5점): 대기가 길었어요');
    expect(user).toContain('c2 [외국어]');
    expect(user).not.toContain('2026-12-29');
  });

  it('없는 번호, 되풀이한 번호, 번역이 필요 없는 글의 번역은 버린다', () => {
    expect(
      parse({
        summary: '응답 2건이 모두 좋습니다.',
        issues: [{ id: 'c1', topic: '대기 시간' }, { id: 'c1', topic: '또' }, { id: 'c9', topic: '없는 글' }, { id: 'c2' }, null],
        translations: [{ id: 'c2', ko: '아주 좋습니다' }, { id: 'c1', ko: '바꾼 글' }],
      }),
    ).toEqual({ summary: '응답 2건이 모두 좋습니다.', issues: [{ key: 'c1', topic: '대기 시간' }], translations: { c2: '아주 좋습니다' } });
  });

  it('준 적 없는 숫자가 해석에 있으면 버린다', () => {
    expect(factLines(facts)[1]).toContain('5.00점');
    expect(parse({ summary: '종합 평가는 5.00점입니다.' })).not.toBeNull();
    expect(parse({ summary: '종합 평가는 4.37점입니다.' })).toBeNull();
    expect(parse({ summary: '' })).toBeNull();
    expect(parseReading('글', facts)).toBeNull();
  });
});

describe('보내기', () => {
  const sendMock = vi.mocked(sendGmail);
  const aiMock = vi.mocked(callChatAi);
  const NOW = new Date('2027-01-04T00:00:00Z');
  type Row = { week_start: string; status: string; attempts: number; claimed_at: string; sent_at: string | null };
  let report: Row | null;
  let responsesError: { code: string } | null;

  /** survey_weekly_reports 한 줄만 기억하는 가짜 DB */
  function fakeDb() {
    return {
      from(table: string) {
        if (table !== 'survey_weekly_reports') {
          const result = { data: table === 'survey_responses' ? [response()] : [], error: table === 'survey_responses' ? responsesError : null };
          const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok) };
          for (const m of ['select', 'eq', 'gte', 'lte', 'lt', 'order', 'limit']) q[m] = () => q;
          return q;
        }
        return {
          insert: async (row: { week_start: string; claimed_at: string }) => {
            if (report) return { error: { code: '23505' } };
            report = { status: 'sending', attempts: 1, sent_at: null, ...row };
            return { error: null };
          },
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: report && { ...report }, error: null }) }) }),
          update: (patch: Partial<Row>) => {
            const filters: Array<[string, unknown]> = [];
            const run = () => {
              const hit = report !== null && filters.every(([k, v]) => report![k as keyof Row] === v);
              if (hit) report = { ...report!, ...patch };
              return { data: hit ? [{}] : [], error: null };
            };
            const q = {
              eq: (k: string, v: unknown) => (filters.push([k, v]), q),
              select: async () => run(),
              then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
            };
            return q;
          },
        };
      },
    };
  }

  beforeEach(() => {
    report = null;
    responsesError = null;
    vi.stubEnv('SURVEY_REPORT_TO', 'a@example.com, b@example.com');
    vi.mocked(isGmailConfigured).mockReturnValue(true);
    vi.mocked(createAdminClient).mockReturnValue(fakeDb() as never);
    aiMock.mockResolvedValue({ ok: false, error: 'timeout', latencyMs: 1 });
    sendMock.mockReset().mockResolvedValue({ ok: true, rejected: 0 });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('받는 사람: 쉼표로 나누고 빈칸, 중복, 주소가 아닌 것은 뺀다', () => {
    expect(reportRecipients({ SURVEY_REPORT_TO: ' a@example.com ,b@example.com,a@example.com,x,' })).toEqual(['a@example.com', 'b@example.com']);
    expect(reportRecipients({})).toEqual([]);
  });

  it('한 주에 한 번만 보낸다 — 15분 뒤 다시 불러도 건너뛴다', async () => {
    expect(await runWeeklyReport(NOW)).toEqual({ status: 'sent', week: '2026-12-28', recipients: 2, rejected: 0 });
    expect(report).toMatchObject({ status: 'sent', attempts: 1 });
    expect(await runWeeklyReport(new Date('2027-01-04T00:15:00Z'))).toEqual({ status: 'skipped', week: '2026-12-28' });
    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock.mock.calls[0][0].to).toEqual(['a@example.com', 'b@example.com']);
  });

  it('메일이 실패하면 다음 번이 다시 보낸다', async () => {
    sendMock.mockResolvedValueOnce({ ok: false, error: 'EAUTH' });
    expect(await runWeeklyReport(NOW)).toMatchObject({ status: 'failed', error: 'mail EAUTH' });
    expect(await runWeeklyReport(new Date('2027-01-04T00:15:00Z'))).toMatchObject({ status: 'sent' });
    expect(report).toMatchObject({ status: 'sent', attempts: 2 });
  });

  it('보내는 중인 주는 건드리지 않고, 10분 넘게 멈춰 있으면 다시 잡는다', async () => {
    report = { week_start: '2026-12-28', status: 'sending', attempts: 1, claimed_at: NOW.toISOString(), sent_at: null };
    expect(await runWeeklyReport(new Date('2027-01-04T00:05:00Z'))).toMatchObject({ status: 'skipped' });
    expect(await runWeeklyReport(new Date('2027-01-04T00:15:00Z'))).toMatchObject({ status: 'sent' });
  });

  it('응답을 읽지 못하면 「0건」으로 보내지 않고 실패로 남긴다', async () => {
    responsesError = { code: '57014' };
    expect(await runWeeklyReport(NOW)).toMatchObject({ status: 'failed', error: 'responses 57014' });
    expect(sendMock).not.toHaveBeenCalled();
    expect(report).toMatchObject({ status: 'failed' });
  });

  it('메일 설정이나 받는 사람이 없으면 아무것도 하지 않는다', async () => {
    vi.mocked(isGmailConfigured).mockReturnValue(false);
    expect(await runWeeklyReport(NOW)).toEqual({ status: 'not_configured' });
    vi.mocked(isGmailConfigured).mockReturnValue(true);
    vi.stubEnv('SURVEY_REPORT_TO', '');
    expect(await runWeeklyReport(NOW)).toEqual({ status: 'not_configured' });
    expect(report).toBeNull();
  });
});

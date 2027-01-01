import 'server-only';
import { isGmailConfigured, sendGmail } from '@/lib/mail/gmail';
import { BASE_URL } from '@/lib/seo';
import { createAdminClient } from '@/lib/supabase-admin';
import { addDays } from './giftCode';
import { SURVEY_VERSION } from './questions';
import type { SurveyResponseLike } from './summary';
import { buildWeeklyFacts, renderWeeklyMail, reportRange, type ReportRange, type WeeklyMail } from './weeklyReport';
import { readWeekly } from './weeklyReportAi';

/**
 * 주간 보고 만들기와 보내기. 예약 함수가 월요일 오전 9시부터 15분 간격으로 네 번 부르고,
 * 그 주의 줄(survey_weekly_reports)을 먼저 잡은 실행만 보낸다. 실패하면 다음 번이 다시 보낸다.
 */

type Admin = ReturnType<typeof createAdminClient>;

const UNIQUE_VIOLATION = '23505';
const MAX_ROWS = 5000;
/** 보내는 중에 멈춘 실행으로 보고 다시 잡기까지의 시간. 재시도 간격(15분)보다 짧아야 한다 */
const STALE_MS = 10 * 60 * 1000;

/** SURVEY_REPORT_TO = "a@b.com,c@d.com" */
export function reportRecipients(env: Record<string, string | undefined> = process.env): string[] {
  const list = (env.SURVEY_REPORT_TO ?? '').split(',').map((s) => s.trim()).filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
  return [...new Set(list)];
}

async function loadResponses(admin: Admin, from: string, to: string): Promise<SurveyResponseLike[]> {
  const { data, error } = await admin
    .from('survey_responses')
    .select('*')
    .eq('survey_version', SURVEY_VERSION)
    .gte('created_at', `${from}T00:00:00+09:00`)
    .lt('created_at', `${addDays(to, 1)}T00:00:00+09:00`)
    .order('created_at', { ascending: true })
    .limit(MAX_ROWS);
  if (error) throw new Error(`responses ${error.code ?? 'unknown'}`);
  return data ?? [];
}

/** 보고서 한 통을 만든다(보내지 않는다). 응답을 읽지 못하면 throw — 틀린 「응답 0건」을 보내지 않기 위해서다. */
export async function composeWeeklyReport(admin: Admin, range: ReportRange): Promise<WeeklyMail> {
  const [week, base, gifts] = await Promise.all([
    loadResponses(admin, range.from, range.to),
    loadResponses(admin, range.baseFrom, range.baseTo),
    admin
      .from('survey_gift_codes')
      .select('issued_on, redeemed_at')
      .gte('issued_on', range.from)
      .lte('issued_on', range.to)
      .limit(MAX_ROWS),
  ]);
  if (gifts.error) throw new Error(`gifts ${gifts.error.code ?? 'unknown'}`);
  const giftRows = gifts.data ?? [];
  const facts = buildWeeklyFacts(range, week, base, {
    issued: giftRows.length,
    redeemed: giftRows.filter((g) => g.redeemed_at).length,
  });
  return renderWeeklyMail(facts, await readWeekly(facts), `${BASE_URL}/admin/survey`);
}

/** 이 주의 발송을 잡는다. 이미 보냈거나 다른 실행이 보내는 중이면 false */
async function claimWeek(admin: Admin, weekStart: string, now: Date): Promise<boolean> {
  const inserted = await admin.from('survey_weekly_reports').insert({ week_start: weekStart, claimed_at: now.toISOString() });
  if (!inserted.error) return true;
  if (inserted.error.code !== UNIQUE_VIOLATION) throw new Error(`claim ${inserted.error.code ?? 'unknown'}`);

  const { data: row, error } = await admin
    .from('survey_weekly_reports')
    .select('status, attempts, claimed_at')
    .eq('week_start', weekStart)
    .maybeSingle();
  if (error) throw new Error(`claim read ${error.code ?? 'unknown'}`);
  if (!row || row.status === 'sent') return false;
  if (row.status === 'sending' && now.getTime() - Date.parse(row.claimed_at) < STALE_MS) return false;

  // 읽은 값이 그대로일 때만 잡는다 — 두 실행이 겹쳐도 한쪽만 1행을 바꾼다
  const retry = await admin
    .from('survey_weekly_reports')
    .update({ status: 'sending', attempts: row.attempts + 1, claimed_at: now.toISOString() })
    .eq('week_start', weekStart)
    .eq('claimed_at', row.claimed_at)
    .select('week_start');
  if (retry.error) throw new Error(`claim retry ${retry.error.code ?? 'unknown'}`);
  return (retry.data ?? []).length === 1;
}

export type WeeklyReportResult =
  | { status: 'sent'; week: string; recipients: number; rejected: number }
  | { status: 'skipped'; week: string }
  | { status: 'not_configured' }
  | { status: 'failed'; week: string; error: string };

/** 지난주 보고서를 보낸다. throw 하지 않는다. */
export async function runWeeklyReport(now: Date): Promise<WeeklyReportResult> {
  const to = reportRecipients();
  if (to.length === 0 || !isGmailConfigured()) return { status: 'not_configured' };
  const range = reportRange(now);
  const week = range.from;

  let admin: Admin;
  try {
    admin = createAdminClient();
    if (!(await claimWeek(admin, week, now))) return { status: 'skipped', week };
  } catch (e) {
    return { status: 'failed', week, error: e instanceof Error ? e.message : 'unknown' };
  }

  let failure: string;
  try {
    const mail = await composeWeeklyReport(admin, range);
    const sent = await sendGmail({ to, ...mail });
    if (sent.ok) {
      const { error } = await admin
        .from('survey_weekly_reports')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('week_start', week);
      // 메일은 나갔다. 기록이 안 되면 다음 번이 한 번 더 보낼 수 있어 로그로 남긴다
      if (error) console.error('[survey weekly] mark sent failed:', error.code ?? 'unknown');
      return { status: 'sent', week, recipients: to.length, rejected: sent.rejected };
    }
    failure = `mail ${sent.error}`;
  } catch (e) {
    failure = e instanceof Error ? e.message : 'unknown';
  }
  await admin.from('survey_weekly_reports').update({ status: 'failed' }).eq('week_start', week);
  return { status: 'failed', week, error: failure };
}

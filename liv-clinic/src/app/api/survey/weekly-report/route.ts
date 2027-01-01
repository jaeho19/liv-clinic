import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { reportRange } from '@/lib/survey/weeklyReport';
import { composeWeeklyReport, runWeeklyReport } from '@/lib/survey/weeklyReportRunner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/survey/weekly-report — 만족도 설문 주간 보고 메일을 보낸다(사용자 요청 2027-01-01).
 * 예약 함수(netlify/functions/survey-weekly-report.mts)가 월요일 오전 9시(서울)에 부른다.
 * 공유 시크릿은 채팅 운영 작업과 같은 CHAT_OPS_SECRET 을 쓴다.
 * ?preview=1 이면 보내지 않고 메일 내용만 돌려준다(발송 기록도 남기지 않는다).
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CHAT_OPS_SECRET;
  if (!secret) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const now = new Date();
  if (new URL(req.url).searchParams.get('preview') === '1') {
    try {
      return NextResponse.json(await composeWeeklyReport(createAdminClient(), reportRange(now)));
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'unknown' }, { status: 500 });
    }
  }

  const result = await runWeeklyReport(now);
  if (result.status === 'failed') console.error('[survey weekly] failed:', result.error);
  const code = result.status === 'failed' ? 500 : result.status === 'not_configured' ? 503 : 200;
  return NextResponse.json(result, { status: code });
}

// 만족도 설문 주간 보고 (Netlify Scheduled Function) — 월요일 오전 9시(서울)에 지난주 결과를 메일로 보낸다.
// 스케줄은 UTC 라 월요일 0시 = 서울 9시. 9시에 실패해도 받을 수 있게 9시 45분까지 15분 간격으로 네 번 부른다.
// 이미 보낸 주는 라우트가 건너뛰므로(survey_weekly_reports) 메일은 한 번만 간다.
// 예약 함수 한도가 30초라 여기서는 fetch 1발만 하고 실제 처리는 POST /api/survey/weekly-report 가 한다(chat-ops.mts 와 같은 방식).

const SITE_URL = process.env.URL ?? 'https://liv-clinic.net';

const surveyWeeklyReport = async () => {
  const secret = process.env.CHAT_OPS_SECRET;
  if (!secret) {
    console.warn('[survey-weekly-report] CHAT_OPS_SECRET not set — skipping');
    return;
  }
  try {
    const res = await fetch(`${SITE_URL}/api/survey/weekly-report`, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'user-agent': 'liv-survey-report/1.0' },
      signal: AbortSignal.timeout(28_000),
    });
    console.log(`[survey-weekly-report] -> ${res.status} ${await res.text()}`);
  } catch (e) {
    console.warn('[survey-weekly-report] failed:', e instanceof Error ? e.message : e);
  }
};

export default surveyWeeklyReport;

export const config = { schedule: '0,15,30,45 0 * * 1' };

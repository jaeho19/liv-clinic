-- ============================================
-- 058: 만족도 설문 주간 보고 메일의 발송 기록 (사용자 요청 2027-01-01)
-- 예약 함수(netlify/functions/survey-weekly-report.mts)가 월요일 오전 9시부터 15분 간격으로 네 번 부른다.
-- 그 주의 줄을 먼저 넣은 실행만 보내므로 같은 보고서가 두 번 가지 않고, 실패하면 다음 번이 다시 보낸다.
-- 보고서 내용과 받는 사람 주소는 저장하지 않는다.
-- ============================================

CREATE TABLE IF NOT EXISTS public.survey_weekly_reports (
  week_start DATE        PRIMARY KEY,
  status     TEXT        NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  attempts   SMALLINT    NOT NULL DEFAULT 1,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at    TIMESTAMPTZ NULL
);

COMMENT ON TABLE public.survey_weekly_reports IS
  '만족도 설문 주간 보고 메일 발송 기록. week_start = 보고 대상 주의 월요일(서울 날짜).';

ALTER TABLE public.survey_weekly_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role full access to survey_weekly_reports" ON public.survey_weekly_reports;
CREATE POLICY "Service role full access to survey_weekly_reports"
  ON public.survey_weekly_reports FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

NOTIFY pgrst, 'reload schema';

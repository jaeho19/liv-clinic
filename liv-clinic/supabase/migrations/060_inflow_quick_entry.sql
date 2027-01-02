-- 060: 유입 통계 「빠른 입력」과 「하루 마감」
--
-- 1) inflow_leads 에 열 추가 (전부 NULL 또는 DEFAULT 라 기존 행과 기존 화면은 그대로다)
--    - touch_path         손님이 본 곳(src/lib/inflow/seenPlaces.ts 의 key)을 누른 순서대로
--    - touch_order_known  false 면 순서를 모르는 것(처음 본 곳을 알 수 없음)
--    - path_status        known = 경로가 적힘 / not_asked = 아직 못 물어봄 / unknown = 손님이 모름
--                         NULL 은 이 열이 생기기 전의 행
--    - reserved_on        예약을 잡은 날(단추를 누른 날). reserved_date 는 오기로 한 날로 쓴다
--    - followup_count, last_followup_date  후속 연락 횟수와 마지막 날짜
-- 2) daily_counts: 하루 마감 때 적는 전체 손님 숫자(베가스를 보고 적는다)
--
-- 코드 배포보다 먼저 적용한다. 열이 없으면 새 문의 저장과 홈페이지 상담 폼 자동 연동이 실패한다.
-- 여러 번 실행해도 결과가 같다.

ALTER TABLE inflow_leads
  ADD COLUMN IF NOT EXISTS touch_path TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS touch_order_known BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS path_status TEXT,
  ADD COLUMN IF NOT EXISTS reserved_on DATE,
  ADD COLUMN IF NOT EXISTS followup_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_followup_date DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'inflow_leads_path_status_check'
  ) THEN
    ALTER TABLE inflow_leads
      ADD CONSTRAINT inflow_leads_path_status_check
      CHECK (path_status IS NULL OR path_status IN ('known', 'not_asked', 'unknown'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'inflow_leads_followup_count_check'
  ) THEN
    ALTER TABLE inflow_leads
      ADD CONSTRAINT inflow_leads_followup_count_check CHECK (followup_count >= 0);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_inflow_leads_path_status ON inflow_leads(path_status);

CREATE TABLE IF NOT EXISTS daily_counts (
  day DATE PRIMARY KEY,
  reserved INTEGER CHECK (reserved IS NULL OR reserved >= 0),
  no_show INTEGER CHECK (no_show IS NULL OR no_show >= 0),
  visited INTEGER CHECK (visited IS NULL OR visited >= 0),
  paid INTEGER CHECK (paid IS NULL OR paid >= 0),
  unpaid INTEGER CHECK (unpaid IS NULL OR unpaid >= 0),
  followup INTEGER CHECK (followup IS NULL OR followup >= 0),
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_daily_counts_updated_at ON daily_counts;
CREATE TRIGGER update_daily_counts_updated_at
  BEFORE UPDATE ON daily_counts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS (inflow_leads 와 같다: 로그인한 관리자만)
ALTER TABLE daily_counts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view daily counts" ON daily_counts;
CREATE POLICY "Authenticated users can view daily counts"
  ON daily_counts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can insert daily counts" ON daily_counts;
CREATE POLICY "Authenticated users can insert daily counts"
  ON daily_counts FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated users can update daily counts" ON daily_counts;
CREATE POLICY "Authenticated users can update daily counts"
  ON daily_counts FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Authenticated users can delete daily counts" ON daily_counts;
CREATE POLICY "Authenticated users can delete daily counts"
  ON daily_counts FOR DELETE TO authenticated USING (true);

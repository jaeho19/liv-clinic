-- ============================================
-- 050: 리브 CRM 7번 묶음 — 접수 양식(전달함 kind 'intake')과 상담 신청 결과를 유입 통계로
-- ============================================
-- (리브 CRM 저장소 docs/crm-inbox.md 의 약속, docs/HANDOFF.md §7.31)
-- 1) 접수 양식: 새 환자가 접수대의 QR(자기 휴대폰)이나 태블릿으로 홈페이지의 /checkin 을 열어 기본정보 · 처음 알게 된 곳 · 광고 수신을 적는다.
--    홈페이지는 그 내용을 따로 저장하지 않고 전달함(crm_inbox)에 kind 'intake' 로만 넣는다. 원내 CRM 이 1분마다 읽어 간다.
--    CRM 이 가져간 줄은 하루 뒤, 가져가지 않은 줄은 사흘 뒤에 홈페이지 운영 작업이 지운다(병원 밖 DB 에 오래 두지 않는다. src/lib/crm/intake.ts).
--    crm_bridge 의 권한은 그대로다(전달함 읽기와 delivered_at · crm_note 고치기만). 결과(crm_results)는 접수 양식에 쓰지 않는다.
-- 2) 상담 신청 결과 → 유입 통계: CRM 이 crm_results 에 쓴 상담 신청(consultation)의 상태를 유입 통계(inflow_leads, consultation_id 로 이어짐)에 옮긴다.
--    2026-12-02 사용자 결정: 예약 · 내원 · 노쇼 · 취소만 옮긴다(결제 여부와 금액은 CRM 밖으로 보내지 않는다). 옮기는 규칙은 src/lib/crm/inflowResults.ts.
--    crm_* 는 옮긴 CRM 결과(crm_updated_at = 반영한 crm_results.updated_at). 직원이 유입 통계에서 직접 고친 값은 CRM 결과가 바뀔 때만 덮어쓴다.
--
-- 추가형 · 멱등이다(다시 돌려도 된다). 049 가 먼저 적용돼 있어야 한다. 코드 배포보다 먼저 적용한다 —
-- 적용 전에 코드가 나가면 접수 양식 넣기만 실패한다(양식 화면이 '접수대에 말씀해 주세요'를 보인다). CRM_INBOX=on 이 아니면 아무것도 하지 않는다.
-- 검증 · 적용: scripts/_db/run-050.mjs (기본은 트랜잭션 안에서 검증만 하고 되돌린다)
-- 되돌리기: 맨 아래 주석
-- ============================================

-- 1) 전달함의 종류에 접수 양식(intake)을 더한다. 049 가 칸 옆에 적은 CHECK 의 이름은 PostgreSQL 이 붙인 crm_inbox_kind_check 다.
ALTER TABLE public.crm_inbox DROP CONSTRAINT IF EXISTS crm_inbox_kind_check;
ALTER TABLE public.crm_inbox ADD CONSTRAINT crm_inbox_kind_check CHECK (kind IN ('chat_booking', 'consultation', 'intake'));

-- 접수 양식 줄 지우기(운영 작업)에 쓰는 색인
CREATE INDEX IF NOT EXISTS crm_inbox_intake_created ON public.crm_inbox (created_at) WHERE kind = 'intake';

-- 2) 유입 통계에 CRM 결과를 옮겨 둔다
ALTER TABLE public.inflow_leads
  ADD COLUMN IF NOT EXISTS crm_state      TEXT        NULL
    CHECK (crm_state IS NULL OR crm_state IN ('waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled')),
  ADD COLUMN IF NOT EXISTS crm_visit_at   TEXT        NULL,
  ADD COLUMN IF NOT EXISTS crm_updated_at TIMESTAMPTZ NULL;

-- 3) 유입 통계에 아직 옮기지 않은 상담 신청의 결과 — 홈페이지 운영 작업(3분마다)이 부른다. service_role 만.
--    prev_* 는 지금 inflow_leads 에 있는 값 — 조건부로 고칠 때(prev_updated_at)와 옮기는 규칙(처음 받은 대기는 직원이 적은 값을 두고, 예약일은 처음 잡힌 날을 둔다)에 쓴다.
DROP FUNCTION IF EXISTS public.crm_consultation_results_pending(INTEGER);
CREATE FUNCTION public.crm_consultation_results_pending(p_limit INTEGER DEFAULT 100)
RETURNS TABLE (
  lead_id           UUID,
  state             TEXT,
  visit_at          TEXT,
  updated_at        TIMESTAMPTZ,
  prev_state        TEXT,
  prev_updated_at   TIMESTAMPTZ,
  reserved          BOOLEAN,
  reserved_date     DATE,
  visited           BOOLEAN,
  visited_date      DATE,
  outcome           TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT l.id, r.state, r.visit_at, r.updated_at, l.crm_state, l.crm_updated_at, l.reserved, l.reserved_date, l.visited, l.visited_date, l.outcome
    FROM public.crm_results r
    JOIN public.inflow_leads l ON r.kind = 'consultation' AND l.consultation_id IS NOT NULL AND r.external_id = l.consultation_id::text
   WHERE l.crm_updated_at IS DISTINCT FROM r.updated_at
   ORDER BY r.updated_at
   LIMIT greatest(1, least(coalesce(p_limit, 100), 200));
$$;

REVOKE ALL ON FUNCTION public.crm_consultation_results_pending(INTEGER) FROM PUBLIC, anon, authenticated, crm_bridge;
GRANT EXECUTE ON FUNCTION public.crm_consultation_results_pending(INTEGER) TO service_role;

-- 4) 코멘트
COMMENT ON COLUMN public.inflow_leads.crm_state IS
  '리브 CRM 의 상담 신청 결과(crm_results.state)를 옮겨 둔 것 — 예약 · 내원 · 노쇼 · 취소를 reserved · visited · outcome 에 반영한다(결제는 반영하지 않는다)';

-- ============================================
-- 되돌리기(접수 양식 줄이 남아 있으면 먼저 지운다: DELETE FROM public.crm_inbox WHERE kind = 'intake';):
--   DROP FUNCTION IF EXISTS public.crm_consultation_results_pending(INTEGER);
--   ALTER TABLE public.inflow_leads DROP COLUMN IF EXISTS crm_state, DROP COLUMN IF EXISTS crm_visit_at, DROP COLUMN IF EXISTS crm_updated_at;
--   DROP INDEX IF EXISTS public.crm_inbox_intake_created;
--   ALTER TABLE public.crm_inbox DROP CONSTRAINT IF EXISTS crm_inbox_kind_check;
--   ALTER TABLE public.crm_inbox ADD CONSTRAINT crm_inbox_kind_check CHECK (kind IN ('chat_booking', 'consultation'));
-- ============================================

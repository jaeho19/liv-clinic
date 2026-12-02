-- ============================================
-- 049: 리브 CRM 전달함 — 홈페이지 ↔ 원내 CRM (리브 CRM 저장소 docs/crm-inbox.md 의 약속)
-- ============================================
-- 홈페이지는 인터넷에 있고 CRM은 원내 PC에 있다. 밖에서 원내로 들어가는 길은 열지 않는다.
-- 그래서 원내 CRM 서버가 1분마다 이 DB의 두 표에 접속한다(나가는 연결만):
--   crm_inbox   : 홈페이지가 넣고(채팅 가예약 · 상담 신청), CRM이 읽고 '가져옴'을 적는다
--   crm_results : CRM이 요청의 상태와 예약 일시만 쓰고, 홈페이지가 읽어 슬랙 방과 chat_bookings 에 반영한다
-- CRM이 쓰는 키는 전용 역할 crm_bridge 의 것이다 — 이 두 표 말고는 아무것도 읽거나 쓰지 못한다(service_role 키를 원내에 두지 않는다).
--
-- 추가형 · 멱등이다(다시 돌려도 된다). 코드 배포보다 먼저 적용한다 —
-- 적용 전에 코드가 나가도 CRM_INBOX=on 이 아니면 아무것도 하지 않고, on 이어도 전달함에 넣는 일만 실패한다(경고 한 줄).
-- 검증 · 적용: scripts/_db/run-049.mjs (기본은 트랜잭션 안에서 검증만 하고 되돌린다)
-- 되돌리기: 맨 아래 주석
-- ============================================

-- 1) 전달함
CREATE TABLE IF NOT EXISTS public.crm_inbox (
  id           BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind         TEXT        NOT NULL CHECK (kind IN ('chat_booking', 'consultation')),
  external_id  TEXT        NOT NULL CHECK (external_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  -- 원래 자료의 판. 같은 kind · external_id 안에서 늘 커진다(crm_inbox_put 이 정한다). CRM은 밀리초까지 견준다
  version      TIMESTAMPTZ NOT NULL,
  payload      JSONB       NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- CRM이 가져온 시각과 까닭(읽지 못해 버린 칸 · 넣지 못함). 처음엔 비어 있다
  delivered_at TIMESTAMPTZ NULL,
  crm_note     TEXT        NULL CHECK (crm_note IS NULL OR char_length(crm_note) <= 1000)
);

-- CRM이 읽는 줄(아직 가져가지 않은 것)
CREATE INDEX IF NOT EXISTS crm_inbox_undelivered ON public.crm_inbox (id) WHERE delivered_at IS NULL;
-- 같은 자료의 마지막 줄 찾기(crm_inbox_put)
CREATE INDEX IF NOT EXISTS crm_inbox_external ON public.crm_inbox (kind, external_id, id DESC);

-- 2) 결과 — CRM이 쓴다. 이름 · 연락처 · 진료 내용은 없다
CREATE TABLE IF NOT EXISTS public.crm_results (
  kind        TEXT        NOT NULL CHECK (kind IN ('chat_booking', 'consultation')),
  external_id TEXT        NOT NULL CHECK (external_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  state       TEXT        NOT NULL CHECK (state IN ('waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled')),
  -- 'YYYY-MM-DD HH:MM'(한국 시각)
  visit_at    TEXT        NULL CHECK (visit_at IS NULL OR visit_at ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$'),
  hold_until  TEXT        NULL CHECK (hold_until IS NULL OR hold_until ~ '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$'),
  updated_at  TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (kind, external_id)
);

CREATE INDEX IF NOT EXISTS crm_results_updated ON public.crm_results (updated_at);

-- 3) 광고 수신 동의 — 상담 신청 양식 세 가지와 채팅 시작 칸에서 받는다(선택 항목).
--    NULL = 묻지 않았다(옛 화면 · 바로 시작 단추), false = 동의하지 않음, true = 동의(ad_consent_at 은 서버가 받은 시각)
ALTER TABLE public.consultation_requests
  ADD COLUMN IF NOT EXISTS ad_consent    BOOLEAN     NULL,
  ADD COLUMN IF NOT EXISTS ad_consent_at TIMESTAMPTZ NULL,
  -- 신청한 페이지의 언어(ko · en …). 전달함에 넣을 내용을 DB 의 값만으로 다시 만들 수 있게 저장한다
  ADD COLUMN IF NOT EXISTS page_locale   TEXT        NULL CHECK (page_locale IS NULL OR page_locale ~ '^[a-z]{2,3}(-[A-Za-z]{2,4})?$');

ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS ad_consent    BOOLEAN     NULL,
  ADD COLUMN IF NOT EXISTS ad_consent_at TIMESTAMPTZ NULL;

-- 4) 채팅 가예약에 CRM 의 결과를 옮겨 둔다(관리자 화면 · 슬랙 알림). crm_updated_at = 반영한 crm_results.updated_at
ALTER TABLE public.chat_bookings
  ADD COLUMN IF NOT EXISTS crm_state      TEXT        NULL
    CHECK (crm_state IS NULL OR crm_state IN ('waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled')),
  ADD COLUMN IF NOT EXISTS crm_visit_at   TEXT        NULL,
  ADD COLUMN IF NOT EXISTS crm_hold_until TEXT        NULL,
  ADD COLUMN IF NOT EXISTS crm_updated_at TIMESTAMPTZ NULL;

-- 5) CRM 전용 역할. 로그인하지 않는다 — API 가 이 역할 이름이 든 키(JWT)를 받으면 이 역할로 바꿔 실행한다.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'crm_bridge') THEN
    CREATE ROLE crm_bridge NOLOGIN NOINHERIT;
  END IF;
END $$;

GRANT crm_bridge TO authenticator;
GRANT USAGE ON SCHEMA public TO crm_bridge;

-- Supabase 는 public 의 새 표를 anon · authenticated 에게도 기본으로 열어 준다 — 이 두 표는 닫는다.
REVOKE ALL ON public.crm_inbox, public.crm_results FROM PUBLIC, anon, authenticated, crm_bridge;
REVOKE ALL ON SEQUENCE public.crm_inbox_id_seq FROM PUBLIC, anon, authenticated, crm_bridge;
GRANT ALL ON public.crm_inbox, public.crm_results TO service_role;
GRANT ALL ON SEQUENCE public.crm_inbox_id_seq TO service_role;

-- crm_inbox: 읽기, 그리고 delivered_at · crm_note 고치기만
GRANT SELECT ON public.crm_inbox TO crm_bridge;
GRANT UPDATE (delivered_at, crm_note) ON public.crm_inbox TO crm_bridge;
-- crm_results: 넣기와 고치기(같은 줄 덮어쓰기는 INSERT … ON CONFLICT DO UPDATE 라 읽기도 필요하다)
GRANT SELECT, INSERT, UPDATE ON public.crm_results TO crm_bridge;

ALTER TABLE public.crm_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_bridge reads inbox" ON public.crm_inbox;
CREATE POLICY "crm_bridge reads inbox" ON public.crm_inbox
  FOR SELECT TO crm_bridge USING (true);
DROP POLICY IF EXISTS "crm_bridge marks inbox delivered" ON public.crm_inbox;
CREATE POLICY "crm_bridge marks inbox delivered" ON public.crm_inbox
  FOR UPDATE TO crm_bridge USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Service role full access to crm_inbox" ON public.crm_inbox;
CREATE POLICY "Service role full access to crm_inbox" ON public.crm_inbox
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "crm_bridge reads results" ON public.crm_results;
CREATE POLICY "crm_bridge reads results" ON public.crm_results
  FOR SELECT TO crm_bridge USING (true);
DROP POLICY IF EXISTS "crm_bridge writes results" ON public.crm_results;
CREATE POLICY "crm_bridge writes results" ON public.crm_results
  FOR INSERT TO crm_bridge WITH CHECK (true);
DROP POLICY IF EXISTS "crm_bridge updates results" ON public.crm_results;
CREATE POLICY "crm_bridge updates results" ON public.crm_results
  FOR UPDATE TO crm_bridge USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Service role full access to crm_results" ON public.crm_results;
CREATE POLICY "Service role full access to crm_results" ON public.crm_results
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 6) 전달함에 넣기 — 홈페이지 서버(service_role)만 부른다.
--    p_items = [{kind, external_id, payload}, …]. 같은 자료의 마지막 줄과 payload 가 같으면 넣지 않는다
--    (CRM은 판이 더 새것이면 '손님이 바꿈'을 표시하므로, 같은 내용을 두 번 보내지 않는다. 바뀌었다가 되돌아온 내용은 다시 보낸다).
--    판은 밀리초로 자르고, 같은 자료의 마지막 판보다 적어도 1밀리초 크게 한다.
--    같은 자료를 동시에 넣는 두 호출은 자료마다의 잠금으로 줄을 세운다. 잠그는 순서를 kind · external_id 로 맞춰 서로 막히지 않게 한다.
--    돌려주는 값 = 새로 넣은 줄 수.
CREATE OR REPLACE FUNCTION public.crm_inbox_put(p_items JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  item     RECORD;
  last_p   JSONB;
  last_v   TIMESTAMPTZ;
  v        TIMESTAMPTZ;
  added    INTEGER := 0;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'crm_inbox_put: p_items must be a JSON array';
  END IF;
  FOR item IN
    SELECT e->>'kind' AS kind, e->>'external_id' AS external_id, e->'payload' AS payload
      FROM jsonb_array_elements(p_items) AS e
     ORDER BY 1, 2
  LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('crm_inbox:' || item.kind || ':' || item.external_id, 0));
    SELECT c.payload, c.version INTO last_p, last_v
      FROM public.crm_inbox c
     WHERE c.kind = item.kind AND c.external_id = item.external_id
     ORDER BY c.id DESC
     LIMIT 1;
    IF FOUND AND last_p = item.payload THEN
      CONTINUE;
    END IF;
    v := date_trunc('milliseconds', clock_timestamp());
    IF last_v IS NOT NULL AND v <= date_trunc('milliseconds', last_v) THEN
      v := date_trunc('milliseconds', last_v) + interval '1 millisecond';
    END IF;
    INSERT INTO public.crm_inbox (kind, external_id, version, payload)
    VALUES (item.kind, item.external_id, v, item.payload);
    added := added + 1;
  END LOOP;
  RETURN added;
END;
$$;

REVOKE ALL ON FUNCTION public.crm_inbox_put(JSONB) FROM PUBLIC, anon, authenticated, crm_bridge;
GRANT EXECUTE ON FUNCTION public.crm_inbox_put(JSONB) TO service_role;

-- 7) 슬랙 방과 chat_bookings 에 아직 반영하지 않은 채팅 가예약의 결과 — 홈페이지 운영 작업(3분마다)이 부른다.
--    prev_* 는 지금 chat_bookings 에 옮겨 둔 값 — 조건부로 고칠 때(prev_updated_at)와, 보이는 것이 바뀌었을 때만 슬랙에 알릴 때 쓴다.
--    지우고 다시 만든다(CREATE OR REPLACE 는 돌려주는 칸을 바꾸지 못한다. 이 함수에 기대는 것은 없다).
DROP FUNCTION IF EXISTS public.crm_chat_results_pending(INTEGER);
CREATE FUNCTION public.crm_chat_results_pending(p_limit INTEGER DEFAULT 50)
RETURNS TABLE (
  booking_id      UUID,
  session_id      UUID,
  state           TEXT,
  visit_at        TEXT,
  hold_until      TEXT,
  updated_at      TIMESTAMPTZ,
  prev_state      TEXT,
  prev_visit_at   TEXT,
  prev_hold_until TEXT,
  prev_updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  SELECT b.id, b.session_id, r.state, r.visit_at, r.hold_until, r.updated_at, b.crm_state, b.crm_visit_at, b.crm_hold_until, b.crm_updated_at
    FROM public.crm_results r
    JOIN public.chat_bookings b ON r.kind = 'chat_booking' AND r.external_id = b.id::text
   WHERE b.crm_updated_at IS DISTINCT FROM r.updated_at
   ORDER BY r.updated_at
   LIMIT greatest(1, least(coalesce(p_limit, 50), 200));
$$;

REVOKE ALL ON FUNCTION public.crm_chat_results_pending(INTEGER) FROM PUBLIC, anon, authenticated, crm_bridge;
GRANT EXECUTE ON FUNCTION public.crm_chat_results_pending(INTEGER) TO service_role;

-- 8) 코멘트
COMMENT ON TABLE public.crm_inbox IS
  '리브 CRM 전달함 — 홈페이지가 채팅 가예약(chat_booking)과 상담 신청(consultation)을 넣고, 원내 CRM이 1분마다 읽어 delivered_at 을 적는다. 넣기는 crm_inbox_put 으로만';
COMMENT ON TABLE public.crm_results IS
  '리브 CRM 결과 — 요청의 상태와 예약 일시뿐(이름 · 연락처 · 진료 내용 없음). CRM(crm_bridge)이 쓰고 홈페이지가 읽는다';
COMMENT ON COLUMN public.consultation_requests.ad_consent IS
  '광고성 정보 수신 동의(선택). NULL = 묻지 않음, false = 동의하지 않음, true = 동의. 리브 CRM 전달함으로 넘어간다(CRM은 적어 두기만 한다)';
COMMENT ON COLUMN public.chat_sessions.ad_consent IS
  '채팅 시작 칸의 광고성 정보 수신 동의(선택). NULL = 묻지 않음(바로 시작 단추 · 옛 화면), false = 동의하지 않음, true = 동의';
COMMENT ON COLUMN public.chat_bookings.crm_state IS
  '리브 CRM 의 결과(crm_results.state)를 옮겨 둔 것 — waiting · held(가예약) · confirmed · visited · no_show · canceled';
COMMENT ON ROLE crm_bridge IS
  '리브 CRM 원내 서버 전용 — crm_inbox 읽기와 delivered_at · crm_note 고치기, crm_results 쓰기만 한다';

-- ============================================
-- 되돌리기 (CRM 서버의 CRM_INBOX_URL · CRM_INBOX_KEY 를 먼저 지운다. 전달함과 결과, 광고 수신 동의 기록이 사라진다):
--   DROP FUNCTION IF EXISTS public.crm_chat_results_pending(INTEGER);
--   DROP FUNCTION IF EXISTS public.crm_inbox_put(JSONB);
--   DROP TABLE IF EXISTS public.crm_results;
--   DROP TABLE IF EXISTS public.crm_inbox;
--   ALTER TABLE public.chat_bookings DROP COLUMN IF EXISTS crm_state, DROP COLUMN IF EXISTS crm_visit_at,
--     DROP COLUMN IF EXISTS crm_hold_until, DROP COLUMN IF EXISTS crm_updated_at;
--   ALTER TABLE public.chat_sessions DROP COLUMN IF EXISTS ad_consent, DROP COLUMN IF EXISTS ad_consent_at;
--   ALTER TABLE public.consultation_requests DROP COLUMN IF EXISTS ad_consent, DROP COLUMN IF EXISTS ad_consent_at,
--     DROP COLUMN IF EXISTS page_locale;
--   REVOKE USAGE ON SCHEMA public FROM crm_bridge; REVOKE crm_bridge FROM authenticator; DROP ROLE IF EXISTS crm_bridge;
-- ============================================

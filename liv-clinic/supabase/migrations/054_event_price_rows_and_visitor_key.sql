-- ============================================
-- 054: 직원 의견 반영 — 이벤트 가격 줄 · 다시 온 손님 잇기 · 직원 확인 목록
-- ============================================
-- (스펙 docs/superpowers/specs/2026-12-18-chat-ai-staff-feedback-design.md §3.1 · §4.2 · §5.1)
--
-- 1) event_price_rows: 관리자 이벤트 화면에서 넣는 「AI 상담 안내용 가격」 줄. 채팅 AI 가 프로모션 가격 줄로 읽는다.
--    유효 기간과 공개 여부는 이벤트(events)의 것을 따른다 — 이 표에는 기간이 없다. 이벤트를 지우면 줄도 같이 지워진다.
--    금액은 부가세 별도(원). 서비스 키(관리자 API · 채팅 AI)만 읽고 쓴다.
-- 2) chat_sessions.visitor_key: 손님 브라우저에 둔 무작위 값(localStorage liv-chat-visitor-v1). 언어를 바꾸거나 30일이 지나
--    새 대화가 만들어져도 같은 손님의 이전 상담을 잇는다. 개인정보가 아니고 화면에 보이지 않는다.
-- 3) chat_ai_turns.staff_checks_ko: AI 가 낸 「직원 확인 필요」 항목의 목록.
--
-- 추가형 · 멱등이다(다시 돌려도 된다). 코드를 배포하기 전에 적용한다.
-- 적용 전에도 코드가 죽지는 않는다: 이벤트 줄을 읽지 못하면 코드의 프로모션 줄을 쓰고(로그 한 줄),
-- 대화 만들기 · AI 차례 기록은 새 칸을 빼고 다시 넣는다. 다만 관리자 화면의 가격 줄 저장은 실패한다.
-- 검증 · 적용: scripts/_db/run-054.mjs (기본은 트랜잭션 안에서 검증만 하고 되돌린다)
-- 되돌리기: 맨 아래 주석
-- ============================================

-- 1) 이벤트 가격 줄
CREATE TABLE IF NOT EXISTS public.event_price_rows (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id      UUID        NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  sort_order    INTEGER     NOT NULL DEFAULT 0,
  label_ko      TEXT        NOT NULL CHECK (char_length(btrim(label_ko)) BETWEEN 1 AND 300),
  amount        BIGINT      NOT NULL CHECK (amount > 0 AND amount < 10000000000),
  unit          TEXT        NOT NULL DEFAULT 'fixed' CHECK (unit IN ('fixed', 'starting')),
  includes      TEXT[]      NOT NULL DEFAULT '{}',
  benefit_stack TEXT        NOT NULL DEFAULT 'yes' CHECK (benefit_stack IN ('yes', 'no', 'ask')),
  note_ko       TEXT        NULL CHECK (note_ko IS NULL OR char_length(note_ko) <= 200),
  labels        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  notes         JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS event_price_rows_event_idx ON public.event_price_rows (event_id, sort_order);

-- 권한: Supabase 는 public 의 새 표를 anon · authenticated 에게 모두 열어 준다 — 닫는다. 서비스 키만 쓴다.
REVOKE ALL ON public.event_price_rows FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.event_price_rows TO service_role;

ALTER TABLE public.event_price_rows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Service role full access to event_price_rows" ON public.event_price_rows;
CREATE POLICY "Service role full access to event_price_rows" ON public.event_price_rows
  FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMENT ON TABLE public.event_price_rows IS
  '관리자 이벤트 화면의 「AI 상담 안내용 가격」 줄 — 채팅 AI 가 프로모션 가격 줄로 읽는다. 기간 · 공개 여부는 events 를 따른다. 금액은 부가세 별도(원)';
COMMENT ON COLUMN public.event_price_rows.includes IS
  '함께 안내할 시술 — 채팅 AI 기본 가격 줄 key 의 앞부분(예: ulthera.name). 손님이 그 시술의 금액을 보면 이 줄을 함께 안내한다';
COMMENT ON COLUMN public.event_price_rows.benefit_stack IS
  '채팅 예약 5%가 이 줄에 겹쳐 적용되는가 — yes 계산해 안내 / no 적용 안 됨 / ask 직원 확인(한정특가 등)';
COMMENT ON COLUMN public.event_price_rows.labels IS
  '손님에게 보이는 이름 — 언어 코드 → 글자(en · ja · zh · zh-TW · vi · th · ru · fr · mn · ar). 저장할 때 번역해 넣는다';

-- 2) 다시 온 손님 잇기
ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS visitor_key UUID NULL;

CREATE INDEX IF NOT EXISTS chat_sessions_visitor_key_idx ON public.chat_sessions (visitor_key) WHERE visitor_key IS NOT NULL;

COMMENT ON COLUMN public.chat_sessions.visitor_key IS
  '손님 브라우저에 둔 무작위 값(localStorage liv-chat-visitor-v1) — 새 대화가 만들어져도 같은 손님의 이전 상담을 잇는다';

-- 3) 직원 확인 목록
ALTER TABLE public.chat_ai_turns
  ADD COLUMN IF NOT EXISTS staff_checks_ko TEXT[] NULL;

COMMENT ON COLUMN public.chat_ai_turns.staff_checks_ko IS
  'AI 가 낸 「직원 확인 필요」 항목 — 질문 하나에 항목 하나. Slack 빨간 막대에 목록으로 올라간다';

-- ============================================
-- 되돌리기 (필요할 때만 손으로):
--   ALTER TABLE public.chat_ai_turns DROP COLUMN IF EXISTS staff_checks_ko;
--   DROP INDEX IF EXISTS public.chat_sessions_visitor_key_idx;
--   ALTER TABLE public.chat_sessions DROP COLUMN IF EXISTS visitor_key;
--   DROP TABLE IF EXISTS public.event_price_rows;
-- ============================================

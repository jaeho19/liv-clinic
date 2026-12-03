-- ============================================
-- 052: 리브 CRM 12번 묶음 — 가격표 한 곳 관리(금액 원본 = CRM 수가표)
-- ============================================
-- (리브 CRM 저장소 docs/crm-inbox.md 의 약속, docs/HANDOFF.md §7.23 의 12번 묶음)
-- 2026-12-03 사용자 결정: 금액의 원본은 원내 CRM 의 수가표다. 홈페이지 가격 줄(시술 페이지 가격표 · /pricing · 채팅 AI 가격 줄 ·
-- 첫방문 체험가)마다 CRM 에서 수가표 품목을 짝지어 두고, 병원설정 권한이 있는 직원이 [홈페이지에 반영]으로 승인한 금액만
-- CRM 이 이 표에 올린다. 홈페이지는 이 표에 금액이 있는 줄만 코드 금액 대신 이 금액을 쓴다(채팅 AI 5분 · 화면 한 시간 안).
-- 이름 · 10개 언어 번역 · '~부터' 표시 · 유효 기간은 여전히 홈페이지 코드에 있다. 금액만 여기 있다.
--
-- 이 표에는 공개 가격(가격 줄의 key 와 금액, 승인 시각)만 있다 — 환자 자료 · 수가표의 다른 품목 · 품목 코드는 없다.
-- CRM(crm_bridge, 049)은 이 표만 읽고 · 넣고 · 고치고 · 지운다. anon · authenticated 는 읽기만 한다(홈페이지 화면이 공개 키로 읽는다).
-- CRM 이 부르는 모양(전달함 연결과 같은 키):
--   GET    /rest/v1/crm_public_prices?select=price_key,amount,approved_at&limit=5000
--   POST   /rest/v1/crm_public_prices?on_conflict=price_key   (Prefer: resolution=merge-duplicates,return=minimal, 본문 [{price_key, amount, approved_at}])
--   DELETE /rest/v1/crm_public_prices?price_key=in.("a.b","c.d")
--
-- 추가형 · 멱등이다(다시 돌려도 된다). 049 가 먼저 적용돼 있어야 한다(crm_bridge 역할).
-- 적용 전에도 홈페이지는 그대로 돈다 — 표를 읽지 못하면 코드 금액을 쓴다(로그 한 줄). CRM 은 금액 올리기만 실패한다.
-- 검증 · 적용: scripts/_db/run-052.mjs (기본은 트랜잭션 안에서 검증만 하고 되돌린다)
-- 되돌리기: 맨 아래 주석
-- ============================================

-- 1) 표
CREATE TABLE IF NOT EXISTS public.crm_public_prices (
  price_key   TEXT        PRIMARY KEY CHECK (price_key ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$'),
  amount      BIGINT      NOT NULL CHECK (amount > 0 AND amount < 10000000000),
  approved_at TIMESTAMPTZ NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2) 고칠 때 updated_at 을 지금으로(CRM 의 upsert 는 세 칸만 보낸다)
CREATE OR REPLACE FUNCTION public.crm_public_prices_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS crm_public_prices_touch ON public.crm_public_prices;
CREATE TRIGGER crm_public_prices_touch
  BEFORE UPDATE ON public.crm_public_prices
  FOR EACH ROW EXECUTE FUNCTION public.crm_public_prices_touch();

-- 3) 권한. Supabase 는 public 의 새 표를 anon · authenticated 에게 모두 열어 준다 — 읽기만 남긴다.
REVOKE ALL ON public.crm_public_prices FROM PUBLIC, anon, authenticated, crm_bridge;
GRANT SELECT ON public.crm_public_prices TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_public_prices TO crm_bridge;
GRANT ALL ON public.crm_public_prices TO service_role;
REVOKE ALL ON FUNCTION public.crm_public_prices_touch() FROM PUBLIC, anon, authenticated, crm_bridge;

-- 4) 행 보안
ALTER TABLE public.crm_public_prices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone reads CRM public prices" ON public.crm_public_prices;
CREATE POLICY "Anyone reads CRM public prices" ON public.crm_public_prices
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "crm_bridge reads public prices" ON public.crm_public_prices;
CREATE POLICY "crm_bridge reads public prices" ON public.crm_public_prices
  FOR SELECT TO crm_bridge USING (true);
DROP POLICY IF EXISTS "crm_bridge adds public prices" ON public.crm_public_prices;
CREATE POLICY "crm_bridge adds public prices" ON public.crm_public_prices
  FOR INSERT TO crm_bridge WITH CHECK (true);
DROP POLICY IF EXISTS "crm_bridge updates public prices" ON public.crm_public_prices;
CREATE POLICY "crm_bridge updates public prices" ON public.crm_public_prices
  FOR UPDATE TO crm_bridge USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "crm_bridge removes public prices" ON public.crm_public_prices;
CREATE POLICY "crm_bridge removes public prices" ON public.crm_public_prices
  FOR DELETE TO crm_bridge USING (true);
DROP POLICY IF EXISTS "Service role full access to crm_public_prices" ON public.crm_public_prices;
CREATE POLICY "Service role full access to crm_public_prices" ON public.crm_public_prices
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 5) 코멘트
COMMENT ON TABLE public.crm_public_prices IS
  '리브 CRM 이 승인해 올린 공개 가격 — 홈페이지 가격 줄 key 와 금액(부가세 별도, 원)뿐. 금액이 있는 줄은 홈페이지(채팅 AI · 시술 페이지 · /pricing · 첫방문 체험가)가 코드 금액 대신 쓴다. CRM(crm_bridge)이 쓰고 누구나 읽는다';
COMMENT ON ROLE crm_bridge IS
  '리브 CRM 원내 서버 전용 — crm_inbox 읽기와 delivered_at · crm_note 고치기, crm_results 쓰기(049), marketing_campaigns 광고비 다섯 칸 읽기(051), crm_public_prices 쓰기(052, 공개 가격)만 한다';

-- PostgREST 가 새 표를 바로 보게 한다
NOTIFY pgrst, 'reload schema';

-- ============================================
-- 되돌리기(필요할 때만. 홈페이지는 코드 금액으로 돌아간다):
--   DROP TABLE IF EXISTS public.crm_public_prices;
--   DROP FUNCTION IF EXISTS public.crm_public_prices_touch();
--   COMMENT ON ROLE crm_bridge IS '리브 CRM 원내 서버 전용 — crm_inbox 읽기와 delivered_at · crm_note 고치기, crm_results 쓰기만 한다';
--   NOTIFY pgrst, 'reload schema';
-- ============================================

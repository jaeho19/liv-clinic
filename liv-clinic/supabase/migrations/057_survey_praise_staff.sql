-- ============================================
-- 057: 만족도 설문 「칭찬하고 싶은 직원」 (사용자 요청 2027-01-01, 직원 포상용)
-- 선택 문항이라 비어 있을 수 있고, 그 전에 받은 응답은 모두 NULL 이다.
-- 코드 배포보다 먼저 적용한다 — 새 코드는 이 열에 값을 넣으므로 열이 없으면 설문 제출이 실패한다.
-- 열만 더하므로 먼저 적용해도 지금 운영 중인 코드에는 영향이 없다. 다시 돌려도 결과가 같다.
-- 글자 수 한도는 src/lib/survey/questions.ts 의 PRAISE_STAFF_MAX 와 같다.
-- ============================================

ALTER TABLE public.survey_responses
  ADD COLUMN IF NOT EXISTS praise_staff TEXT NULL;

ALTER TABLE public.survey_responses
  DROP CONSTRAINT IF EXISTS survey_responses_praise_staff_length;
ALTER TABLE public.survey_responses
  ADD CONSTRAINT survey_responses_praise_staff_length
  CHECK (praise_staff IS NULL OR char_length(praise_staff) <= 200);

COMMENT ON COLUMN public.survey_responses.praise_staff IS
  '칭찬하고 싶은 직원 — 손님이 적은 글 그대로(이름이나 직책, 이유). 2027-01-01 문항 추가, 그 전 응답은 NULL.';

NOTIFY pgrst, 'reload schema';

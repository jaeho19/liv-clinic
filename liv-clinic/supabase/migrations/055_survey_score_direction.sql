-- ============================================
-- 055: 만족도 설문 점수 방향 바꾸기 (사용자 요청 2026-12-30)
--   버전 2: 매우 그렇다 = 5점 … 전혀 아니다 = 1점
--   버전 3: 매우 그렇다 = 1점 … 전혀 아니다 = 5점 (설문 화면의 단추 번호와 같다)
--
-- 버전 2 응답의 ratings 값과 recommend 를 6 - 값으로 바꾸고 버전을 3으로 올린다.
-- 뜻은 그대로다 — 「매우 그렇다」로 답한 응답은 바꾼 뒤에도 「매우 그렇다」다.
-- 버전 3이 된 줄은 다시 건드리지 않으므로 여러 번 돌려도 결과가 같다.
--
-- 코드 배포 뒤에 적용한다. 새 코드는 버전 3만 읽고, 배포 전에 열어 둔 화면이 보낸 버전 2 응답은
-- 서버가 뒤집어 버전 3으로 넣는다(src/lib/survey/schema.ts). 그래서 적용 전까지 관리자 화면에
-- 옛 응답이 잠깐 보이지 않을 뿐 틀린 숫자는 나오지 않는다.
-- 버전 1(종합 평가 0~10점, 시험 응답)은 그대로 둔다.
--
-- 적용: 루트 apply-migration-055.mjs (기본은 미리 보기, --commit 으로 실제 적용, 적용 전에 백업 파일을 남긴다).
-- 되돌리기: 백업 파일로 apply-migration-055.mjs --restore <파일> --commit.
-- ============================================

UPDATE public.survey_responses AS r
SET ratings = COALESCE(
      (
        SELECT jsonb_object_agg(
                 e.key,
                 CASE
                   WHEN jsonb_typeof(e.value) = 'number' AND e.value::text IN ('1', '2', '3', '4', '5')
                     THEN to_jsonb(6 - (e.value::text)::int)
                   ELSE e.value
                 END
               )
        FROM jsonb_each(r.ratings) AS e
      ),
      '{}'::jsonb
    ),
    recommend = 6 - r.recommend,
    survey_version = 3
WHERE r.survey_version = 2
  AND r.recommend BETWEEN 1 AND 5;

COMMENT ON COLUMN public.survey_responses.ratings IS
  '평가 문항 id → 1~5점. 버전 3부터 1 = 매우 그렇다 … 5 = 전혀 아니다. 답하지 않은 문항·넘긴 파트의 문항은 키가 없다.';
COMMENT ON COLUMN public.survey_responses.recommend IS
  '종합 평가(추천). 버전 3: 1 = 꼭 추천함 … 5 = 전혀 추천 안 함. 버전 1(시험 응답)은 0~10점.';
COMMENT ON COLUMN public.survey_responses.survey_version IS
  '문항과 점수 방향의 버전(src/lib/survey/questions.ts SURVEY_VERSION). 3 = 매우 그렇다가 1점. 2(매우 그렇다가 5점)는 055 가 모두 3으로 옮겼다.';

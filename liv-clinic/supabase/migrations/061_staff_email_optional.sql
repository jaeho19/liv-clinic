-- 061: 직원 명단에서 이메일을 적지 않아도 되게 한다 (사용자 요청 2027-01-02)
--
-- 직원 이름은 「설정 > 직원 관리」에서 추가하고 지운다. 이름만 알면 추가할 수 있어야 해서 이메일의 필수를 푼다.
-- UNIQUE 는 그대로다. 비워 두면 NULL 이라 서로 겹치지 않는다.
-- 코드 배포보다 먼저 적용한다. 먼저 적용해도 지금 운영 중인 코드에는 영향이 없다. 다시 돌려도 결과가 같다.

ALTER TABLE public.staff_members ALTER COLUMN email DROP NOT NULL;

NOTIFY pgrst, 'reload schema';

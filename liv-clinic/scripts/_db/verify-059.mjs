// 059 검증 — 트랜잭션 안에서 새 칸의 꼴 · 기본값 · 쓰고 읽기가 설계대로인지 본다.
// q(sql, params) → rows 배열을 돌려주는 함수만 받는다. run-059.mjs 가 pg 로 감싸 넘긴다.
// 넣은 행은 끝에 지운다(호출한 쪽이 트랜잭션을 되돌리든 확정하든 남지 않는다).

export async function verify059(q, log = console.log) {
  const fails = [];
  const check = (name, cond, detail) => {
    log(`[verify] ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ` — ${JSON.stringify(detail)}`}`);
    if (!cond) fails.push(name);
  };

  const cols = await q(
    `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'chat_sessions'
        AND column_name IN ('linked_messenger_channel', 'linked_messenger_name', 'linked_messenger_at', 'ai_summaries')`
  );
  const col = (name) => cols.find((c) => c.column_name === name);
  check('linked_messenger_channel: text · NULL 허용', col('linked_messenger_channel')?.data_type === 'text' && col('linked_messenger_channel')?.is_nullable === 'YES', col('linked_messenger_channel'));
  check('linked_messenger_name: text · NULL 허용', col('linked_messenger_name')?.data_type === 'text' && col('linked_messenger_name')?.is_nullable === 'YES', col('linked_messenger_name'));
  check(
    'linked_messenger_at: timestamptz · NULL 허용',
    col('linked_messenger_at')?.data_type === 'timestamp with time zone' && col('linked_messenger_at')?.is_nullable === 'YES',
    col('linked_messenger_at')
  );
  check(
    "ai_summaries: jsonb · NOT NULL · 기본값 '[]'",
    col('ai_summaries')?.data_type === 'jsonb' && col('ai_summaries')?.is_nullable === 'NO' && String(col('ai_summaries')?.column_default ?? '').startsWith("'[]'"),
    col('ai_summaries')
  );

  const [before] = await q('SELECT count(*)::int AS n, count(*) FILTER (WHERE ai_summaries = \'[]\'::jsonb)::int AS empty FROM public.chat_sessions');
  check('이미 있던 대화: ai_summaries 가 모두 빈 목록으로 채워졌거나 값이 있다(NULL 없음)', before.n >= before.empty, before);

  const [s] = await q(
    "INSERT INTO public.chat_sessions (visitor_locale, visitor_name) VALUES ('en', 'Verify 059') RETURNING id, linked_messenger_channel, linked_messenger_name, linked_messenger_at, ai_summaries"
  );
  check(
    '새 대화: 메신저 이름은 비어 있고 요약은 빈 목록',
    s.linked_messenger_channel === null && s.linked_messenger_name === null && s.linked_messenger_at === null && Array.isArray(s.ai_summaries) && s.ai_summaries.length === 0,
    s
  );

  const [linked] = await q(
    "UPDATE public.chat_sessions SET linked_messenger_channel = 'wechat', linked_messenger_name = '小雨', linked_messenger_at = now() WHERE id = $1 RETURNING linked_messenger_channel, linked_messenger_name, linked_messenger_at",
    [s.id]
  );
  check('메신저 이름 적기: 한자 이름이 그대로 들어간다', linked.linked_messenger_channel === 'wechat' && linked.linked_messenger_name === '小雨' && linked.linked_messenger_at !== null, linked);

  const entry = { at: '2026-12-18T07:30:00Z', from: '2026-12-18T07:21:00Z', asked: '울쎄라 가격', answered: '이벤트가 안내', todo: '' };
  const [saved] = await q('UPDATE public.chat_sessions SET ai_summaries = $2::jsonb WHERE id = $1 RETURNING ai_summaries', [s.id, JSON.stringify([entry])]);
  check('요약 적기: 목록에 한 개가 들어가고 내용이 그대로다', Array.isArray(saved.ai_summaries) && saved.ai_summaries.length === 1 && saved.ai_summaries[0].asked === '울쎄라 가격', saved);

  await q('DELETE FROM public.chat_sessions WHERE id = $1', [s.id]);
  const [left] = await q('SELECT count(*)::int AS n FROM public.chat_sessions WHERE id = $1', [s.id]);
  check('정리: 넣은 대화를 지웠다', left.n === 0, left);

  return { ok: fails.length === 0, fails };
}

// 054 검증 — 이벤트 가격 줄 표(권한 · 제약 · 이벤트를 지우면 같이 지워지는지)와 새 칸 두 개의 꼴을 본다.
// q(sql, params) → rows 배열을 돌려주는 함수만 받는다. run-054.mjs 가 pg 로 감싸 넘긴다.
// 넣은 행은 저장점으로 되돌린다(호출한 쪽이 트랜잭션을 되돌리든 확정하든 남지 않는다). 트랜잭션 안에서 불러야 한다.

export async function verify054(q, log = console.log) {
  const fails = [];
  const check = (name, cond, detail) => {
    log(`[verify] ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ` — ${JSON.stringify(detail)}`}`);
    if (!cond) fails.push(name);
  };
  const one = async (sql, params) => (await q(sql, params))[0];
  const rejects = async (fn) => {
    await q('SAVEPOINT verify_054_try');
    try {
      await fn();
      await q('RELEASE SAVEPOINT verify_054_try');
      return false;
    } catch {
      await q('ROLLBACK TO SAVEPOINT verify_054_try');
      return true;
    }
  };

  // 1) 표 · 권한
  const t = await one(`SELECT to_regclass('public.event_price_rows') IS NOT NULL AS ok`);
  check('event_price_rows 표가 있음', t.ok === true, t);
  const rls = await one(`SELECT relrowsecurity AS ok FROM pg_class WHERE oid = 'public.event_price_rows'::regclass`);
  check('행 보안이 켜져 있음', rls.ok === true, rls);
  for (const role of ['anon', 'authenticated']) {
    for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      const r = await one(`SELECT has_table_privilege($1, 'public.event_price_rows', $2) AS ok`, [role, p]);
      check(`${role} 는 ${p} 하지 못함`, r.ok === false, r);
    }
  }
  const svc = await one(`SELECT has_table_privilege('service_role', 'public.event_price_rows', 'SELECT, INSERT, UPDATE, DELETE') AS ok`);
  check('service_role 은 읽고 쓸 수 있음', svc.ok === true, svc);

  // 2) 새 칸의 꼴
  const key = await one(
    "SELECT data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chat_sessions' AND column_name = 'visitor_key'"
  );
  check('chat_sessions.visitor_key: uuid · NULL 허용', key?.data_type === 'uuid' && key?.is_nullable === 'YES', key);
  const checks = await one(
    "SELECT data_type, udt_name, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'chat_ai_turns' AND column_name = 'staff_checks_ko'"
  );
  check('chat_ai_turns.staff_checks_ko: text[] · NULL 허용', checks?.udt_name === '_text' && checks?.is_nullable === 'YES', checks);

  // 3) 실제로 넣어 본다 — 저장점 안에서
  await q('SAVEPOINT verify_054');
  try {
    const ev = await one(
      "INSERT INTO public.events (slug, title_ko, start_date, end_date, is_published) VALUES ('verify-054-event', '검증 054', '2026-12-01', '2026-12-31', false) RETURNING id"
    );
    const row = await one(
      `INSERT INTO public.event_price_rows (event_id, sort_order, label_ko, amount, includes, benefit_stack, labels)
       VALUES ($1, 1, '(한정특가) 검증 줄', 1000000, ARRAY['ulthera.name'], 'ask', '{"en":"(Limited offer) verify row"}'::jsonb)
       RETURNING id, unit, notes, note_ko`,
      [ev.id]
    );
    check('줄을 넣으면 기본값: unit fixed · notes {} · note_ko NULL', row.unit === 'fixed' && JSON.stringify(row.notes) === '{}' && row.note_ko === null, row);

    check('금액 0 은 막는다', await rejects(() => q(`INSERT INTO public.event_price_rows (event_id, label_ko, amount) VALUES ($1, 'x', 0)`, [ev.id])), null);
    check('빈 이름은 막는다', await rejects(() => q(`INSERT INTO public.event_price_rows (event_id, label_ko, amount) VALUES ($1, '  ', 1000)`, [ev.id])), null);
    check('모르는 5% 값은 막는다', await rejects(() => q(`INSERT INTO public.event_price_rows (event_id, label_ko, amount, benefit_stack) VALUES ($1, 'x', 1000, 'maybe')`, [ev.id])), null);
    check('모르는 unit 은 막는다', await rejects(() => q(`INSERT INTO public.event_price_rows (event_id, label_ko, amount, unit) VALUES ($1, 'x', 1000, 'range')`, [ev.id])), null);
    check('없는 이벤트의 줄은 막는다', await rejects(() => q(`INSERT INTO public.event_price_rows (event_id, label_ko, amount) VALUES (gen_random_uuid(), 'x', 1000)`)), null);

    await q('DELETE FROM public.events WHERE id = $1', [ev.id]);
    const left = await one('SELECT count(*)::int AS n FROM public.event_price_rows WHERE event_id = $1', [ev.id]);
    check('이벤트를 지우면 그 줄도 지워진다', left.n === 0, left);

    const s = await one(
      "INSERT INTO public.chat_sessions (visitor_locale, visitor_name, visitor_key) VALUES ('en', 'Verify 054', gen_random_uuid()) RETURNING id, visitor_key"
    );
    check('대화에 visitor_key 를 넣을 수 있다', typeof s.visitor_key === 'string' && s.visitor_key.length === 36, s);
    const turn = await one(
      "INSERT INTO public.chat_ai_turns (session_id, outcome, staff_checks_ko) VALUES ($1, 'sent', ARRAY['대표원장 지정 추가 비용 여부', '울쎄라 프라임 300샷 가격']) RETURNING staff_checks_ko",
      [s.id]
    );
    check('AI 차례에 직원 확인 목록을 넣을 수 있다', Array.isArray(turn.staff_checks_ko) && turn.staff_checks_ko.length === 2, turn);
    const plain = await one("INSERT INTO public.chat_ai_turns (session_id, outcome) VALUES ($1, 'sent') RETURNING staff_checks_ko", [s.id]);
    check('목록 없이 넣으면 NULL', plain.staff_checks_ko === null, plain);
  } finally {
    await q('ROLLBACK TO SAVEPOINT verify_054');
  }
  const leftover = await one("SELECT (SELECT count(*) FROM public.events WHERE slug = 'verify-054-event')::int AS e, (SELECT count(*) FROM public.chat_sessions WHERE visitor_name = 'Verify 054')::int AS s");
  check('정리: 검증용 줄이 남지 않았다', leftover.e === 0 && leftover.s === 0, leftover);

  return { ok: fails.length === 0, fails };
}

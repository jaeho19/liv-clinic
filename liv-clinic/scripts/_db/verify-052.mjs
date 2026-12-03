// 052 검증 — crm_bridge 가 crm_public_prices 만 읽고 · 넣고 · 고치고 · 지우며(CRM 이 부르는 모양 그대로),
// anon · authenticated 는 읽기만 하고, 잘못된 key · 금액은 표가 막는지 본다.
// q(sql, params) → rows 배열을 돌려주는 함수만 받는다. run-052.mjs 가 pg 로 감싸 넘긴다.
// 넣은 행은 저장점으로 되돌린다(호출한 쪽이 트랜잭션을 되돌리든 확정하든 남지 않는다). 트랜잭션 안에서 불러야 한다.

export async function verify052(q, log = console.log) {
  const fails = [];
  const check = (name, cond, detail) => {
    log(`[verify] ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ` — ${JSON.stringify(detail)}`}`);
    if (!cond) fails.push(name);
  };
  const one = async (sql, params) => (await q(sql, params))[0];
  const fails_ = async (fn) => {
    await q('SAVEPOINT verify_052_try');
    try {
      await fn();
      await q('RELEASE SAVEPOINT verify_052_try');
      return false;
    } catch {
      await q('ROLLBACK TO SAVEPOINT verify_052_try');
      return true;
    }
  };

  // 1) 표 · 권한 · 정책
  const t = await one(`SELECT to_regclass('public.crm_public_prices') IS NOT NULL AS ok`);
  check('crm_public_prices 표가 있음', t.ok === true, t);
  const rls = await one(`SELECT relrowsecurity AS ok FROM pg_class WHERE oid = 'public.crm_public_prices'::regclass`);
  check('행 보안이 켜져 있음', rls.ok === true, rls);
  for (const p of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
    const r = await one(`SELECT has_table_privilege('crm_bridge', 'public.crm_public_prices', $1) AS ok`, [p]);
    check(`crm_bridge 가 ${p} 할 수 있음`, r.ok === true, r);
  }
  for (const role of ['anon', 'authenticated']) {
    const r = await one(`SELECT has_table_privilege($1, 'public.crm_public_prices', 'SELECT') AS ok`, [role]);
    check(`${role} 가 읽을 수 있음`, r.ok === true, r);
    for (const p of ['INSERT', 'UPDATE', 'DELETE']) {
      const w = await one(`SELECT has_table_privilege($1, 'public.crm_public_prices', $2) AS ok`, [role, p]);
      check(`${role} 는 ${p} 하지 못함`, w.ok === false, w);
    }
  }
  const pol = await one(`SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND tablename = 'crm_public_prices'`);
  check('행 보안 정책 6개', pol.n === 6, pol);
  // crm_bridge 가 다른 표를 새로 얻지 않았는지(049 의 두 표와 051 의 광고비 칸 말고)
  const other = await q(`SELECT table_name, privilege_type FROM information_schema.role_table_grants
    WHERE grantee = 'crm_bridge' AND table_schema = 'public' AND table_name NOT IN ('crm_inbox', 'crm_results', 'crm_public_prices')`);
  check('crm_bridge 의 다른 표 권한이 늘지 않음', other.length === 0, other);

  // 2) 실제로 역할을 바꿔 CRM 이 부르는 모양대로 해 본다
  await q('SAVEPOINT verify_052');
  try {
    await q('SET LOCAL ROLE crm_bridge');
    // POST ?on_conflict=price_key + Prefer: resolution=merge-duplicates 와 같은 SQL
    const upsert = (key, amount) => q(
      `INSERT INTO public.crm_public_prices (price_key, amount, approved_at) VALUES ($1, $2, now())
       ON CONFLICT (price_key) DO UPDATE SET amount = EXCLUDED.amount, approved_at = EXCLUDED.approved_at`, [key, amount]);
    await upsert('verify052.name.a', 780000);
    await upsert('verify052.name.b', 1170000);
    const first = await one(`SELECT updated_at FROM public.crm_public_prices WHERE price_key = 'verify052.name.a'`);
    await upsert('verify052.name.a', 800000);
    const rows = await q(`SELECT price_key, amount, approved_at, updated_at FROM public.crm_public_prices WHERE price_key LIKE 'verify052.%' ORDER BY price_key`);
    check('crm_bridge 가 넣고 같은 key 로 다시 넣으면 금액이 바뀜', rows.length === 2 && Number(rows[0].amount) === 800000 && Number(rows[1].amount) === 1170000, rows);
    check('고친 줄의 updated_at 이 채워짐', rows[0].updated_at !== null && first.updated_at !== null, rows[0]);
    await q(`DELETE FROM public.crm_public_prices WHERE price_key IN ('verify052.name.b')`);
    const left = await q(`SELECT price_key FROM public.crm_public_prices WHERE price_key LIKE 'verify052.%'`);
    check('crm_bridge 가 지울 수 있음', left.length === 1 && left[0].price_key === 'verify052.name.a', left);
    const badKey = await fails_(() => upsert('bad key; drop', 1000));
    check('모양이 틀린 key 는 표가 막음', badKey, null);
    const zero = await fails_(() => upsert('verify052.name.c', 0));
    check('0원은 표가 막음', zero, null);
    const huge = await fails_(() => upsert('verify052.name.d', 10000000000));
    check('100억 원 이상은 표가 막음', huge, null);
    await q('RESET ROLE');
    await q('SET LOCAL ROLE anon');
    const seen = await q(`SELECT price_key, amount FROM public.crm_public_prices WHERE price_key LIKE 'verify052.%'`);
    check('anon 이 읽을 수 있음', seen.length === 1 && Number(seen[0].amount) === 800000, seen);
    const anonWrite = await fails_(() => q(`INSERT INTO public.crm_public_prices (price_key, amount, approved_at) VALUES ('verify052.name.e', 1000, now())`));
    check('anon 은 넣지 못함', anonWrite, null);
    const anonDelete = await fails_(() => q(`DELETE FROM public.crm_public_prices WHERE price_key LIKE 'verify052.%'`));
    check('anon 은 지우지 못함', anonDelete, null);
    await q('RESET ROLE');
  } finally {
    await q('ROLLBACK TO SAVEPOINT verify_052');
  }
  return { ok: fails.length === 0, fails };
}

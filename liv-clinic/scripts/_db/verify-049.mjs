// 049 검증 — 전달함 두 표, CRM 전용 역할(crm_bridge)의 권한, 넣기 함수와 결과 함수가 설계대로인지 본다.
// q(sql, params) → rows 배열을 돌려주는 함수만 받는다. run-049.mjs 가 pg 로 감싸 넘긴다.
// 역할을 바꿔 보지 않고 권한 함수(has_table_privilege 등)로 본다 — 운영 DB에서 SET ROLE 이 막혀 있어도 돈다.
// 넣은 행은 끝에 지운다(호출한 쪽이 트랜잭션을 되돌리든 확정하든 남지 않는다). 트랜잭션 안에서 불러야 한다(저장점을 쓴다).

export async function verify049(q, log = console.log) {
  const fails = [];
  const check = (name, cond, detail) => {
    log(`[verify] ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ` — ${JSON.stringify(detail)}`}`);
    if (!cond) fails.push(name);
  };
  const one = async (sql, params) => (await q(sql, params))[0];

  // 1) 표와 행 보안
  const tables = await q(
    "SELECT c.relname, c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname IN ('crm_inbox', 'crm_results') ORDER BY 1"
  );
  check('표 두 개(crm_inbox · crm_results)와 행 보안', tables.length === 2 && tables.every((t) => t.rls === true), tables);

  const cols = await q(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND ((table_name = 'consultation_requests' AND column_name IN ('ad_consent', 'ad_consent_at', 'page_locale')) OR (table_name = 'chat_sessions' AND column_name IN ('ad_consent', 'ad_consent_at')) OR (table_name = 'chat_bookings' AND column_name IN ('crm_state', 'crm_visit_at', 'crm_hold_until', 'crm_updated_at')))"
  );
  check('새 칸 9개(광고 수신 동의 · 신청 페이지 언어 · CRM 결과)', cols.length === 9, cols);

  // 2) 전용 역할의 권한 — 두 표 말고는 아무것도 없다
  const role = await one("SELECT rolcanlogin, rolinherit, rolbypassrls, rolsuper FROM pg_roles WHERE rolname = 'crm_bridge'");
  check('crm_bridge: 로그인 없음 · 행 보안 우회 없음', role && !role.rolcanlogin && !role.rolbypassrls && !role.rolsuper, role);
  const member = await one("SELECT pg_has_role('authenticator', 'crm_bridge', 'MEMBER') AS m");
  check('API(authenticator)가 crm_bridge 로 바꿀 수 있다', member?.m === true, member);

  const priv = await one(`SELECT
      has_table_privilege('crm_bridge', 'public.crm_inbox', 'SELECT') AS inbox_select,
      has_table_privilege('crm_bridge', 'public.crm_inbox', 'INSERT') AS inbox_insert,
      has_table_privilege('crm_bridge', 'public.crm_inbox', 'DELETE') AS inbox_delete,
      has_column_privilege('crm_bridge', 'public.crm_inbox', 'delivered_at', 'UPDATE') AS inbox_upd_delivered,
      has_column_privilege('crm_bridge', 'public.crm_inbox', 'crm_note', 'UPDATE') AS inbox_upd_note,
      has_column_privilege('crm_bridge', 'public.crm_inbox', 'payload', 'UPDATE') AS inbox_upd_payload,
      has_column_privilege('crm_bridge', 'public.crm_inbox', 'version', 'UPDATE') AS inbox_upd_version,
      has_table_privilege('crm_bridge', 'public.crm_results', 'SELECT') AS results_select,
      has_table_privilege('crm_bridge', 'public.crm_results', 'INSERT') AS results_insert,
      has_table_privilege('crm_bridge', 'public.crm_results', 'UPDATE') AS results_update,
      has_table_privilege('crm_bridge', 'public.crm_results', 'DELETE') AS results_delete,
      has_function_privilege('crm_bridge', 'public.crm_inbox_put(jsonb)', 'EXECUTE') AS put_exec,
      has_function_privilege('crm_bridge', 'public.crm_chat_results_pending(integer)', 'EXECUTE') AS pending_exec`);
  check(
    'crm_bridge: crm_inbox 는 읽기와 delivered_at · crm_note 고치기만',
    priv.inbox_select && priv.inbox_upd_delivered && priv.inbox_upd_note && !priv.inbox_insert && !priv.inbox_delete && !priv.inbox_upd_payload && !priv.inbox_upd_version,
    priv
  );
  check(
    'crm_bridge: crm_results 는 읽기 · 넣기 · 고치기(지우기 없음)',
    priv.results_select && priv.results_insert && priv.results_update && !priv.results_delete,
    priv
  );
  check('crm_bridge: 넣기 함수 · 결과 함수를 부르지 못한다', !priv.put_exec && !priv.pending_exec, priv);

  const others = await q(
    "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p') AND c.relname NOT IN ('crm_inbox', 'crm_results') AND (has_table_privilege('crm_bridge', c.oid, 'SELECT') OR has_table_privilege('crm_bridge', c.oid, 'INSERT') OR has_table_privilege('crm_bridge', c.oid, 'UPDATE') OR has_table_privilege('crm_bridge', c.oid, 'DELETE'))"
  );
  check('crm_bridge: 다른 표는 하나도 읽거나 쓰지 못한다', others.length === 0, others.map((o) => o.relname));

  const openToWeb = await one(`SELECT
      has_table_privilege('anon', 'public.crm_inbox', 'SELECT') OR has_table_privilege('authenticated', 'public.crm_inbox', 'SELECT')
      OR has_table_privilege('anon', 'public.crm_results', 'SELECT') OR has_table_privilege('authenticated', 'public.crm_results', 'SELECT')
      OR has_table_privilege('anon', 'public.crm_results', 'INSERT') OR has_table_privilege('authenticated', 'public.crm_inbox', 'INSERT')
      OR has_function_privilege('anon', 'public.crm_inbox_put(jsonb)', 'EXECUTE')
      OR has_function_privilege('authenticated', 'public.crm_inbox_put(jsonb)', 'EXECUTE')
      OR has_function_privilege('anon', 'public.crm_chat_results_pending(integer)', 'EXECUTE') AS open`);
  check('anon · authenticated: 두 표와 두 함수에 닿지 못한다', openToWeb.open === false, openToWeb);

  const svc = await one(`SELECT
      has_table_privilege('service_role', 'public.crm_inbox', 'INSERT') AND has_table_privilege('service_role', 'public.crm_results', 'SELECT')
      AND has_function_privilege('service_role', 'public.crm_inbox_put(jsonb)', 'EXECUTE')
      AND has_function_privilege('service_role', 'public.crm_chat_results_pending(integer)', 'EXECUTE') AS ok`);
  check('service_role: 넣기 · 읽기 · 두 함수', svc.ok === true, svc);

  const policies = await q(
    "SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('crm_inbox', 'crm_results') ORDER BY 1, 2"
  );
  check('행 보안 정책 7개', policies.length === 7, policies);

  // 3) 넣기 함수 — 같은 내용은 한 번만, 바뀌었다가 되돌아온 내용은 다시, 판은 1밀리초 이상씩 커진다
  const ext = `verify-049-${Date.now()}`;
  const put = async (items) =>
    (await one('SELECT public.crm_inbox_put($1::jsonb) AS n', [JSON.stringify(items)])).n;
  const A = { name: 'Verify A', applied_at: '2026-12-02T01:00:00.000Z' };
  const B = { applied_at: '2026-12-02T01:00:00.000Z', name: 'Verify B' };
  const n1 = await put([{ kind: 'consultation', external_id: ext, payload: A }]);
  const n2 = await put([{ kind: 'consultation', external_id: ext, payload: { applied_at: A.applied_at, name: A.name } }]);
  check('같은 내용(칸 순서만 다름)은 한 번만 넣는다', n1 === 1 && n2 === 0, { n1, n2 });
  const n3 = await put([
    { kind: 'consultation', external_id: ext, payload: B },
    { kind: 'chat_booking', external_id: ext, payload: B },
  ]);
  const n4 = await put([{ kind: 'consultation', external_id: ext, payload: A }]);
  check('바뀐 내용 · 다른 종류 · 되돌아온 내용은 넣는다', n3 === 2 && n4 === 1, { n3, n4 });
  const rows = await q(
    "SELECT payload->>'name' AS name, to_char(version AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS.US') AS v, delivered_at FROM public.crm_inbox WHERE kind = 'consultation' AND external_id = $1 ORDER BY id",
    [ext]
  );
  const versions = rows.map((r) => Date.parse(`${r.v}Z`));
  const msOnly = rows.every((r) => r.v.endsWith('000'));
  const increasing = versions.every((t, i) => i === 0 || t - versions[i - 1] >= 1);
  check(
    '판: 밀리초로 자르고 1밀리초 이상씩 커진다 · 처음엔 가져가지 않은 줄',
    rows.length === 3 && rows.map((r) => r.name).join(',') === 'Verify A,Verify B,Verify A' && msOnly && increasing && rows.every((r) => r.delivered_at === null),
    rows
  );
  // 오류가 나면 트랜잭션 전체가 멈추므로 저장점 안에서 부르고 되돌린다(run-049 는 트랜잭션 안에서 돈다)
  const fails_ = async (fn) => {
    await q('SAVEPOINT verify_049');
    try {
      await fn();
      await q('RELEASE SAVEPOINT verify_049');
      return false;
    } catch {
      await q('ROLLBACK TO SAVEPOINT verify_049');
      return true;
    }
  };
  check('배열이 아니면 넣지 않고 오류', await fails_(() => put({ kind: 'consultation' })), null);
  check('모르는 종류는 표의 검사에서 막힌다', await fails_(() => put([{ kind: 'other', external_id: ext, payload: A }])), null);

  // 4) 결과 함수 — 아직 옮기지 않은 채팅 가예약의 결과만
  const [s] = await q("INSERT INTO public.chat_sessions (visitor_locale, visitor_name) VALUES ('en', 'Verify 049') RETURNING id");
  const [b] = await q("INSERT INTO public.chat_bookings (session_id, status) VALUES ($1, 'requested') RETURNING id", [s.id]);
  await q(
    "INSERT INTO public.crm_results (kind, external_id, state, visit_at, hold_until, updated_at) VALUES ('chat_booking', $1, 'held', '2026-12-05 14:00', '2026-12-04 10:00', '2026-12-02T02:00:00Z'), ('consultation', $1, 'waiting', NULL, NULL, '2026-12-02T02:00:00Z')",
    [b.id]
  );
  const pending1 = await q('SELECT * FROM public.crm_chat_results_pending(200) WHERE booking_id = $1', [b.id]);
  check(
    '결과 함수: 채팅 가예약의 새 결과를 돌려준다(상담 신청의 결과는 아님)',
    pending1.length === 1 && pending1[0].state === 'held' && pending1[0].visit_at === '2026-12-05 14:00' && pending1[0].prev_state === null && String(pending1[0].session_id) === String(s.id),
    pending1
  );
  await q(
    "UPDATE public.chat_bookings SET crm_state = 'held', crm_visit_at = '2026-12-05 14:00', crm_hold_until = '2026-12-04 10:00', crm_updated_at = '2026-12-02T02:00:00Z' WHERE id = $1",
    [b.id]
  );
  const pending2 = await q('SELECT * FROM public.crm_chat_results_pending(200) WHERE booking_id = $1', [b.id]);
  await q("UPDATE public.crm_results SET state = 'confirmed', hold_until = NULL, updated_at = '2026-12-02T03:00:00Z' WHERE kind = 'chat_booking' AND external_id = $1", [b.id]);
  const pending3 = await q('SELECT * FROM public.crm_chat_results_pending(200) WHERE booking_id = $1', [b.id]);
  check(
    '결과 함수: 옮긴 뒤에는 빠지고, CRM이 다시 쓰면 다시 나온다',
    pending2.length === 0 && pending3.length === 1 && pending3[0].state === 'confirmed' && pending3[0].prev_state === 'held' && pending3[0].prev_visit_at === '2026-12-05 14:00' && pending3[0].prev_hold_until === '2026-12-04 10:00',
    { pending2, pending3 }
  );

  // 정리
  await q("DELETE FROM public.crm_results WHERE external_id IN ($1, $2)", [b.id, ext]);
  await q('DELETE FROM public.crm_inbox WHERE external_id = $1', [ext]);
  await q('DELETE FROM public.chat_sessions WHERE id = $1', [s.id]);
  const left = await one(
    'SELECT (SELECT count(*)::int FROM public.crm_inbox WHERE external_id = $1) + (SELECT count(*)::int FROM public.crm_results WHERE external_id IN ($1, $2)) + (SELECT count(*)::int FROM public.chat_bookings WHERE id::text = $2) AS n',
    [ext, b.id]
  );
  check('정리: 넣은 줄을 모두 지웠다', left.n === 0, left);

  return { ok: fails.length === 0, fails };
}

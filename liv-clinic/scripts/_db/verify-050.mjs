// 050 검증 — 전달함의 접수 양식(kind 'intake'), 유입 통계의 CRM 결과 칸, 상담 신청 결과 함수가 설계대로인지 본다.
// q(sql, params) → rows 배열을 돌려주는 함수만 받는다. run-050.mjs 가 pg 로 감싸 넘긴다.
// 넣은 행은 끝에 지운다(호출한 쪽이 트랜잭션을 되돌리든 확정하든 남지 않는다). 트랜잭션 안에서 불러야 한다(저장점을 쓴다).

export async function verify050(q, log = console.log) {
  const fails = [];
  const check = (name, cond, detail) => {
    log(`[verify] ${cond ? 'ok  ' : 'FAIL'} ${name}${cond ? '' : ` — ${JSON.stringify(detail)}`}`);
    if (!cond) fails.push(name);
  };
  const one = async (sql, params) => (await q(sql, params))[0];
  const fails_ = async (fn) => {
    await q('SAVEPOINT verify_050');
    try {
      await fn();
      await q('RELEASE SAVEPOINT verify_050');
      return false;
    } catch {
      await q('ROLLBACK TO SAVEPOINT verify_050');
      return true;
    }
  };

  // 1) 칸과 색인
  const cols = await q(
    "SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'inflow_leads' AND column_name IN ('crm_state', 'crm_visit_at', 'crm_updated_at')"
  );
  check('유입 통계의 CRM 결과 칸 3개', cols.length === 3, cols);
  const idx = await one("SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'crm_inbox_intake_created'");
  check('접수 양식 지우기 색인', idx.n === 1, idx);

  // 2) 권한 — crm_bridge 는 049 그대로(전달함 읽기와 표시만), 새 함수는 service_role 만
  const priv = await one(`SELECT
      has_table_privilege('crm_bridge', 'public.crm_inbox', 'INSERT') AS inbox_insert,
      has_table_privilege('crm_bridge', 'public.crm_inbox', 'DELETE') AS inbox_delete,
      has_column_privilege('crm_bridge', 'public.crm_inbox', 'payload', 'UPDATE') AS inbox_upd_payload,
      has_table_privilege('crm_bridge', 'public.inflow_leads', 'SELECT') AS leads_select,
      has_function_privilege('crm_bridge', 'public.crm_consultation_results_pending(integer)', 'EXECUTE') AS fn_bridge,
      has_function_privilege('anon', 'public.crm_consultation_results_pending(integer)', 'EXECUTE') AS fn_anon,
      has_function_privilege('authenticated', 'public.crm_consultation_results_pending(integer)', 'EXECUTE') AS fn_auth,
      has_function_privilege('service_role', 'public.crm_consultation_results_pending(integer)', 'EXECUTE') AS fn_svc`);
  check('crm_bridge: 전달함에 넣거나 지우거나 내용을 고치지 못하고 유입 통계를 읽지 못한다', !priv.inbox_insert && !priv.inbox_delete && !priv.inbox_upd_payload && !priv.leads_select, priv);
  check('결과 함수: service_role 만 부른다', priv.fn_svc && !priv.fn_bridge && !priv.fn_anon && !priv.fn_auth, priv);
  const others = await q(
    "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'v', 'm', 'p') AND c.relname NOT IN ('crm_inbox', 'crm_results') AND (has_table_privilege('crm_bridge', c.oid, 'SELECT') OR has_table_privilege('crm_bridge', c.oid, 'INSERT') OR has_table_privilege('crm_bridge', c.oid, 'UPDATE') OR has_table_privilege('crm_bridge', c.oid, 'DELETE'))"
  );
  check('crm_bridge: 다른 표는 여전히 하나도 읽거나 쓰지 못한다', others.length === 0, others.map((o) => o.relname));

  // 3) 전달함 — 접수 양식은 넣고, 모르는 종류는 막는다
  const ext = `verify-050-${Date.now()}`;
  const put = async (items) => (await one('SELECT public.crm_inbox_put($1::jsonb) AS n', [JSON.stringify(items)])).n;
  const n = await put([{ kind: 'intake', external_id: ext, payload: { name: 'Verify 050', applied_at: '2026-12-02T01:00:00.000Z', inflow_choice: 'instagram' } }]);
  check('전달함에 접수 양식(kind intake)을 넣는다', n === 1, { n });
  check('모르는 종류는 여전히 막는다', await fails_(() => put([{ kind: 'other', external_id: ext, payload: { name: 'x', applied_at: '2026-12-02T01:00:00.000Z' } }])), null);
  check('결과 표에는 접수 양식을 쓰지 못한다(결과를 돌려주지 않는다)', await fails_(() => q("INSERT INTO public.crm_results (kind, external_id, state, updated_at) VALUES ('intake', $1, 'waiting', now())", [ext])), null);

  // 4) 결과 함수 — 아직 옮기지 않은 상담 신청의 결과만, 유입 통계의 지금 값과 함께
  const [c] = await q("INSERT INTO public.consultation_requests (name, phone, treatment_type) VALUES ('Verify 050', '01000000000', 'verify') RETURNING id");
  const [l] = await q('INSERT INTO public.inflow_leads (consultation_id, reserved, reserved_date) VALUES ($1, true, $2) RETURNING id', [c.id, '2026-12-01']);
  await q(
    "INSERT INTO public.crm_results (kind, external_id, state, visit_at, hold_until, updated_at) VALUES ('consultation', $1, 'held', '2026-12-05 14:00', '2026-12-04 10:00', '2026-12-02T02:00:00Z'), ('chat_booking', $1, 'confirmed', '2026-12-05 14:00', NULL, '2026-12-02T02:00:00Z')",
    [String(c.id)]
  );
  // 날짜 칸은 드라이버가 Date 로 바꾸므로 글자로 받아 견준다
  const p1 = await q('SELECT lead_id, state, visit_at, prev_state, reserved, reserved_date::text AS rd FROM public.crm_consultation_results_pending(200) WHERE lead_id = $1', [l.id]);
  check(
    '결과 함수: 상담 신청의 새 결과를 유입 통계의 지금 값과 함께 돌려준다(채팅 가예약의 결과는 아님)',
    p1.length === 1 && p1[0].state === 'held' && p1[0].visit_at === '2026-12-05 14:00' && p1[0].prev_state === null && p1[0].reserved === true && p1[0].rd === '2026-12-01',
    p1
  );
  await q("UPDATE public.inflow_leads SET crm_state = 'held', crm_visit_at = '2026-12-05 14:00', crm_updated_at = '2026-12-02T02:00:00Z' WHERE id = $1", [l.id]);
  const p2 = await q('SELECT * FROM public.crm_consultation_results_pending(200) WHERE lead_id = $1', [l.id]);
  await q("UPDATE public.crm_results SET state = 'visited', updated_at = '2026-12-05T06:00:00Z' WHERE kind = 'consultation' AND external_id = $1", [String(c.id)]);
  const p3 = await q('SELECT * FROM public.crm_consultation_results_pending(200) WHERE lead_id = $1', [l.id]);
  check(
    '결과 함수: 옮긴 뒤에는 빠지고, CRM 이 다시 쓰면 다시 나온다',
    p2.length === 0 && p3.length === 1 && p3[0].state === 'visited' && p3[0].prev_state === 'held',
    { p2, p3 }
  );
  check('crm_state 는 정한 값만 받는다', await fails_(() => q("UPDATE public.inflow_leads SET crm_state = 'paid' WHERE id = $1", [l.id])), null);

  // 정리
  await q('DELETE FROM public.crm_results WHERE external_id = $1', [String(c.id)]);
  await q('DELETE FROM public.inflow_leads WHERE id = $1', [l.id]);
  await q('DELETE FROM public.consultation_requests WHERE id = $1', [c.id]);
  await q('DELETE FROM public.crm_inbox WHERE external_id = $1', [ext]);
  const left = await one(
    'SELECT (SELECT count(*)::int FROM public.crm_inbox WHERE external_id = $1) + (SELECT count(*)::int FROM public.crm_results WHERE external_id = $2) + (SELECT count(*)::int FROM public.inflow_leads WHERE id = $3) + (SELECT count(*)::int FROM public.consultation_requests WHERE id = $4) AS n',
    [ext, String(c.id), l.id, c.id]
  );
  check('정리: 넣은 줄을 모두 지웠다', left.n === 0, left);

  return { ok: fails.length === 0, fails };
}

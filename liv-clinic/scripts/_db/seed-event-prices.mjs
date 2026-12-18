// 이벤트의 「AI 상담 안내용 가격」 줄(event_price_rows, 054)을 자료 파일에서 넣는다.
// 관리자 이벤트 화면에서 직원이 넣는 것과 같은 줄이다 — 달이 바뀐 뒤 처음 한 번, 포스터를 옮긴 자료로 미리 채워 둘 때 쓴다.
// 기본은 트랜잭션 안에서 넣어 보고 되돌린다(운영 DB가 바뀌지 않는다). --apply 를 붙여야 남는다.
//
// 사용 (liv-clinic 폴더에서):
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/_db/seed-event-prices.mjs scripts/_db/data/event-prices-2026-12.json            # 넣어 보고 되돌린다
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/_db/seed-event-prices.mjs scripts/_db/data/event-prices-2026-12.json --apply    # 넣는다
// 그 이벤트에 이미 줄이 있으면 그만둔다(직원이 고친 줄을 덮어쓰지 않게). 바꿔 넣으려면 --replace 를 더 붙인다.
// 자료 파일의 꼴: { "slug": "2026-12-promotion", "rows": [{ labelKo, amount, unit, includes, benefitStack, noteKo, labels, notes }] }
// labels(10개 언어 이름)는 test/live/eventPriceLabels.live.ts 로 미리 채운다. 054 가 먼저 적용돼 있어야 한다.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const STACKS = new Set(['yes', 'no', 'ask']);
const UNITS = new Set(['fixed', 'starting']);

/**
 * q(sql, params) → rows 배열. 트랜잭션 안에서 부른다(되돌리기 · 확정은 호출한 쪽이 한다).
 * 돌려주는 값: { ok, message, inserted, replaced }
 */
export async function seedEventPrices(q, data, { replace = false, log = console.log } = {}) {
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  if (typeof data?.slug !== 'string' || rows.length === 0) return { ok: false, message: '자료 파일에 slug 나 rows 가 없다' };
  for (const [i, r] of rows.entries()) {
    const bad =
      typeof r.labelKo !== 'string' || !r.labelKo.trim() ? '이름' :
      !Number.isSafeInteger(r.amount) || r.amount <= 0 ? '금액' :
      !UNITS.has(r.unit) ? 'unit' :
      !STACKS.has(r.benefitStack) ? 'benefitStack' :
      !Array.isArray(r.includes) ? 'includes' : null;
    if (bad) return { ok: false, message: `${i + 1}번째 줄의 ${bad} 이(가) 올바르지 않다` };
  }
  const [event] = await q('SELECT id, title_ko, start_date::text AS start_date, end_date::text AS end_date, is_published FROM public.events WHERE slug = $1', [data.slug]);
  if (!event) return { ok: false, message: `이벤트를 찾지 못했다: ${data.slug}` };
  log(`[seed] 이벤트 ${data.slug} — ${event.title_ko} · ${event.start_date} ~ ${event.end_date} · ${event.is_published ? '발행됨' : '발행 전'}`);

  const [{ n: existing }] = await q('SELECT count(*)::int AS n FROM public.event_price_rows WHERE event_id = $1', [event.id]);
  if (existing > 0 && !replace) return { ok: false, message: `이 이벤트에는 이미 가격 줄 ${existing}개가 있다 — 바꿔 넣으려면 --replace` };
  if (existing > 0) await q('DELETE FROM public.event_price_rows WHERE event_id = $1', [event.id]);

  for (const [i, r] of rows.entries()) {
    await q(
      `INSERT INTO public.event_price_rows (event_id, sort_order, label_ko, amount, unit, includes, benefit_stack, note_ko, labels, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb)`,
      [event.id, i + 1, r.labelKo.trim(), r.amount, r.unit, r.includes, r.benefitStack, r.noteKo ?? null, JSON.stringify(r.labels ?? {}), JSON.stringify(r.notes ?? {})]
    );
  }
  const [check] = await q(
    `SELECT count(*)::int AS n, coalesce(sum(amount), 0)::bigint AS total,
            count(*) FILTER (WHERE benefit_stack = 'ask')::int AS ask,
            count(*) FILTER (WHERE labels ? 'en')::int AS named
       FROM public.event_price_rows WHERE event_id = $1`,
    [event.id]
  );
  const expected = rows.reduce((sum, r) => sum + r.amount, 0);
  const ok = check.n === rows.length && Number(check.total) === expected;
  log(`[seed] 줄 ${check.n}/${rows.length} · 금액 합 ${Number(check.total).toLocaleString('en-US')}원(자료 ${expected.toLocaleString('en-US')}원) · 5% 직원 확인 ${check.ask}줄 · 영어 이름 있는 줄 ${check.named}`);
  return { ok, message: ok ? 'OK' : '넣은 줄이 자료와 다르다', inserted: check.n, replaced: existing };
}

// ── 명령줄 ────────────────────────────────────────────────────────────────
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  const apply = process.argv.includes('--apply');
  const replace = process.argv.includes('--replace');
  if (!file || file.startsWith('--')) {
    console.error('usage: node scripts/_db/seed-event-prices.mjs <자료.json> [--apply] [--replace]');
    process.exit(1);
  }
  const { default: pg } = await import('pg');
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
  if (!m) {
    console.error('DATABASE_URL not found in .env.local');
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const client = new pg.Client({ connectionString: m[1], ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '5s'");
    const result = await seedEventPrices((sql, params) => client.query(sql, params).then((r) => r.rows), data, { replace });
    console.log(result.ok ? '[seed] 검사 OK' : `[seed] 그만둠 — ${result.message}`);
    if (apply && result.ok) {
      await client.query('COMMIT');
      console.log('[seed] COMMITTED');
    } else {
      await client.query('ROLLBACK');
      console.log(apply ? '[seed] ROLLED BACK (검사 실패)' : '[seed] ROLLED BACK (넣어 보기만 했다)');
      if (!result.ok) process.exitCode = 1;
    }
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[seed] failed:', e.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

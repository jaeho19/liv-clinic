// 일회용: 053(AI·검색 로봇 방문 기록)을 프로덕션 DB 에 적용한다(트랜잭션). 재실행해도 안전(멱등).
// ⚠️ 운영 DB 쓰기 — 사용자 승인 뒤에만 실행한다.
// 실행: NODE_TLS_REJECT_UNAUTHORIZED=0 node apply-migration-053.mjs
import { readFileSync } from 'node:fs';
const { pg, loadEnv, require_ } = await import('file:///D:/dev/LIV_homepage/image-migration/scripts/lib.mjs');
const sql = readFileSync('D:/dev/LIV_homepage/liv-clinic/supabase/migrations/053_ai_bot_hits.sql', 'utf8');
const c = await pg();
try {
  await c.query('BEGIN');
  await c.query(sql);
  await c.query('COMMIT');
} catch (e) {
  await c.query('ROLLBACK');
  console.error('FAILED, rolled back:', e.message);
  await c.end();
  process.exit(1);
}

const { rows: tables } = await c.query(`
  select c.relname, c.relrowsecurity as rls,
         (select count(*) from pg_policy p where p.polrelid = c.oid) as policies
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'ai_bot_hits'`);
console.log('table:', JSON.stringify(tables));

// 함수 동작 확인(되돌림): 아는 로봇 · 사이트 경로만 받는다
await c.query('BEGIN');
for (const [label, bot, path, expected] of [
  ['known bot', 'GPTBot', '/ko', 1],
  ['same row again', 'GPTBot', '/ko', 2],
  ['unknown bot', 'EvilBot', '/ko', null],
  ['not a path', 'GPTBot', 'ko', null],
  ['path too long', 'GPTBot', '/' + 'a'.repeat(200), null],
]) {
  await c.query('select public.log_ai_bot_hit($1, $2)', [bot, path]);
  const { rows } = await c.query('select hits from public.ai_bot_hits where bot = $1 and path = $2', [bot, path]);
  const got = rows[0]?.hits ?? null;
  console.log(`${got === expected ? 'ok' : 'UNEXPECTED'}: ${label} → hits ${got}`);
}
await c.query('ROLLBACK');
await c.end();

// 공개 키(anon)로는 표를 읽을 수 없고 함수만 부를 수 있어야 한다
const env = loadEnv();
const { createClient } = require_('@supabase/supabase-js');
const anon = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const read = await anon.from('ai_bot_hits').select('*').limit(1);
console.log('anon read rows:', read.data?.length ?? 0, read.error ? `(error: ${read.error.code})` : '');

// 마이그레이션 050(리브 CRM 7번 묶음: 접수 양식 · 상담 신청 결과를 유입 통계로)을 운영 DB에 적용하거나(--apply), 트랜잭션 안에서 검증만 하고 되돌린다(기본).
// 사용 (liv-clinic 폴더에서):
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/_db/run-050.mjs           # 검증만 (ROLLBACK)
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node scripts/_db/run-050.mjs --apply   # 검증이 통과하면 적용 (COMMIT)
// .env.local 의 DATABASE_URL 을 쓴다. 다른 세션이 테이블을 잡고 있으면 5초 기다리다 그만둔다. 049 가 먼저 적용돼 있어야 한다(crm_inbox · crm_results · crm_bridge).
import fs from 'node:fs';
import pg from 'pg';
import { verify050 } from './verify-050.mjs';

const FILE = 'supabase/migrations/050_crm_intake.sql';
const apply = process.argv.includes('--apply');

// .env.local 이 다른 폴더에 있으면 LIV_ENV_FILE 로 그 경로를 준다(작업 폴더를 따로 꺼냈을 때)
const env = fs.readFileSync(process.env.LIV_ENV_FILE || '.env.local', 'utf8');
const m = env.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
if (!m) {
  console.error('DATABASE_URL not found in .env.local');
  process.exit(1);
}

const client = new pg.Client({ connectionString: m[1], ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout = '5s'");
  await client.query(fs.readFileSync(FILE, 'utf8'));
  console.log(`[run-050] ${FILE} executed inside transaction`);

  const result = await verify050((sql, params) => client.query(sql, params).then((r) => r.rows));
  console.log(result.ok ? '[verify] 050 OK' : `[verify] 050 MISMATCH — do not apply (${result.fails.join(' / ')})`);

  if (apply && result.ok) {
    await client.query('COMMIT');
    console.log('[run-050] COMMITTED');
  } else {
    await client.query('ROLLBACK');
    console.log(apply ? '[run-050] ROLLED BACK (verify failed)' : '[run-050] ROLLED BACK (dry run)');
    if (!result.ok) process.exitCode = 1;
  }
} catch (e) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('[run-050] failed:', e.message);
  process.exit(1);
} finally {
  await client.end();
}

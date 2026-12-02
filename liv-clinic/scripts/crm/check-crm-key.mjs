// 리브 CRM 전달함 키(crm_bridge)가 운영 Supabase 에서 설계대로 동작하는지 본다 — 읽기만 한다(아무것도 쓰거나 고치지 않는다).
//   통과 = 전달함 · 결과 표는 읽히고, 다른 표(채팅 · 상담 신청 · 가예약)는 막힌다.
// 사용 (liv-clinic 폴더에서): node scripts/crm/check-crm-key.mjs <키 파일>
// 주소와 공개 키(apikey 머리글)는 .env.local 의 NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY 를 쓴다.
// 키와 자료는 화면에 찍지 않는다(줄 수와 응답 번호만).
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('사용: node scripts/crm/check-crm-key.mjs <키 파일>');
  process.exit(1);
}
const key = fs.readFileSync(file, 'utf8').trim();
// .env.local 이 다른 폴더에 있으면 LIV_ENV_FILE 로 그 경로를 준다
const env = fs.readFileSync(process.env.LIV_ENV_FILE || '.env.local', 'utf8');
const get = (name) => env.match(new RegExp(`^${name}=["']?([^"'\\r\\n]+)["']?`, 'm'))?.[1];
const url = get('NEXT_PUBLIC_SUPABASE_URL');
const anon = get('NEXT_PUBLIC_SUPABASE_ANON_KEY');
if (!url || !anon) {
  console.error('.env.local 에 NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY 가 없습니다.');
  process.exit(1);
}

const call = async (path) => {
  const r = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/${path}`, {
    headers: { apikey: anon, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await r.json().catch(() => null);
  return { status: r.status, rows: Array.isArray(body) ? body.length : null, code: body && !Array.isArray(body) ? body.code ?? null : null };
};

const checks = [
  ['전달함(crm_inbox) 읽기', 'crm_inbox?select=id&limit=1', 'allow'],
  ['결과(crm_results) 읽기', 'crm_results?select=kind&limit=1', 'allow'],
  ['채팅(chat_sessions)은 막힘', 'chat_sessions?select=id&limit=1', 'deny'],
  ['가예약(chat_bookings)은 막힘', 'chat_bookings?select=id&limit=1', 'deny'],
  ['상담 신청(consultation_requests)은 막힘', 'consultation_requests?select=id&limit=1', 'deny'],
];

let failed = 0;
for (const [name, path, expect] of checks) {
  const r = await call(path).catch((e) => ({ status: 0, rows: null, code: String(e?.message ?? e).slice(0, 80) }));
  const ok = expect === 'allow' ? r.status === 200 : r.status === 401 || r.status === 403;
  if (!ok) failed++;
  console.log(`[check-crm-key] ${ok ? 'ok  ' : 'FAIL'} ${name} — ${r.status}${r.code ? ` ${r.code}` : ''}${r.rows !== null ? ` (${r.rows}줄)` : ''}`);
}
console.log(failed === 0 ? '[check-crm-key] 통과' : `[check-crm-key] ${failed}개 실패 — 049 적용과 키를 확인해 주세요`);
process.exitCode = failed === 0 ? 0 : 1;

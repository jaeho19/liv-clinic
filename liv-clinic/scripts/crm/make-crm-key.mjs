// 리브 CRM 서버 PC가 쓸 전달함 키(역할 crm_bridge 의 JWT)를 만든다 — 049 를 적용한 뒤에 한다.
// 키 값과 비밀은 화면에 찍지 않고, 키는 저장소 밖의 파일에만 쓴다. 그 파일의 값을 서버 PC의 CRM_INBOX_KEY 에 넣고 파일은 지운다.
//
// 준비: Supabase 대시보드 > Project Settings > JWT Keys > Legacy JWT Secret 의 값을 이 창의 환경변수에만 넣는다(채팅 · 문서에 붙이지 않는다).
//   PowerShell:  $env:SUPABASE_JWT_SECRET = '<값>'
// 사용 (liv-clinic 폴더에서):
//   node scripts/crm/make-crm-key.mjs --out "C:\Users\<계정>\Desktop\crm-inbox-key.txt" [--years 2]
//
// 이 키로 할 수 있는 일은 049 가 crm_bridge 에게 준 것뿐이다(crm_inbox 읽기와 가져옴 적기, crm_results 쓰기).
// API 의 apikey 머리글에는 이 키를 넣을 수 없다(Supabase 의 API 관문은 프로젝트의 키만 받는다) —
// 서버 PC 에는 CRM_INBOX_APIKEY 로 홈페이지의 공개 키(NEXT_PUBLIC_SUPABASE_ANON_KEY 와 같은 값)를 함께 넣는다.
// 키를 막아야 하면(서버 PC 를 잃어버렸을 때 등): SQL 편집기에서 `REVOKE crm_bridge FROM authenticator;` — 곧바로 이 역할로 바꾸지 못한다.
// 다시 열 때는 `GRANT crm_bridge TO authenticator;` 하고 새 키를 만든다(옛 키는 기한까지 다시 쓰일 수 있으니, 잃어버린 키면 Legacy JWT secret 을 바꾸는 일까지 검토한다).
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const out = arg('--out');
const years = Number(arg('--years') ?? 2);
const secret = (process.env.SUPABASE_JWT_SECRET ?? '').trim();

if (!out) {
  console.error('사용: node scripts/crm/make-crm-key.mjs --out <키를 쓸 파일(저장소 밖)> [--years 2]');
  process.exit(1);
}
if (!secret) {
  console.error('SUPABASE_JWT_SECRET 환경변수가 비어 있습니다 — 대시보드의 Legacy JWT Secret 을 이 창에서만 넣어 주세요.');
  process.exit(1);
}
if (secret.length < 32) {
  console.error('SUPABASE_JWT_SECRET 이 너무 짧습니다 — Legacy JWT Secret 전체를 넣었는지 확인해 주세요.');
  process.exit(1);
}
if (!Number.isFinite(years) || years <= 0 || years > 5) {
  console.error('--years 는 0보다 크고 5 이하여야 합니다.');
  process.exit(1);
}

// 저장소 안에는 쓰지 않는다(실수로 커밋하지 않게)
const target = path.resolve(out);
let dir = process.cwd();
for (;;) {
  if (fs.existsSync(path.join(dir, '.git'))) break;
  const up = path.dirname(dir);
  if (up === dir) {
    dir = null;
    break;
  }
  dir = up;
}
if (dir && (target + path.sep).toLowerCase().startsWith((dir + path.sep).toLowerCase())) {
  console.error(`저장소(${dir}) 안에는 키 파일을 만들지 않습니다. 바탕화면 등 저장소 밖의 경로를 주세요.`);
  process.exit(1);
}
if (fs.existsSync(target)) {
  console.error(`이미 있는 파일입니다: ${target} — 지우거나 다른 이름을 주세요.`);
  process.exit(1);
}

// 프로젝트 ref (있으면 넣는다 — Supabase 가 만드는 키와 같은 꼴)
let ref;
try {
  const env = fs.readFileSync(process.env.LIV_ENV_FILE || '.env.local', 'utf8');
  const m = env.match(/^NEXT_PUBLIC_SUPABASE_URL=["']?https:\/\/([a-z0-9]+)\.supabase\.co/m);
  ref = m?.[1];
} catch {
  ref = undefined;
}

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
const iat = Math.floor(Date.now() / 1000);
const exp = iat + Math.round(years * 365.25 * 24 * 3600);
const payload = { iss: 'supabase', ...(ref ? { ref } : {}), role: 'crm_bridge', iat, exp };
const unsigned = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}`;
const sig = createHmac('sha256', secret).update(unsigned).digest('base64url');
const token = `${unsigned}.${sig}`;

fs.writeFileSync(target, `${token}\n`, { encoding: 'utf8', flag: 'wx' });
console.log(`[make-crm-key] 만들었습니다: ${target}`);
console.log(`[make-crm-key] 역할 crm_bridge · 프로젝트 ${ref ?? '(알 수 없음)'} · 만료 ${new Date(exp * 1000).toISOString().slice(0, 10)} · ${token.length}자`);
console.log('[make-crm-key] 이 파일의 값을 서버 PC의 시스템 환경변수 CRM_INBOX_KEY 에 넣은 뒤 파일을 지워 주세요.');
console.log('[make-crm-key] 확인: node scripts/crm/check-crm-key.mjs <이 파일> (읽기만 한다)');

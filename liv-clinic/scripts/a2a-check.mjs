#!/usr/bin/env node
/**
 * a2a-check.mjs — A2A 안내 에이전트의 Agent Card 를 검사하고, 공식 클라이언트(@a2a-js/sdk)로 질문을 보내 답을 확인한다.
 * 홈페이지에 아무것도 저장하지 않는다(에이전트가 저장하는 것이 없다).
 *
 *   node scripts/a2a-check.mjs                          운영(https://liv-clinic.net)
 *   node scripts/a2a-check.mjs http://localhost:3021    로컬 빌드
 *   node scripts/a2a-check.mjs <주소> --print            보낸 질문과 받은 답을 모두 적는다
 */
import { AgentCard } from '@a2a-js/sdk';
import { ClientFactory } from '@a2a-js/sdk/client';

const args = process.argv.slice(2);
const BASE = (args.find((a) => !a.startsWith('--')) ?? 'https://liv-clinic.net').replace(/\/+$/, '');
const PRINT = args.includes('--print');
const PRODUCTION = 'https://liv-clinic.net';

const errors = [];
let checks = 0;
const check = (name, ok, detail = '') => {
  checks += 1;
  if (!ok) errors.push(`${name}${detail ? ` — ${detail}` : ''}`);
};

// ─── 1. Agent Card ───────────────────────────────
const cardUrl = `${BASE}/.well-known/agent-card.json`;
const res = await fetch(cardUrl);
check('카드 200', res.status === 200, String(res.status));
check('카드 형식', (res.headers.get('content-type') ?? '').startsWith('application/json'), res.headers.get('content-type'));
check('카드 Cache-Control max-age', /max-age=\d+/.test(res.headers.get('cache-control') ?? ''), res.headers.get('cache-control'));
const etag = res.headers.get('etag');
check('카드 ETag', Boolean(etag));
const again = await fetch(cardUrl, { headers: { 'If-None-Match': etag ?? '' } });
check('같은 ETag 면 304', again.status === 304, String(again.status));

const card = await res.json();
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTextList = (value) => Array.isArray(value) && value.length > 0 && value.every(isText);
for (const key of ['name', 'description', 'version']) check(`카드 ${key}`, isText(card[key]));
for (const key of ['defaultInputModes', 'defaultOutputModes']) check(`카드 ${key}`, isTextList(card[key]));
check('카드 capabilities', typeof card.capabilities === 'object' && card.capabilities !== null);
check('카드 접점', Array.isArray(card.supportedInterfaces) && card.supportedInterfaces.length === 1);
const face = card.supportedInterfaces?.[0] ?? {};
check('접점 주소', face.url === `${PRODUCTION}/a2a`, face.url);
check('접점 방식과 버전', face.protocolBinding === 'JSONRPC' && face.protocolVersion === '1.0');
check('스킬 3개', card.skills?.map((s) => s.id).join() === 'clinic-info,treatment-info,consultation-request');
for (const skill of card.skills ?? []) {
  check(`${skill.id} 항목`, isText(skill.name) && isText(skill.description) && isTextList(skill.tags) && isTextList(skill.examples));
}
// 공식 SDK 로 읽었다가 다시 써도 같은 내용이어야 한다 — 이름이 틀린 항목은 여기서 사라진다
const sorted = (value) => JSON.stringify(value, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
check('SDK 로 읽은 카드가 원문과 같음', sorted(AgentCard.toJSON(AgentCard.fromJSON(card))) === sorted(card));

// ─── 2. 공식 클라이언트로 질문 ─────────────────────────
const FORBIDDEN = /보장|부작용\s*없|최고|최상|유일|완벽|영구|할인|프리미엄|guarantee|no side effects|\bbest\b|perfect|permanent|instant|discount/i;
const client = await new ClientFactory().createFromAgentCard(AgentCard.fromJSON({ ...card, supportedInterfaces: [{ ...face, url: `${BASE}/a2a` }] }));

const links = new Set();

async function ask(parts) {
  const result = await client.sendMessage({ message: { messageId: crypto.randomUUID(), role: 1, parts, contextId: '', taskId: '', extensions: [], referenceTaskIds: [], metadata: undefined } });
  const text = result.parts?.find((p) => p.content?.$case === 'text')?.content.value ?? '';
  const data = result.parts?.find((p) => p.content?.$case === 'data')?.content.value;
  return { text, data };
}
const textPart = (value) => ({ content: { $case: 'text', value }, mediaType: 'text/plain', filename: '', metadata: undefined });
const dataPart = (value) => ({ content: { $case: 'data', value }, mediaType: 'application/json', filename: '', metadata: undefined });

const QUESTIONS = [
  ...card.skills.flatMap((skill) => skill.examples.map((example) => [example, [textPart(example)], skill.id])),
  ['{"skill":"treatment-info","treatment":"filler","language":"en"}', [dataPart({ skill: 'treatment-info', treatment: 'filler', language: 'en' })], 'treatment-info'],
  ['{"skill":"consultation-request","treatment":"thermage","language":"ja"}', [dataPart({ skill: 'consultation-request', treatment: 'thermage', language: 'ja' })], 'consultation-request'],
];
for (const [question, parts, skill] of QUESTIONS) {
  const { text, data } = await ask(parts);
  const answer = data?.answers?.find((a) => a.skill === skill);
  check(`「${question}」 스킬`, Boolean(answer), data?.answers?.map((a) => a.skill).join() || '도움말');
  check(`「${question}」 전문의 안내`, /전문의 상담이 필요|consultation with the plastic surgeon is required/.test(text));
  check(`「${question}」 광고 표현`, !FORBIDDEN.test(text), text.match(FORBIDDEN)?.[0]);
  if (skill === 'consultation-request') check(`「${question}」 접수 안 함`, answer?.submitted === false && answer?.url.startsWith(`${PRODUCTION}/`));
  // 답에 적힌 홈페이지 주소가 실제로 열리는지는 아래에서 한 번에 본다
  for (const url of text.match(/https:\/\/liv-clinic\.net\/[^\s]+/g) ?? []) links.add(url);
  if (PRINT) console.log(`\n■ ${question}\n${text}\n${JSON.stringify(data)}`);
}

// ─── 3. 답에 적힌 주소 ───────────────────────────────
await Promise.all(
  [...links].map(async (url) => {
    const page = await fetch(url.replace(PRODUCTION, BASE), { redirect: 'manual' });
    check(`답에 적힌 주소 ${url}`, page.status === 200, String(page.status));
  }),
);

// ─── 4. 틀린 요청 ────────────────────────────────────
const post = async (body, headers = {}) => {
  const r = await fetch(`${BASE}/a2a`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'A2A-Version': '1.0', ...headers }, body });
  return { status: r.status, cache: r.headers.get('cache-control'), body: await r.json().catch(() => null) };
};
const rpc = (method, params) => JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
const hello = { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ text: '안녕하세요' }] } };
for (const [name, body, headers, code] of [
  ['깨진 JSON', '{oops', {}, -32700],
  ['없는 기능', rpc('DeleteEverything', {}), {}, -32601],
  ['빈 메시지', rpc('SendMessage', { message: { messageId: 'm', role: 'ROLE_USER', parts: [] } }), {}, -32602],
  ['없는 작업', rpc('GetTask', { id: 'nope' }), {}, -32001],
  ['스트리밍', rpc('SendStreamingMessage', hello), {}, -32004],
  ['그림 파일', rpc('SendMessage', { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ url: 'https://example.com/a.png', mediaType: 'image/png' }] } }), {}, -32005],
  ['옛 버전 0.3', rpc('message/send', hello), { 'A2A-Version': '0.3' }, -32009],
]) {
  const r = await post(body, headers);
  check(`${name} → ${code}`, r.body?.error?.code === code, `${r.status} ${JSON.stringify(r.body?.error)}`);
  if (PRINT) console.log(`\n□ ${name} → ${r.status} ${JSON.stringify(r.body?.error?.code)} ${r.body?.error?.message}`);
}
const ok = await post(rpc('SendMessage', hello));
check('답은 저장해 두지 않음(no-store)', /no-store/.test(ok.cache ?? ''), ok.cache);
const big = await post(rpc('SendMessage', { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ text: '가'.repeat(20_000) }] } }));
check('너무 큰 요청 413', big.status === 413, String(big.status));
const get = await fetch(`${BASE}/a2a`, { redirect: 'manual' });
check('GET /a2a 405', get.status === 405, String(get.status));

console.log(`\n${BASE} — 검사 ${checks}개, 질문 ${QUESTIONS.length}개, 문제 ${errors.length}건`);
for (const error of errors) console.log(`  ✗ ${error}`);
process.exitCode = errors.length ? 1 : 0;

#!/usr/bin/env node
/**
 * check-structured-data.mjs — 실제로 나가는 페이지에서 구조화 데이터(JSON-LD)를 읽어 11개 언어가 맞는지 본다. 읽기만 한다.
 *
 *   node scripts/check-structured-data.mjs                          운영(https://liv-clinic.net)
 *   node scripts/check-structured-data.mjs http://localhost:3000    로컬 빌드
 *
 * 보는 것
 *   - 모든 페이지가 열리고 JSON-LD 를 읽을 수 있다
 *   - 병원 정보의 진료시간 · 좌표 · 시술 목록 수 · 의료진 연결이 언어마다 같다
 *   - 시술 페이지의 구성이 언어마다 같다(FAQPage 는 화면에 문답이 있는 언어에만)
 *   - 외국어판 시술 정보에 한글이 섞이지 않는다
 *   - FAQPage 의 질문이 그 페이지 화면에 모두 있다
 *   - AI용 안내 파일(robots.txt · llms.txt · llms-full.txt)이 열린다
 */
const BASE = (process.argv[2] ?? 'https://liv-clinic.net').replace(/\/+$/, '');
const LOCALES = ['ko', 'en', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'ru', 'fr', 'mn', 'ar'];
const TREATMENTS = [
  '/lifting/ulthera', '/lifting/thermage', '/lifting/density', '/lifting/onda', '/lifting/shurink', '/lifting/thread', '/lifting/aptos',
  '/antiaging/botox', '/antiaging/filler', '/antiaging/skinbooster', '/antiaging/skincare', '/antiaging/hilowave',
  '/laser/pigmentation', '/laser/vascular', '/laser/skintone', '/laser/hair-removal',
];
const PARALLEL = 6;
const HANGUL = /[가-힣]/;

const errors = [];
const fail = (where, what) => errors.push(`${where}: ${what}`);
const typeOf = (node) => [node['@type']].flat().join('+');
const decode = (html) =>
  html
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const squash = (text) => text.replace(/\s+/g, '');

/** 화면 글자 — 스크립트와 태그를 걷어 낸다 */
const visibleText = (html) => squash(decode(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '')));

async function load(path) {
  const res = await fetch(`${BASE}${path}`, { redirect: 'manual' });
  return { status: res.status, headers: res.headers, body: await res.text() };
}

async function checkPage(locale, path) {
  const where = `/${locale}${path}`;
  const { status, body } = await load(where);
  if (status !== 200) return fail(where, `응답 ${status}`), null;
  const blocks = [];
  for (const [, json] of body.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      blocks.push(JSON.parse(json));
    } catch {
      fail(where, '읽을 수 없는 JSON-LD');
    }
  }
  const clinic = blocks.find((b) => typeOf(b) === 'MedicalClinic');
  if (!clinic) fail(where, '병원 정보(MedicalClinic)가 없음');
  const own = blocks.filter((b) => b !== clinic && typeOf(b) !== 'WebSite');

  if (locale !== 'ko') {
    for (const block of own) if (HANGUL.test(JSON.stringify(block))) fail(where, `${typeOf(block)} 에 한글이 섞임`);
  }
  const faq = own.find((b) => typeOf(b) === 'FAQPage');
  if (faq) {
    const text = visibleText(body);
    for (const q of faq.mainEntity) if (!text.includes(squash(q.name))) fail(where, `화면에 없는 질문: ${q.name}`);
  }
  if (own.some((b) => typeOf(b) !== 'FAQPage' && JSON.stringify(b).includes('"Question"'))) fail(where, '문답이 FAQPage 밖에도 있음');
  return {
    locale,
    path,
    shape: own.map(typeOf).filter((t) => t !== 'FAQPage').join(', '),
    questions: faq?.mainEntity.length ?? 0,
    clinic: clinic && JSON.stringify({
      hours: clinic.openingHoursSpecification,
      geo: clinic.geo,
      services: clinic.availableService?.map((s) => s['@id']),
      doctor: clinic.employee?.['@id'],
    }),
  };
}

async function checkFiles() {
  for (const [path, needle] of [['/robots.txt', 'GPTBot'], ['/llms.txt', '## 한국어 요약'], ['/llms-full.txt', '## 시술 안내 (한국어)']]) {
    const { status, body, headers } = await load(path);
    if (status !== 200) fail(path, `응답 ${status}`);
    else if (!body.includes(needle)) fail(path, `「${needle}」 이 없음`);
    console.log(`${path}  ${status}  ${headers.get('content-type')}  ${Buffer.byteLength(body)}바이트`);
  }
}

const jobs = ['', ...TREATMENTS].flatMap((path) => LOCALES.map((locale) => [locale, path]));
const results = [];
await checkFiles();
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const result = await checkPage(...job).catch((e) => fail(`/${job[0]}${job[1]}`, e.message));
      if (result) results.push(result);
    }
  }),
);

const reference = results.find((r) => r.locale === 'ko' && r.path === '');
for (const path of ['', ...TREATMENTS]) {
  const rows = LOCALES.map((l) => results.find((r) => r.path === path && r.locale === l)).filter(Boolean);
  const ko = rows.find((r) => r.locale === 'ko');
  for (const row of rows) {
    if (row.clinic !== reference?.clinic) fail(`/${row.locale}${path}`, '병원 정보가 한국어 첫 화면과 다름');
    if (ko && row.shape !== ko.shape) fail(`/${row.locale}${path}`, `구성이 한국어판과 다름 (${row.shape} / ${ko.shape})`);
  }
  if (path) console.log(`${path.padEnd(24)} ${ko?.shape}  문답 ${rows.map((r) => `${r.locale}:${r.questions}`).join(' ')}`);
}

console.log(`\n페이지 ${results.length}개 확인`);
if (errors.length) {
  // 같은 문제는 한 줄로 묶는다 — 언어 11개 × 페이지 17개라 줄이 금방 많아진다
  const byKind = new Map();
  for (const e of errors) {
    const [, where, what] = e.match(/^(\S+): ([\s\S]*)$/);
    byKind.set(what, [...(byKind.get(what) ?? []), where]);
  }
  console.error(`문제 ${errors.length}건`);
  for (const [what, where] of byKind) console.error(`  - ${what} — ${where.length}곳: ${where.slice(0, 4).join(', ')}${where.length > 4 ? ' …' : ''}`);
  process.exit(1);
}
console.log('문제 없음');

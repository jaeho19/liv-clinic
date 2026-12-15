// AI 검색 노출 개선(2026-12) 통과 조건 점검.
// AI 로봇이 받는 방식(자바스크립트 실행 없이, GPTBot 이름표)으로 페이지를 받아 과제별 조건을 확인한다.
//
// 사용 (이 PC는 TLS 프록시 뒤라 환경변수가 필요하다):
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs                      # 운영 사이트
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs http://localhost:3010  # 로컬 빌드
//   NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs http://localhost:3010 --only A1,A4
// 끝 코드: 전부 통과 0, 하나라도 실패 1.
//
// 계획서: docs/superpowers/plans/2026-12-15-ai-search-visibility.md

const args = process.argv.slice(2);
const BASE = (args.find((a) => /^https?:\/\//.test(a)) ?? 'https://liv-clinic.net').replace(/\/$/, '');
const onlyArg = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const ONLY = onlyArg ? new Set(onlyArg.split(',').map((s) => s.trim().toUpperCase())) : null;
// 로봇 이름표로 받되 x-liv-check 머리말을 붙여 방문 기록(053_ai_bot_hits)에는 세지 않게 한다.
const UA = 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot';

const cache = new Map();
async function get(path) {
  if (cache.has(path)) return cache.get(path);
  let res;
  try {
    const r = await fetch(BASE + path, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko', 'x-liv-check': '1' }, redirect: 'follow' });
    const html = await r.text();
    res = { status: r.status, html, text: toText(html), ld: jsonLd(html) };
  } catch (e) {
    res = { status: 0, html: '', text: '', ld: [], error: String(e) };
  }
  cache.set(path, res);
  return res;
}

/** 화면에 글자로 나가는 부분만 남긴다(스크립트·스타일·머리말 제외). 공백은 한 칸으로. */
function toText(html) {
  return html
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ');
}

function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      out.push(JSON.parse(m[1]));
    } catch {
      out.push({ '@type': 'PARSE_ERROR' });
    }
  }
  return out;
}

/** JSON-LD 전체에서 @type 이 맞는 노드를 모은다. */
function nodesOfType(ld, types) {
  const want = new Set([].concat(types));
  const found = [];
  const walk = (x) => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (x && typeof x === 'object') {
      const t = [].concat(x['@type'] ?? []);
      if (t.some((v) => want.has(v))) found.push(x);
      Object.values(x).forEach(walk);
    }
  };
  walk(ld);
  return found;
}

const title = (html) => (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
const count = (text, re) => (text.match(re) ?? []).length;

const results = [];
function check(task, name, ok, detail = '') {
  results.push({ task, name, ok: !!ok, detail });
}

// 구호는 그대로 둔다(계획서 Global Constraints).
const HEADING_ALLOW = ['다르게, 리브답게'];

const TREATMENTS = [
  '/ko/lifting/ulthera', '/ko/lifting/thermage', '/ko/lifting/density', '/ko/lifting/onda', '/ko/lifting/shurink',
  '/ko/lifting/thread', '/ko/lifting/aptos', '/ko/antiaging/botox', '/ko/antiaging/filler', '/ko/antiaging/skinbooster',
  '/ko/antiaging/skincare', '/ko/antiaging/hilowave', '/ko/laser/pigmentation', '/ko/laser/vascular', '/ko/laser/skintone',
  '/ko/laser/hair-removal',
];

const TASKS = {
  // A0 이름: 한국어는 「리브성형외과」, 영어는 "LIV Plastic Surgery". 「리브의원」은 다른 병원이다.
  async A0() {
    const ko = await get('/ko');
    const clinic = nodesOfType(ko.ld, 'MedicalClinic')[0] ?? {};
    check('A0', '/ko 구조화 데이터의 병원 이름이 「리브성형외과」', clinic.name === '리브성형외과', `name=${clinic.name}`);
    const alt = [].concat(clinic.alternateName ?? []);
    check('A0', '구조화 데이터 다른 이름에 「리브의원」·「리브클리닉」 없음', !alt.some((a) => /리브\s?의원|리브\s?클리닉/.test(a)), alt.join(', '));
    for (const p of ['/en', '/en/lifting/ulthera', '/en/pricing', '/en/about/staff']) {
      const r = await get(p);
      check('A0', `${p} 제목에 "LIV Clinic" 없음`, r.status === 200 && !/LIV Clinic/.test(title(r.html)), title(r.html).slice(0, 80));
    }
    for (const p of ['/ko', '/ko/about', '/ko/lifting', '/ko/signature']) {
      const r = await get(p);
      const h = [...r.html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)].map((m) => toText(m[1]).trim());
      const bad = h.filter((t) => /리브(?!성형외과)/.test(t) && !HEADING_ALLOW.includes(t));
      check('A0', `${p} 큰 제목(h1·h2)에 「리브」만 쓴 곳 없음`, bad.length === 0, bad.join(' / ').slice(0, 120));
    }
  },

  // A1 한국어 병원 기본 정보 + 개원 연도
  async A1() {
    const f = await get('/ko/about/facts');
    check('A1', '/ko/about/facts 200', f.status === 200, `status=${f.status}`);
    for (const s of ['리브성형외과', '2025년', '나루터로 80', '4번 출구', '성형외과 전문의', '02-797-2773', '지하 시설물 주차', '1층 주차장', '김수영']) {
      check('A1', `기본 정보 페이지에 「${s}」`, f.text.includes(s));
    }
    check('A1', '기본 정보 페이지에 「리브의원」과 다른 병원임을 가르는 문장', /다른 (병원|의료기관)/.test(f.text));
    check('A1', '기본 정보 페이지에 답례품 문구 없음', f.status === 200 && !f.text.includes('답례품'));
    const ko = await get('/ko');
    check('A1', '홈에 "Since 2024" 없음', !/Since 2024/i.test(ko.text));
    check('A1', '홈에 "Since 2025" 있음', /Since 2025/i.test(ko.text));
    const year = new Date().getFullYear();
    check('A1', `맨 아래 연도가 올해(© ${year})`, ko.text.includes(`© ${year}`), (ko.text.match(/© ?\d{4}/) ?? [''])[0]);
    const clinic = nodesOfType(ko.ld, 'MedicalClinic')[0] ?? {};
    check('A1', '구조화 데이터 foundingDate 가 2025', String(clinic.foundingDate ?? '').startsWith('2025'), `foundingDate=${clinic.foundingDate}`);
    const llms = await get('/llms.txt');
    check('A1', 'llms.txt 에 한국어 기본 정보 주소', llms.html.includes('/ko/about/facts'));
    const en = await get('/en/about/facts');
    check('A1', '기본 정보 페이지는 한국어만(/en/about/facts 는 404)', en.status === 404, `status=${en.status}`);
  },

  // A2 의료진 논문·발표가 원문에 있음
  async A2() {
    const r = await get('/ko/about/staff');
    check('A2', '논문 서지가 원문에 있음', r.text.includes('Arch Plast Surg. 2024 Nov 13;51(6):528-541.'));
    check('A2', '학회 발표가 원문에 있음', r.text.includes('제37회 최소침습성형외과학회(MIPS)'));
    const works = nodesOfType(r.ld, ['ScholarlyArticle', 'Thesis']).length;
    check('A2', '구조화 데이터의 논문 수가 화면과 같음(5편)', works === 5, `구조화 데이터 ${works}편`);
    check('A2', '「미디어·언론 보도」가 0으로 보이지 않음', !/미디어·언론 보도\s*0/.test(r.text));
  },

  // A3 가격 안내에 전체 가격
  async A3() {
    const r = await get('/ko/pricing');
    const n = count(r.text, /\d[\d,]*만\s?원|\d{1,3}(?:,\d{3})+원/g);
    check('A3', '가격 줄이 50개 이상', n >= 50, `${n}줄`);
    for (const s of ['덴서티', '슈링크', '보톡스', '리쥬란', '울쎄라', '써마지']) check('A3', `가격 안내에 「${s}」`, r.text.includes(s));
    check('A3', '기준일이 적혀 있음(○○○○년 ○월 기준)', /\d{4}년 \d{1,2}월 (가격표 )?기준/.test(r.text));
  },

  // A4 상담예약 자주 묻는 질문의 답이 원문에 있음
  async A4() {
    const r = await get('/ko/contact');
    check('A4', '주차 답이 원문에 있음(지하 시설물, 1층 주차장, 전기차, SUV)', ['지하 시설물', '1층 주차장', '전기차', 'SUV'].every((w) => r.text.includes(w)));
    check('A4', '시술 시간 답이 원문에 있음', r.text.includes('약 60-90분'));
    check('A4', '외국어 상담 답이 원문에 있음', r.text.includes('영어, 일본어, 중국어 상담이 가능합니다'));
    check('A4', '주차 안내 카드와 답이 같은 내용(「1층 주차장」 2번 이상, 「2시간 무료」 없음)', count(r.text, /1층 주차장/g) >= 2 && !r.text.includes('2시간 무료'), `「1층 주차장」 ${count(r.text, /1층 주차장/g)}회`);
  },

  // A5 시술 페이지 첫머리 「한눈에 보기」
  async A5() {
    for (const p of TREATMENTS) {
      const r = await get(p);
      const m = r.html.match(/<[^>]+data-ai-summary[^>]*>([\s\S]*?)<\/(section|div)>/i);
      const len = m ? toText(m[1]).replace(/\s/g, '').length : 0;
      check('A5', `${p} 「한눈에 보기」 120자 이상`, len >= 120, `${len}자`);
    }
  },

  // A6 힐로웨이브 글자 본문
  async A6() {
    const r = await get('/ko/antiaging/hilowave');
    const n = count(r.text, /힐로웨이브/g);
    check('A6', '본문에 「힐로웨이브」가 3번 이상', n >= 3, `${n}번`);
    const h1 = count(r.html, /<h1\b/gi);
    check('A6', '큰 제목(h1) 1개', h1 === 1, `h1 ${h1}개`);
  },

  // A7 울쎄라 유지 기간 통일(기준: 칼럼의 "약 6개월에서 1년 이상")
  async A7() {
    const u = await get('/ko/lifting/ulthera');
    check('A7', '울쎄라 페이지에 "1-2년 유지" 없음', !u.text.includes('1-2년 유지'));
    check('A7', '울쎄라 페이지에 "6개월에서 1년 이상"', u.text.includes('6개월에서 1년 이상'));
    const m = await get('/ko/medical');
    check('A7', '의료정보에 "울쎄라는 약 1-2년" 없음', !m.text.includes('울쎄라는 약 1-2년'));
    check('A7', '의료정보에 "효과는 약 1년" 없음', !m.text.includes('울쎄라피 프라임의 효과는 약 1년'));
    const c = await get('/ko/guides/ulthera-results-timeline');
    check('A7', '칼럼 문장은 그대로', c.text.includes('약 6개월에서 1년 이상 유지'));
  },

  // A8 시술 페이지와 칼럼이 서로 이어짐
  async A8() {
    const pairs = [
      ['/ko/lifting/ulthera', '/ko/guides/ulthera-results-timeline'],
      ['/ko/lifting/density', '/ko/guides/density-vs-thermage'],
      ['/ko/lifting/thermage', '/ko/guides/density-vs-thermage'],
      ['/ko/lifting/onda', '/ko/guides/onda-double-chin'],
      ['/ko/lifting/thread', '/ko/guides/thread-lift-how-long-it-lasts'],
      ['/ko/antiaging/skinbooster', '/ko/guides/skin-booster-how-many-sessions'],
      ['/ko/antiaging/botox', '/ko/guides/skin-botox-resistance'],
    ];
    for (const [page, guide] of pairs) {
      const a = await get(page);
      check('A8', `${page} → ${guide}`, a.html.includes(`href="${guide}"`));
      const b = await get(guide);
      check('A8', `${guide} → ${page}`, b.html.includes(`href="${page}"`));
    }
  },

  // A9 네이버 서치어드바이저 확인 태그
  async A9() {
    const r = await get('/ko');
    check('A9', 'naver-site-verification 태그', /<meta[^>]+name=["']naver-site-verification["'][^>]+content=["'][^"']{8,}["']/i.test(r.html));
  },
};

const ids = Object.keys(TASKS).filter((k) => !ONLY || ONLY.has(k));
for (const id of ids) await TASKS[id]();

let fail = 0;
let last = '';
for (const r of results) {
  if (r.task !== last) {
    console.log(`\n[${r.task}]`);
    last = r.task;
  }
  if (!r.ok) fail++;
  console.log(`  ${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
}
const byTask = {};
for (const r of results) {
  byTask[r.task] ??= [0, 0];
  byTask[r.task][r.ok ? 0 : 1]++;
}
console.log(`\n${BASE}  통과 ${results.length - fail} / 전체 ${results.length}`);
console.log(Object.entries(byTask).map(([k, [p, f]]) => `${k} ${p}/${p + f}`).join('  '));
process.exit(fail ? 1 : 0);

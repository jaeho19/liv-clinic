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
// B1~B7 은 2026-12-31 검색과 홈페이지 최적화에서 더했다(docs/05-handoff/search-site-optimization-new-session.md).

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
    // 한국어 첫 화면(페이스 스튜디오, 2026-12-31)에는 이 작은 글자가 없다. 예전 첫 화면을 쓰는 영어 홈에서 본다
    check('A1', '영어 홈에 "Since 2025" 있음', /Since 2025/i.test((await get('/en')).text));
    const year = new Date().getFullYear();
    check('A1', `맨 아래 연도가 올해(© ${year})`, ko.text.includes(`© ${year}`), (ko.text.match(/© ?\d{4}/) ?? [''])[0]);
    const clinic = nodesOfType(ko.ld, 'MedicalClinic')[0] ?? {};
    check('A1', '구조화 데이터 foundingDate 가 2025', String(clinic.foundingDate ?? '').startsWith('2025'), `foundingDate=${clinic.foundingDate}`);
    const llms = await get('/llms.txt');
    check('A1', 'llms.txt 에 한국어 기본 정보 주소', llms.html.includes('/ko/about/facts'));
    const en = await get('/en/about/facts');
    // 2026-12-31부터 404 대신 영어 병원 소개로 보낸다(B5). 어느 쪽이든 영어 주소에서 한국어 기본 정보가 나오면 안 된다.
    check('A1', '기본 정보 페이지는 한국어만(/en/about/facts 에서 한국어 기본 정보가 나오지 않는다)', en.status === 404 || !en.text.includes('나루터로 80'), `status=${en.status}`);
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
  // ── 2026-12-31 검색과 홈페이지 최적화(계획: docs/05-handoff/search-site-optimization-new-session.md) ──

  // B1 사이트맵: 칼럼과 가이드의 수정일, 한글 주소 인코딩
  async B1() {
    const sm = await get('/sitemap.xml');
    const urls = [...sm.html.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
      loc: m[1].match(/<loc>(.*?)<\/loc>/)?.[1] ?? '',
      lastmod: m[1].match(/<lastmod>(.*?)<\/lastmod>/)?.[1],
    }));
    check('B1', '사이트맵을 읽었다', sm.status === 200 && urls.length > 600, `주소 ${urls.length}개`);
    const guides = urls.filter((u) => /\/guides\/[^/]+$/.test(u.loc));
    const dated = guides.filter((u) => /^\d{4}-\d{2}-\d{2}$/.test(u.lastmod ?? ''));
    check('B1', '칼럼과 가이드 글마다 수정일이 있다', guides.length > 0 && dated.length === guides.length, `${dated.length}/${guides.length}`);
    const hubs = urls.filter((u) => /\/guides$/.test(u.loc));
    check('B1', '칼럼 목록에도 수정일이 있다', hubs.length > 0 && hubs.every((u) => u.lastmod), `${hubs.filter((u) => u.lastmod).length}/${hubs.length}`);
    const column = urls.find((u) => u.loc.endsWith('/ko/guides/skin-botox-resistance'));
    check('B1', '스킨보톡스 칼럼의 수정일이 원고와 같다(2026-12-14)', column?.lastmod === '2026-12-14', String(column?.lastmod));
    const undated = urls.filter((u) => /\/(ko|en)(\/pricing|\/lifting\/ulthera)?$/.test(u.loc));
    check('B1', '날짜를 모르는 페이지에는 수정일을 넣지 않는다', undated.length === 6 && undated.every((u) => !u.lastmod), `${undated.filter((u) => u.lastmod).length}건에 수정일`);
    const raw = urls.filter((u) => /[가-힣]/.test(u.loc));
    check('B1', '사이트맵 주소에 인코딩하지 않은 한글이 없다', raw.length === 0, `${raw.length}건`);
  },

  // B2 칼럼과 가이드의 공개일, 수정일에 한국 시간대
  async B2() {
    const kst = /^\d{4}-\d{2}-\d{2}T00:00:00\+09:00$/;
    for (const p of ['/ko/guides/skin-botox-resistance', '/en/guides/ultherapy-cost-seoul']) {
      const r = await get(p);
      const article = nodesOfType(r.ld, 'Article')[0] ?? {};
      check('B2', `${p} 구조화 데이터의 공개일과 수정일`, kst.test(article.datePublished ?? '') && kst.test(article.dateModified ?? ''), `${article.datePublished} / ${article.dateModified}`);
      const og = r.html.match(/<meta property="article:published_time" content="([^"]+)"/)?.[1];
      check('B2', `${p} 공유 메타의 공개일`, kst.test(og ?? ''), String(og));
    }
  },

  // B3 칼럼 목록, 상담 예약, 상담 준비 카드의 페이지 구조화 데이터
  async B3() {
    const crumbs = (node) => node?.breadcrumb?.itemListElement?.length ?? 0;
    const hub = await get('/ko/guides');
    const collection = nodesOfType(hub.ld, 'CollectionPage')[0];
    check('B3', '칼럼 목록에 CollectionPage 와 경로 표시', !!collection && crumbs(collection) === 2, `경로 ${crumbs(collection)}칸`);
    const list = nodesOfType(hub.ld, 'ItemList').find((l) => (l.itemListElement ?? []).some((i) => String(i.url ?? '').includes('/ko/guides/')));
    const items = list?.itemListElement ?? [];
    check('B3', '칼럼 목록에 글 목록(6편 이상, 화면의 카드와 같은 주소)', items.length >= 6 && list.numberOfItems === items.length && items.every((i) => hub.html.includes(`href="${new URL(i.url).pathname}"`)), `${items.length}편`);
    const contact = await get('/ko/contact');
    const contactPage = nodesOfType(contact.ld, 'ContactPage')[0];
    check('B3', '상담 예약에 ContactPage 와 경로 표시', !!contactPage && crumbs(contactPage) === 2 && String(contactPage.url).endsWith('/ko/contact'));
    const prep = await get('/ko/consult-prep');
    const prepPage = nodesOfType(prep.ld, 'WebPage').find((x) => String(x.url ?? '').endsWith('/ko/consult-prep'));
    check('B3', '상담 준비 카드에 WebPage 와 경로 표시', !!prepPage && crumbs(prepPage) === 2);
  },

  // B4 번역에 남아 있던 "LIV Clinic" 표기
  async B4() {
    for (const p of ['/vi/lifting/ulthera', '/vi/lifting/thread', '/th/lifting/ulthera', '/fr/lifting/thread', '/mn/lifting/ulthera', '/ar/lifting/thread', '/ru/laser/pigmentation', '/ko/lifting/ulthera']) {
      const r = await get(p);
      check('B4', `${p} 제목과 본문에 "LIV Clinic" 없음`, r.status === 200 && !/LIV Clinic/.test(title(r.html)) && !/LIV Clinic/.test(r.text), title(r.html).slice(0, 80));
    }
  },

  // B5 한국어에만 있는 병원 기본 정보를 다른 언어 주소로 찾아오면 그 언어의 병원 소개로 보낸다
  async B5() {
    for (const locale of ['en', 'ja', 'zh', 'th', 'fr', 'mn']) {
      let status = 0;
      let location = '';
      try {
        const r = await fetch(BASE + `/${locale}/about/facts`, { headers: { 'User-Agent': UA, 'x-liv-check': '1' }, redirect: 'manual' });
        status = r.status;
        location = r.headers.get('location') ?? '';
      } catch (e) {
        location = String(e);
      }
      const target = location ? new URL(location, BASE).pathname : '';
      check('B5', `/${locale}/about/facts → /${locale}/about`, [301, 308].includes(status) && target === `/${locale}/about`, `${status} ${location}`);
    }
    const ko = await get('/ko/about/facts');
    check('B5', '/ko/about/facts 는 그대로 200', ko.status === 200, `status=${ko.status}`);
  },

  // B6 첫 화면에서 받지 않아야 할 것(서버 HTML 로 볼 수 있는 범위)
  async B6() {
    const ko = await get('/ko');
    check('B6', '홈 서버 HTML 에 유튜브 표지 주소가 없다(화면 가까이 왔을 때 받는다)', ko.status === 200 && !ko.html.includes('maxresdefault.jpg'));
    check('B6', '홈 서버 HTML 에 원장 소개 배경 사진이 없다', ko.status === 200 && !/background-image:[^"]*aptos/.test(ko.html));
    check('B6', '홈 서버 HTML 에 지도 스크립트가 없다', ko.status === 200 && !ko.html.includes('oapi.map.naver.com'));
    const ulthera = await get('/ko/lifting/ulthera');
    check('B6', '시술 페이지 서버 HTML 에 팝업 그림이 없다', ulthera.status === 200 && !/storage\/v1\/object\/public\/popups/.test(ulthera.html));
  },

  // B7 본문이 HTML 에 바로 실린다. 로딩 화면(loading.tsx)이 있으면 본문이 맨 뒤의 숨김 조각으로 밀리고 그 자리에 "Loading..."만 남는다.
  async B7() {
    for (const p of ['/ko', '/ko/pricing', '/ko/contact', '/ko/about', '/ko/events', '/ko/lifting/ulthera', '/ko/guides/skin-botox-resistance', '/en/guides/ultherapy-cost-seoul', '/ja', '/zh-TW/pricing']) {
      const r = await get(p);
      const main = r.html.indexOf('<main');
      const beforeH1 = main > 0 ? r.html.slice(main, r.html.indexOf('<h1', main)) : '';
      check('B7', `${p} 본문이 로딩 화면 없이 바로 실린다`, r.status === 200 && beforeH1 !== '' && !/<div hidden[^>]*id="S:/.test(beforeH1) && !r.text.includes('Loading...'), `status=${r.status}`);
    }
    for (const p of ['/ko/pricing', '/ko/contact', '/ko/about', '/ko/events']) {
      const r = await get(p);
      const main = r.html.indexOf('<main');
      const head = r.html.slice(main, r.html.indexOf('</h1>', main));
      check('B7', `${p} 큰 제목이 숨겨진 채 내려오지 않는다`, r.status === 200 && head.includes('<h1') && !/opacity:\s*0(?![.\d])/.test(head));
    }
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

/**
 * 가격표 줄 이름을 11개 로케일에 더한다 (2026-12-15 병원 확인 — 실장 답 + 사용자 결정).
 *   - 울쎄라피 프라임: 부위별 줄 대신 샷 수별 정상가 줄(100 · 400 · 600샷)
 *       pricing.labels.ulthera.shot100|shot400|shot600
 *       pricingGuide.rows.ulthera.shot100|shot400|shot600 { name, basis, price }
 *   - 제모: 듀얼토닝 줄 대신 부위별 줄
 *       pricing.labels.hairRemoval.female|male|philtrum|underarm|philtrumChin
 *
 * 옛 키(upperFace … · dualToning …)는 지우지 않는다(쓰이지 않을 뿐이다).
 * 메시지 JSON 은 혼합 EOL 이고 줄 중간에 고립된 \r 이 있어 \n 만 경계로 삼는다. 있던 줄은 한 바이트도 바꾸지 않고
 * 새 줄만 끼워 넣는다(git diff --numstat 이 파일마다 +11/-0).
 *
 *   node scripts/_i18n-work/add-price-row-keys-2026-12.mjs          # 미리 보기
 *   node scripts/_i18n-work/add-price-row-keys-2026-12.mjs --write  # 쓰기
 */
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const DIR = new URL('../../src/messages/', import.meta.url);
const LOCALES = ['ko', 'en', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'ru', 'fr', 'mn', 'ar'];
const WRITE = process.argv.includes('--write');

const ULTHERA_ROWS = [
  ['shot100', 100, 490_000],
  ['shot400', 400, 1_800_000],
  ['shot600', 600, 2_500_000],
];

/** 가격 안내 표의 금액 꼴 — src/lib/prices/format.ts 의 formatGuidePrice 와 같다 */
function guidePrice(locale, amount) {
  const man = amount / 10_000;
  if (locale === 'ko') return `${man}만원~`;
  if (locale === 'ja') return `${man}万ウォン～`;
  if (locale === 'zh') return `${man}万韩元~`;
  if (locale === 'zh-TW') return `${man}萬韓元～`;
  return `KRW ${amount.toLocaleString('en-US')}~`;
}

// 제모 줄 이름 — 부위 낱말은 첫방문 체험가(firstVisit.items.lipHairRemoval · armpitHairRemoval)에 이미 있는 번역을 따른다
const HAIR = {
  ko: { female: '여성 제모', male: '남성 제모', philtrum: '인중', underarm: '겨드랑이', philtrumChin: '인중 + 턱' },
  en: { female: 'Hair removal (women)', male: 'Hair removal (men)', philtrum: 'Upper lip', underarm: 'Underarms', philtrumChin: 'Upper lip + chin' },
  ja: { female: '女性の脱毛', male: '男性の脱毛', philtrum: '鼻下', underarm: 'ワキ', philtrumChin: '鼻下 + あご' },
  zh: { female: '女士脱毛', male: '男士脱毛', philtrum: '唇上', underarm: '腋下', philtrumChin: '唇上 + 下巴' },
  'zh-TW': { female: '女士脫毛', male: '男士脫毛', philtrum: '唇上', underarm: '腋下', philtrumChin: '唇上 + 下巴' },
  vi: { female: 'Triệt lông (nữ)', male: 'Triệt lông (nam)', philtrum: 'Ria mép', underarm: 'Nách', philtrumChin: 'Ria mép + cằm' },
  th: { female: 'กำจัดขน (ผู้หญิง)', male: 'กำจัดขน (ผู้ชาย)', philtrum: 'เหนือริมฝีปาก', underarm: 'รักแร้', philtrumChin: 'เหนือริมฝีปาก + คาง' },
  ru: { female: 'Эпиляция (женщины)', male: 'Эпиляция (мужчины)', philtrum: 'Над верхней губой', underarm: 'Подмышки', philtrumChin: 'Над верхней губой + подбородок' },
  fr: { female: 'Épilation (femme)', male: 'Épilation (homme)', philtrum: 'Lèvre supérieure', underarm: 'Aisselles', philtrumChin: 'Lèvre supérieure + menton' },
  mn: { female: 'Үс авалт (эмэгтэй)', male: 'Үс авалт (эрэгтэй)', philtrum: 'Уруулын дээд хэсэг', underarm: 'Суга', philtrumChin: 'Уруулын дээд хэсэг + эрүү' },
  ar: { female: 'إزالة الشعر (نساء)', male: 'إزالة الشعر (رجال)', philtrum: 'ما فوق الشفة', underarm: 'الإبط', philtrumChin: 'ما فوق الشفة + الذقن' },
};
const HAIR_KEYS = ['female', 'male', 'philtrum', 'underarm', 'philtrumChin'];

/** \n 만 경계로 자른다(줄 끝의 \r 들은 그 줄에 남는다) */
function splitLines(raw) {
  const out = [];
  let start = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\n') {
      out.push(raw.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < raw.length) out.push(raw.slice(start));
  return out;
}

const eolOf = (line) => line.match(/\r*\n$/)?.[0] ?? '\n';
const indentOf = (line) => line.match(/^[ \t]*/)[0];
const only = (hits, what, locale) => {
  assert.equal(hits.length, 1, `${locale}: ${what} — 한 곳이어야 하는데 ${hits.length}곳`);
  return hits[0];
};

let failed = false;
for (const locale of LOCALES) {
  const file = new URL(`${locale}.json`, DIR);
  const raw = readFileSync(file, 'utf8');
  const before = JSON.parse(raw);
  const lines = splitLines(raw);
  assert.equal(lines.join(''), raw, `${locale}: 줄 나누기 왕복이 원본과 다르다`);

  if (before.pricing?.labels?.ulthera?.shot100 !== undefined) {
    console.log(`${locale}: 이미 들어 있음 — 건너뜀`);
    continue;
  }

  const ultheraName = before.pricing.labels.ulthera.name;
  const shot300 = before.pricing.labels.shurink.shot300;
  assert.ok(shot300.includes('300'), `${locale}: shurink.shot300 에 300 이 없다`);
  const shots = (n) => shot300.replace('300', String(n));
  // 금액 꼴 자체 점검 — 써마지 600샷(240만 원)의 기존 글자와 같아야 한다
  assert.equal(guidePrice(locale, 2_400_000), before.pricingGuide.rows.thermage.flx600.price, `${locale}: 가격 꼴이 기존 줄과 다르다`);

  const q = (s) => JSON.stringify(s);
  const insertions = []; // { at: 줄 번호(그 줄 앞에 넣는다), lines: [...] }

  // A) pricing.labels.ulthera — "name" 줄 다음에
  {
    const at = only(
      lines.flatMap((line, i) =>
        /^\s*"ulthera": \{\s*$/.test(line) && lines[i + 1]?.includes(`"name": ${q(ultheraName)},`) && /^\s*"upperFace": "/.test(lines[i + 2] ?? '') ? [i + 1] : []),
      'pricing.labels.ulthera', locale);
    const model = lines[at];
    insertions.push({
      at: at + 1,
      lines: ULTHERA_ROWS.map(([key, n]) => `${indentOf(model)}${q(key)}: ${q(shots(n))},${eolOf(model)}`),
    });
  }
  // B) pricingGuide.rows.ulthera — "upperFace" 줄 앞에
  {
    const at = only(lines.flatMap((line, i) => (/^\s*"upperFace": \{ "name"/.test(line) ? [i] : [])), 'pricingGuide.rows.ulthera', locale);
    const model = lines[at];
    insertions.push({
      at,
      lines: ULTHERA_ROWS.map(([key, n, amount]) =>
        `${indentOf(model)}${q(key)}: { "name": ${q(ultheraName)}, "basis": ${q(shots(n))}, "price": ${q(guidePrice(locale, amount))} },${eolOf(model)}`),
    });
  }
  // C) pricing.labels.hairRemoval — 여는 줄 다음에
  {
    const at = only(
      lines.flatMap((line, i) =>
        /^\s*"hairRemoval": \{\s*$/.test(line) && /^\s*"dualToning": "/.test(lines[i + 1] ?? '') && /^\s*"dualToningDesc": "/.test(lines[i + 2] ?? '') ? [i] : []),
      'pricing.labels.hairRemoval', locale);
    const model = lines[at + 1];
    insertions.push({
      at: at + 1,
      lines: HAIR_KEYS.map((key) => `${indentOf(model)}${q(key)}: ${q(HAIR[locale][key])},${eolOf(model)}`),
    });
  }

  const out = [...lines];
  for (const ins of insertions.sort((a, b) => b.at - a.at)) out.splice(ins.at, 0, ...ins.lines);
  const next = out.join('');

  // 검증: 파싱되고, 새 키만 늘었고, 나머지는 그대로다
  const after = JSON.parse(next);
  for (const [key, n, amount] of ULTHERA_ROWS) {
    assert.equal(after.pricing.labels.ulthera[key], shots(n));
    assert.deepEqual(after.pricingGuide.rows.ulthera[key], { name: ultheraName, basis: shots(n), price: guidePrice(locale, amount) });
    delete after.pricing.labels.ulthera[key];
    delete after.pricingGuide.rows.ulthera[key];
  }
  for (const key of HAIR_KEYS) {
    assert.equal(after.pricing.labels.hairRemoval[key], HAIR[locale][key]);
    delete after.pricing.labels.hairRemoval[key];
  }
  assert.deepStrictEqual(after, before, `${locale}: 새 키 말고 다른 것이 바뀌었다`);
  const added = out.length - lines.length;
  assert.equal(added, 11, `${locale}: 11줄이 늘어야 하는데 ${added}줄`);

  console.log(`${locale}: +${added}줄 — ${shots(100)} / ${guidePrice(locale, 490_000)} / ${HAIR[locale].female} · ${HAIR[locale].philtrumChin}`);
  if (WRITE) writeFileSync(file, next, 'utf8');
}
if (failed) process.exit(1);
console.log(WRITE ? '쓰기 끝' : '미리 보기 — 쓰려면 --write');

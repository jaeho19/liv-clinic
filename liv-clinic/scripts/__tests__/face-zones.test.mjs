import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFaceZones, isFaceZonesPreview, validateFaceTranslations, validateFaceZones } from '../compile-concern-rules.mjs';

const IDS = new Set(['botox', 'thermage', 'aptos', 'skinbooster']);
const RULES = [{ concern_id: 'sagging', treatment_id: 'aptos', reason_ko: '검수된 설명' }];
const row = (over) => ({
  zone_id: 'forehead', display_order: '1', treatment_id: 'botox', name_ko: '보톡스', href: '/antiaging/botox',
  rule_concern: '', reason_ko: '설명', reviewed_by: '원장', reviewed_at: '2027-01-02', ...over,
});
const fiveZones = (over = {}) => ['forehead', 'eyes', 'cheeks', 'jawline', 'texture'].map((zone_id) => row({ zone_id, ...over }));

test('다섯 부위가 모두 확인됐으면 통과한다', () => {
  assert.deepEqual(validateFaceZones(fiveZones(), RULES, IDS), []);
});
test('원장 확인이 비면 막고, 미리보기에서만 통과시킨다', () => {
  const zones = fiveZones({ reviewed_by: '', reviewed_at: '' });
  assert.equal(validateFaceZones(zones, RULES, IDS).filter((e) => /reviewed_by/.test(e)).length, 5);
  assert.deepEqual(validateFaceZones(zones, RULES, IDS, { preview: true }), []);
});
test('운영 배포에서는 미리보기를 켤 수 없다', () => {
  assert.equal(isFaceZonesPreview({ FACE_ZONES_PREVIEW: '1', CONTEXT: 'production' }), false);
  assert.equal(isFaceZonesPreview({ FACE_ZONES_PREVIEW: '1', CONTEXT: 'deploy-preview' }), true);
  assert.equal(isFaceZonesPreview({}), false);
});
test('부위가 빠지거나 한 부위에 네 개를 넣으면 막는다', () => {
  assert.match(validateFaceZones(fiveZones().slice(1), RULES, IDS).join(), /'forehead' 의 시술은 1~3개/);
  assert.match(validateFaceZones([...fiveZones(), row(), row(), row()], RULES, IDS).join(), /지금 4개/);
});
test('검수표에 있는 시술은 검수표의 설명을 쓴다', () => {
  const zones = [row({ zone_id: 'jawline', treatment_id: 'aptos', name_ko: '압토스', href: '/lifting/aptos', rule_concern: 'sagging', reason_ko: '' })];
  assert.equal(buildFaceZones(zones, RULES, [], 'ko')[3].treatments[0].reason, '검수된 설명');
  const both = fiveZones(); both[3] = { ...zones[0], reason_ko: '따로 쓴 설명' };
  assert.match(validateFaceZones(both, RULES, IDS).join(), /reason_ko 를 비워야/);
});
test('시술 페이지가 없는 장비는 장비 소개로만 연결한다', () => {
  assert.match(validateFaceZones(fiveZones({ treatment_id: '' }), RULES, IDS).join(), /\/about\/equipment/);
});

const WORDS = [{ ko: '보톡스', en: 'Botox' }, { ko: '설명', en: 'About it' }];
const APTOS_WORDS = [{ ko: '압토스', en: 'APTOS' }];
const aptos = { treatment_id: 'aptos', name_ko: '압토스', reason_ko: '', rule_concern: 'sagging' };
const EN_RULES = [{ ...RULES[0], reason_en: 'Reviewed text' }];
test('켜 둔 언어에 번역이 없으면 막고, 켜지 않은 언어는 보지 않는다', () => {
  const zones = fiveZones();
  assert.deepEqual(validateFaceTranslations(zones, RULES, WORDS, ['ko', 'en']), []);
  assert.match(validateFaceTranslations(zones, RULES, WORDS.slice(1), ['ko', 'en']).join(), /'보톡스' 의 en 번역이 없습니다/);
  assert.deepEqual(validateFaceTranslations(zones, RULES, [], ['ko']), []);
});
test('검수표에 있는 번역은 검수표 것을 쓰고, 두 곳에 적으면 막는다', () => {
  const zones = fiveZones(aptos);
  assert.deepEqual(validateFaceTranslations(zones, EN_RULES, APTOS_WORDS, ['ko', 'en']), []);
  const [first] = buildFaceZones(zones, EN_RULES, APTOS_WORDS, 'en');
  assert.deepEqual(first.treatments[0], { name: 'APTOS', reason: 'Reviewed text', href: '/antiaging/botox' });
  const twice = [...APTOS_WORDS, { ko: '검수된 설명', en: 'Another text' }];
  assert.match(validateFaceTranslations(zones, EN_RULES, twice, ['ko', 'en']).join(), /두 곳에/);
});
test('부위표에 없는 한국어가 번역표에 남아 있으면 막는다', () => {
  assert.match(validateFaceTranslations(fiveZones(), RULES, [...WORDS, { ko: '예전 이름', en: 'Old' }], ['ko', 'en']).join(), /쓰지 않는 줄/);
});

import { describe, it, expect } from 'vitest';
import { allowedUrls, buildFactsText, getKnowledge, getPriceRows, promoRowsIncluding } from '../knowledge';
import { buildEventPriceData, EMPTY_EVENT_PRICE_DATA } from '../knowledge/eventRows';

// 관리자 이벤트 화면에서 넣은 가격 줄(event_price_rows, 054)을 AI 가격 줄로 (스펙 2026-12-18 §5).

const DEC_18 = new Date('2026-12-18T07:20:00Z'); // 한국 12/18 16:20
const JAN_2 = new Date('2027-01-02T03:00:00Z');
const NOV_2 = new Date('2026-11-02T03:00:00Z');

const EVENT_DEC = {
  id: '11111111-aaaa-bbbb-cccc-000000000001',
  slug: '2026-12-promotion',
  // 관리자 화면의 날짜는 한국 자정으로 저장된다
  start_date: '2026-11-30T15:00:00.000Z',
  end_date: '2026-12-30T15:00:00.000Z',
  is_published: true,
};
const EVENT_LONG = {
  id: '22222222-aaaa-bbbb-cccc-000000000002',
  slug: '수험생이벤트',
  start_date: '2026-11-23T15:00:00.000Z',
  end_date: '2027-02-27T15:00:00.000Z',
  is_published: true,
};
const EVENT_OPEN = {
  id: '33333333-aaaa-bbbb-cccc-000000000003',
  slug: 'ulthera-prime-event',
  start_date: '2026-02-05T15:00:00.000Z',
  end_date: '2099-01-30T15:00:00.000Z',
  is_published: true,
};
const EVENT_HIDDEN = { ...EVENT_DEC, id: '44444444-aaaa-bbbb-cccc-000000000004', slug: 'hidden', is_published: false };

const row = (over: Record<string, unknown>) => ({
  id: 'aaaaaaaa-0000-0000-0000-000000000001',
  event_id: EVENT_DEC.id,
  sort_order: 1,
  label_ko: '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj',
  amount: 1000000,
  unit: 'fixed',
  includes: ['ulthera.name'],
  benefit_stack: 'ask',
  note_ko: null,
  labels: { en: '(Limited offer) Ultherapy Prime 300 shots + ONDA Lifting 20kJ', ja: '（限定特価）ウルセラピープライム 300ショット + オンダリフティング 20kJ' },
  notes: {},
  ...over,
});

const ROWS = [
  row({}),
  row({
    id: 'bbbbbbbb-0000-0000-0000-000000000002',
    sort_order: 2,
    label_ko: '주름보톡스 3부위',
    amount: '150000', // PostgREST 는 bigint 를 글자로 줄 수 있다
    includes: [],
    benefit_stack: 'yes',
    note_ko: '독일산 수입 보톡스',
    labels: { en: 'Wrinkle Botox 3 areas' },
    notes: { en: 'German imported botulinum toxin' },
  }),
  row({ id: 'cccccccc-0000-0000-0000-000000000003', event_id: EVENT_LONG.id, sort_order: 1, label_ko: '수험생 스킨부스터', amount: 99000, includes: [], benefit_stack: 'no', labels: {} }),
  row({ id: 'dddddddd-0000-0000-0000-000000000004', event_id: EVENT_OPEN.id, sort_order: 1, label_ko: '울쎄라피 프라임 상시', amount: 500000, unit: 'starting', benefit_stack: 'yes', labels: { en: 'Ultherapy Prime' } }),
  row({ id: 'eeeeeeee-0000-0000-0000-000000000005', event_id: EVENT_HIDDEN.id, label_ko: '비공개 이벤트 줄' }),
];
const DATA = buildEventPriceData([EVENT_DEC, EVENT_LONG, EVENT_OPEN, EVENT_HIDDEN], ROWS);

describe('buildEventPriceData — DB 줄을 가격 줄로', () => {
  it('공개된 이벤트의 줄만, 이벤트 시작일 · 정렬 순서대로. 기간은 한국 날짜(양 끝 포함)', () => {
    expect(DATA.rows.map((r) => r.labelKo)).toEqual([
      '울쎄라피 프라임 상시',
      '수험생 스킨부스터',
      '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj',
      '주름보톡스 3부위',
    ]);
    const first = DATA.rows[2];
    expect(first).toMatchObject({
      key: 'event.11111111.aaaaaaaa',
      group: 'promo',
      amount: 1000000,
      unit: 'fixed',
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
      includes: ['ulthera.name'],
      benefitStack: 'ask',
      eventSlug: '2026-12-promotion',
    });
  });

  it('손님 언어 이름이 없으면 영어, 영어도 없으면 한국어 이름을 쓴다', () => {
    const limited = DATA.rows[2];
    expect(limited.labels.ja).toBe('（限定特価）ウルセラピープライム 300ショット + オンダリフティング 20kJ');
    expect(limited.labels.fr).toBe('(Limited offer) Ultherapy Prime 300 shots + ONDA Lifting 20kJ');
    expect(DATA.rows[1].labels.en).toBe('수험생 스킨부스터');
  });

  it('글자로 온 금액을 숫자로 읽고, 조건(note)과 그 번역을 싣는다', () => {
    const botox = DATA.rows[3];
    expect(botox.amount).toBe(150000);
    expect(botox.noteKo).toBe('독일산 수입 보톡스');
    expect(botox.notes?.en).toBe('German imported botulinum toxin');
    expect(botox.notes?.ja).toBe('German imported botulinum toxin');
    expect(botox.includes).toBeUndefined();
  });

  it('금액이 이상하거나 이름이 빈 줄, 모르는 이벤트의 줄은 버린다', () => {
    const data = buildEventPriceData(
      [EVENT_DEC],
      [row({ amount: 0 }), row({ id: 'x2', amount: 'abc' }), row({ id: 'x3', label_ko: '  ' }), row({ id: 'x4', event_id: 'nope' }), row({ id: 'ok000000' })]
    );
    expect(data.rows).toHaveLength(1);
    expect(buildEventPriceData(null, undefined)).toEqual(EMPTY_EVENT_PRICE_DATA);
  });

  it('줄이 있는 이벤트의 페이지 — 영문 주소만', () => {
    expect(DATA.pages).toEqual([
      { slug: 'ulthera-prime-event', validFrom: '2026-02-06', validUntil: '2099-01-31' },
      { slug: '2026-12-promotion', validFrom: '2026-12-01', validUntil: '2026-12-31' },
    ]);
  });

  it('서명은 내용이 같으면 같고, 금액 · 이름 · 5% 겹침이 바뀌면 달라진다', () => {
    const again = buildEventPriceData([EVENT_DEC, EVENT_LONG, EVENT_OPEN, EVENT_HIDDEN], ROWS);
    expect(again.signature).toBe(DATA.signature);
    const changed = buildEventPriceData([EVENT_DEC], [row({ amount: 1100000 })]);
    const stack = buildEventPriceData([EVENT_DEC], [row({ benefit_stack: 'yes' })]);
    const one = buildEventPriceData([EVENT_DEC], [row({})]);
    expect(new Set([one.signature, changed.signature, stack.signature, EMPTY_EVENT_PRICE_DATA.signature]).size).toBe(4);
  });
});

describe('getPriceRows — DB 줄이 있으면 프로모션 묶음은 DB 줄이다', () => {
  it('12월: 코드에는 12월 줄이 없고, DB 줄이 M01 부터 붙는다', () => {
    expect(getPriceRows(DEC_18).filter((r) => r.group === 'promo')).toEqual([]);
    const promo = getPriceRows(DEC_18, { events: DATA }).filter((r) => r.group === 'promo');
    expect(promo.map((r) => `${r.id} ${r.labelKo}`)).toEqual([
      'M01 울쎄라피 프라임 상시',
      'M02 수험생 스킨부스터',
      'M03 (한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj',
      'M04 주름보톡스 3부위',
    ]);
  });

  it('표시 종류: 이번 달에 끝나면 month, 더 길면 event, 상시(2090년 이후)면 open', () => {
    const promo = getPriceRows(DEC_18, { events: DATA }).filter((r) => r.group === 'promo');
    expect(promo.map((r) => r.promoKind)).toEqual(['open', 'event', 'month', 'month']);
  });

  it('기간이 지난 DB 줄은 빠진다 — 1월에는 12월 프로모션 줄이 없다', () => {
    const promo = getPriceRows(JAN_2, { events: DATA }).filter((r) => r.group === 'promo');
    expect(promo.map((r) => r.labelKo)).toEqual(['울쎄라피 프라임 상시', '수험생 스킨부스터']);
  });

  it('오늘 유효한 DB 줄이 있으면 코드의 프로모션 줄은 쓰지 않는다. 없으면 코드 줄 그대로', () => {
    const decOnly = buildEventPriceData([EVENT_DEC], ROWS);
    const novWithDb = getPriceRows(NOV_2, { events: decOnly }).filter((r) => r.group === 'promo');
    expect(novWithDb).toHaveLength(43);
    expect(novWithDb.every((r) => r.key.startsWith('promo.2026-11.'))).toBe(true);
    const novOpen = getPriceRows(NOV_2, { events: DATA }).filter((r) => r.group === 'promo');
    expect(novOpen.map((r) => r.labelKo)).toEqual(['울쎄라피 프라임 상시']);
  });

  it('물은 시술이 든 DB 줄을 찾는다 (includes)', () => {
    const rows = getPriceRows(DEC_18, { events: DATA });
    const ulthera = rows.find((r) => r.key === 'ulthera.name.shot400')!;
    expect(promoRowsIncluding(ulthera, rows).map((r) => r.labelKo)).toEqual([
      '울쎄라피 프라임 상시',
      '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj',
    ]);
  });
});

describe('getKnowledge — DB 줄과 이벤트 페이지', () => {
  it('DB 줄이 바뀌면 다른 자료, 같으면 같은 객체', () => {
    const a = getKnowledge('en', DEC_18, { events: DATA });
    expect(getKnowledge('en', DEC_18, { events: DATA })).toBe(a);
    expect(getKnowledge('en', DEC_18)).not.toBe(a);
    expect(a.priceText).toContain('(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj — KRW 1,000,000');
    expect(a.priceText).not.toContain('지금 등록된 프로모션 가격 줄이 없다');
  });

  it('지시문의 가격 줄: 5% 겹침이 정해지지 않았거나 안 되는 줄, 조건이 있는 줄은 그 표시를 단다', () => {
    const text = getKnowledge('en', DEC_18, { events: DATA }).priceText;
    expect(text).toContain('{{M03}} (한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj — KRW 1,000,000 [5% 적용 여부: 직원 확인]');
    expect(text).toContain('{{M02}} 수험생 스킨부스터 — KRW 99,000 [5% 적용 안 됨]');
    expect(text).toContain('{{M04}} 주름보톡스 3부위 — KRW 150,000 [조건: 독일산 수입 보톡스]');
    expect(text).toContain('{{M01}} 울쎄라피 프라임 상시 — KRW 500,000 부터\n');
  });

  it('사실 문장: 5% 표시가 있는 줄은 그 표시를 따르고, 가격 줄이 없는 금액 · 원장 지정은 직원 확인', () => {
    const facts = buildFactsText('en', DEC_18);
    expect(facts).toContain('[5% 적용 여부: 직원 확인]');
    expect(facts).toContain('가격 줄이 없는 금액은 지어내지 않는다');
    expect(facts).not.toContain('나중에 금액을 보내 주겠다고 약속하지 않는다');
    expect(facts).toContain('특정 원장이 상담 · 시술을 직접 하는지, 원장을 지정할 수 있는지와 그 비용은 직원 확인');
  });

  it('이달 프로모션 페이지 주소가 사실 문장과 써도 되는 주소에 들어간다', () => {
    const url = 'https://liv-clinic.net/en/events/2026-12-promotion';
    expect(buildFactsText('en', DEC_18)).not.toContain(url);
    expect(buildFactsText('en', DEC_18, false, DATA.pages)).toContain(`이달 프로모션 페이지(구성과 금액이 포스터로 나와 있다): ${url}`);
    const urls = allowedUrls('en', DEC_18, DATA.pages);
    expect(urls).toContain(url);
    expect(urls).toContain('https://liv-clinic.net/en/events/ulthera-prime-event');
    expect(allowedUrls('en', JAN_2, DATA.pages)).not.toContain(url);
  });
});

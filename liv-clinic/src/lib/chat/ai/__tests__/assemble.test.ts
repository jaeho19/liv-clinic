import { describe, it, expect } from 'vitest';
import { assembleReply, MAX_ASSEMBLED_CHARS, mentionsClinicMessenger, type AssembleArgs } from '../assemble';
import { EMPTY_BOOKING, type BookingFields } from '../booking';
import { getKnowledge, type PriceRow } from '../knowledge';

const NOW = new Date('2026-10-02T07:20:00Z');
const K = getKnowledge('en', NOW);
const idOf = (key: string) => K.rows.find((r) => r.key === key)!.id;
const THERMAGE = idOf('thermage.name.shot600');
const PROMO = idOf('promo.2026-10.20');
const FEE = idOf('fee.consult');

const BOOKING: BookingFields = { ...EMPTY_BOOKING, date: '2026-10-14', time: '14:00', partySize: 2, name: 'Emma' };
const WHATSAPP = { channel: 'whatsapp' as const, handle: '+65 9123 4567' };
// 프로모션 줄 붙이기는 그 describe 에서만 본다 — 다른 시험은 includes 를 뗀 자료로 그린다(써마지 줄 하나가 그대로 한 줄이 되게)
const withoutIncludes = (rows: ReadonlyMap<string, PriceRow>): Map<string, PriceRow> =>
  new Map([...rows].map(([id, row]) => [id, { ...row, includes: undefined }]));
const base: AssembleArgs = {
  locale: 'en',
  reply: 'Hello!',
  rowById: withoutIncludes(K.rowById),
  identityQuestion: false,
  bookingEvent: null,
  booking: EMPTY_BOOKING,
  contact: null,
  promise: { slot: 'open', nextBusinessDay: null },
};

describe('assembleReply — 금액 줄', () => {
  it('꼬리표가 없으면 글이 그대로 나간다', () => {
    const a = assembleReply({ ...base, reply: 'Hello!\nHow can we help?' });
    expect(a).toEqual({
      text: 'Hello!\nHow can we help?',
      historyText: 'Hello!\nHow can we help?',
      usedRows: [],
      usedOffers: [],
      shownKeys: [],
      autoChecksKo: [],
    });
  });

  it('꼬리표 자리에 금액 줄이 들어가고, 마지막 금액 줄 아래에 금액 안내가 한 번 붙는다', () => {
    const a = assembleReply({
      ...base,
      reply: `Here are the regular and promotion options:\n{{${THERMAGE}}}\n{{${PROMO}}}\nWhat date would you prefer?`,
    });
    expect(a.text).toBe(
      [
        'Here are the regular and promotion options:',
        '• Thermage FLX · 600 shots: from KRW 2,400,000 (KRW 2,640,000 incl. VAT)',
        "• Thermage FLX 600 shots + ONDA Lifting 30kJ + LDM care (this month's promotion, until Oct 31): KRW 2,200,000 (KRW 2,420,000 incl. VAT)",
        'The exact amount is decided after your consultation with the doctor; the amounts above are approximate.',
        'What date would you prefer?',
      ].join('\n')
    );
    expect(a.usedRows.map((r) => r.key)).toEqual(['thermage.name.shot600', 'promo.2026-10.20']);
  });

  it('이력용 글에는 금액이 없고 가격 줄의 한국어 이름만 남는다', () => {
    const a = assembleReply({ ...base, reply: `Prices:\n{{${THERMAGE}}}\nOK?` });
    expect(a.historyText).toBe('Prices:\n[price line shown: 써마지 FLX · 600샷]\nOK?');
    expect(a.historyText).not.toMatch(/KRW|\d{1,3},\d{3}/);
  });

  it('문장 안에 섞인 꼬리표는 문장 아래의 금액 줄로 옮긴다', () => {
    const a = assembleReply({ ...base, reply: `The consultation fee is {{${FEE}}} and it is deducted on the day.` });
    // 상담비 줄에는 부가세 포함 금액도, "대략적인 금액" 안내도 붙지 않는다
    expect(a.text.split('\n')).toEqual([
      'The consultation fee is and it is deducted on the day.',
      '• 1:1 consultation fee (fully deducted from the procedure cost if a procedure is received the same day): KRW 10,000',
    ]);
  });

  it('상담비 줄과 시술 금액 줄이 함께 있으면 금액 안내는 마지막 시술 금액 줄 아래에 붙는다', () => {
    const a = assembleReply({ ...base, reply: `{{${THERMAGE}}}\n{{${FEE}}}\nOK?` });
    const lines = a.text.split('\n');
    expect(lines[0]).toContain('KRW 2,400,000');
    expect(lines[1]).toBe('The exact amount is decided after your consultation with the doctor; the amounts above are approximate.');
    expect(lines[2]).toContain('KRW 10,000');
    expect(lines[3]).toBe('OK?');
  });

  it('글머리표만 남은 줄은 버리고, 같은 꼬리표를 잇달아 쓰면 한 번만 보여 준다', () => {
    const a = assembleReply({ ...base, reply: `• {{${THERMAGE}}}\n• {{${THERMAGE}}}\nThanks` });
    expect(a.text.split('\n')).toHaveLength(3); // 금액 줄 · 금액 안내 · Thanks
    expect(a.usedRows).toHaveLength(1);
  });

  it('번호·가운뎃점만 남은 줄도 버린다', () => {
    const a = assembleReply({ ...base, reply: `1. {{${THERMAGE}}}\n2) {{${PROMO}}}\n・{{${FEE}}}\nThanks` });
    const lines = a.text.split('\n');
    expect(lines).toHaveLength(5); // 금액 줄 둘 · 금액 안내 · 상담비 줄 · Thanks
    expect(lines.every((l) => l.startsWith('• ') || l.startsWith('The exact amount') || l === 'Thanks')).toBe(true);
  });

  it('같은 꼬리표를 떨어진 자리에 다시 쓰면 다시 보여 준다 — 소제목 아래가 비지 않게. 쓰인 가격 줄에는 한 번만 넣는다', () => {
    const a = assembleReply({
      ...base,
      reply: `Regular price:\n{{${THERMAGE}}}\nFor comparison with the promotion:\n{{${PROMO}}}\n{{${THERMAGE}}}`,
    });
    expect(a.text.match(/Thermage FLX · 600 shots: from KRW 2,400,000/g)).toHaveLength(2);
    expect(a.usedRows.map((r) => r.key)).toEqual(['thermage.name.shot600', 'promo.2026-10.20']);
    expect(a.text.match(/The exact amount/g)).toHaveLength(1);
  });

  it('없는 꼬리표는 조용히 버린다(검사를 통과했다면 일어나지 않는다)', () => {
    const a = assembleReply({ ...base, reply: 'Price:\n{{P999}}\nBye' });
    expect(a.text).toBe('Price:\nBye');
    expect(a.usedRows).toEqual([]);
  });

  it('부가세 표기 규칙을 넘기면 그 규칙으로 그린다', () => {
    const a = assembleReply({ ...base, reply: `{{${THERMAGE}}}`, vat: 'excluded' });
    expect(a.text).toBe(
      '• Thermage FLX · 600 shots: from KRW 2,400,000\nPrices exclude VAT. The exact amount is decided after your consultation with the doctor; the amounts above are approximate.'
    );
  });

  it('손님 언어의 이름과 문구로 그린다', () => {
    const ja = getKnowledge('ja', NOW);
    const a = assembleReply({ ...base, locale: 'ja', rowById: withoutIncludes(ja.rowById), reply: `料金はこちらです。\n{{${THERMAGE}}}` });
    const lines = a.text.split('\n');
    expect(lines[1]).toMatch(/^• .+：KRW 2,400,000〜（税込 KRW 2,640,000）$/);
    expect(lines[2]).toBe('正確な金額は医師の診察後に決まります。上記はおおよその金額です。');
  });
});

describe('assembleReply — 관련 프로모션 줄을 붙인다 (2026-10-23 · 자리는 스펙 2026-12-18 §2.3)', () => {
  const full: AssembleArgs = { ...base, rowById: K.rowById };
  const CAVEAT = 'The exact amount is decided after your consultation with the doctor; the amounts above are approximate.';
  const LEAD = 'Related promotions available now:';
  const THERMAGE_LINE = '• Thermage FLX · 600 shots: from KRW 2,400,000 (KRW 2,640,000 incl. VAT)';
  const M16_LINE =
    "• Ultherapy Prime 200 shots + Thermage FLX 600 shots + LDM care (this month's promotion, until Oct 31): KRW 2,500,000 (KRW 2,750,000 incl. VAT)";
  const M20_LINE =
    "• Thermage FLX 600 shots + ONDA Lifting 30kJ + LDM care (this month's promotion, until Oct 31): KRW 2,200,000 (KRW 2,420,000 incl. VAT)";

  it('AI가 기본 가격 줄만 쓰면, 그 시술이 든 프로모션 줄을 머리 줄과 함께 맺음말(closing) 앞에 묶어 넣는다', () => {
    const a = assembleReply({
      ...full,
      reply: `Here is the price:\n{{${THERMAGE}}}\nIt takes about 45 minutes.\n{{B01}}`,
      closing: 'If you leave a WeChat ID or an email, our team can follow up there.\nWhat date would you prefer?',
      benefitText: 'BENEFIT',
    });
    expect(a.text.split('\n')).toEqual([
      'Here is the price:',
      THERMAGE_LINE,
      'It takes about 45 minutes.',
      'BENEFIT',
      LEAD,
      M16_LINE,
      M20_LINE,
      CAVEAT,
      'If you leave a WeChat ID or an email, our team can follow up there.',
      'What date would you prefer?',
    ]);
    expect(a.usedRows.map((r) => r.key)).toEqual(['thermage.name.shot600', 'promo.2026-10.16', 'promo.2026-10.20']);
    expect(a.shownKeys).toEqual(['thermage.name.shot600', 'benefit', 'promo.2026-10.16', 'promo.2026-10.20']);
    expect(a.historyText).toBe(
      [
        'Here is the price:',
        '[price line shown: 써마지 FLX · 600샷]',
        'It takes about 45 minutes.',
        '[direct-booking benefit sentence shown]',
        LEAD,
        '[price line shown: [리프팅] 울쎄라피 프라임 200샷 + 써마지 FLX 600샷 + LDM관리]',
        '[price line shown: [리프팅] 써마지 FLX 600샷 + 온다리프팅 30kJ + LDM관리]',
        'If you leave a WeChat ID or an email, our team can follow up there.',
        'What date would you prefer?',
      ].join('\n')
    );
  });

  it('맺음말이 따로 없으면 끝의 질문 · 혜택 줄 앞에 넣는다', () => {
    const a = assembleReply({ ...full, reply: `Here is the price:\n{{${THERMAGE}}}\n{{B01}}\nWhat date would you prefer?`, benefitText: 'BENEFIT' });
    expect(a.text.split('\n')).toEqual(['Here is the price:', THERMAGE_LINE, LEAD, M16_LINE, M20_LINE, CAVEAT, 'BENEFIT', 'What date would you prefer?']);
  });

  it('끝에 질문이 없으면 맨 끝에 붙인다', () => {
    const a = assembleReply({ ...full, reply: `Here is the price:\n{{${THERMAGE}}}\nIt is done on the same day.` });
    expect(a.text.split('\n')).toEqual(['Here is the price:', THERMAGE_LINE, 'It is done on the same day.', LEAD, M16_LINE, M20_LINE, CAVEAT]);
  });

  it('AI가 이미 쓴 프로모션 줄은 다시 붙이지 않고, 빠진 것만 머리 줄 없이 그 아래에 잇는다', () => {
    const a = assembleReply({ ...full, reply: `{{${THERMAGE}}}\nThis month's promotion also includes it:\n{{${PROMO}}}\nOK?` });
    expect(a.text.split('\n')).toEqual([THERMAGE_LINE, "This month's promotion also includes it:", M20_LINE, M16_LINE, CAVEAT, 'OK?']);
  });

  it('이 대화에서 이미 보여 준 프로모션 줄은 다시 붙이지 않는다', () => {
    const a = assembleReply({
      ...full,
      reply: `{{${THERMAGE}}}\nOK?`,
      shownPromoKeys: new Set(['promo.2026-10.16']),
    });
    expect(a.text.split('\n')).toEqual([THERMAGE_LINE, LEAD, M20_LINE, CAVEAT, 'OK?']);
    const none = assembleReply({ ...full, reply: `{{${THERMAGE}}}\nOK?`, shownPromoKeys: new Set(['promo.2026-10.16', 'promo.2026-10.20']) });
    expect(none.text.split('\n')).toEqual([THERMAGE_LINE, CAVEAT, 'OK?']);
  });

  it('시술 하나에 두 줄까지 붙인다 — 울쎄라가 든 10월 묶음은 여럿이지만 둘만', () => {
    const a = assembleReply({ ...full, reply: `{{${idOf('ulthera.name.shot400')}}}\n{{${idOf('ulthera.name.shot600')}}}` });
    const promo = a.usedRows.filter((r) => r.group === 'promo');
    expect(promo).toHaveLength(2);
    expect(promo.every((r) => r.includes?.some((p) => 'ulthera.name.shot400'.startsWith(p)))).toBe(true);
  });

  it('프로모션 묶음에 없는 시술이면 아무것도 붙이지 않는다', () => {
    const a = assembleReply({ ...full, reply: `{{${idOf('botox.botoxContour.xeomin')}}}` });
    expect(a.usedRows.map((r) => r.key)).toEqual(['botox.botoxContour.xeomin']);
  });

  it('프로모션 기간이 지난 달에는 붙이지 않는다', () => {
    const dec = getKnowledge('en', new Date('2026-12-02T03:00:00Z'));
    const id = dec.rows.find((r) => r.key === 'thermage.name.shot600')!.id;
    const a = assembleReply({ ...full, rowById: dec.rowById, reply: `{{${id}}}` });
    expect(a.usedRows.map((r) => r.key)).toEqual(['thermage.name.shot600']);
  });

  it('한 답의 금액 줄은 8개를 넘지 않는다 — 넘치는 프로모션 줄은 붙이지 않는다', () => {
    const tags = [
      'thermage.name.shot600',
      'thermage.name.eyeTip225',
      'ulthera.name.shot100',
      'ulthera.name.shot400',
      'ulthera.name.shot600',
      'skinbooster.rejuran.volume2cc',
    ]
      .map((k) => `{{${idOf(k)}}}`)
      .join('\n');
    const a = assembleReply({ ...full, reply: tags });
    expect(a.usedRows.filter((r) => r.group === 'base')).toHaveLength(6);
    expect(a.usedRows).toHaveLength(8);
    expect(a.usedRows[6].key).toBe('promo.2026-10.16');
  });

  it('제안 줄 안에 나온 기본 가격 줄로는 붙이지 않는다', () => {
    const KO = getKnowledge('en', NOW, { offers: true });
    // 울쎄라 '가볍게' 제안 — 울쎄라피 프라임 100샷 + 슈링크 300샷 (울쎄라는 이달 프로모션 묶음 둘에 들어 있다)
    const offer = KO.offers.find((o) => o.rowKeys.includes('ulthera.name.shot100'))!;
    expect(offer).toBeDefined();
    const a = assembleReply({ ...full, rowById: KO.rowById, offerById: KO.offerById, reply: `{{${offer.id}}}` });
    expect(a.usedRows.map((r) => r.key)).toEqual(offer.rowKeys);
  });
});

describe('assembleReply — 정체 답 · 가예약 요약', () => {
  it('정체를 물었으면 맨 앞에 정해진 문장이 붙는다', () => {
    const a = assembleReply({ ...base, reply: 'How can we help you today?', identityQuestion: true });
    expect(a.text).toBe(
      'An automated assistant answers first here, and our team confirms all bookings.\nHow can we help you today?'
    );
    expect(a.historyText.split('\n')[0]).toBe(
      '[told the visitor that an automated assistant answers first and that our team confirms all bookings]'
    );
  });

  it('가예약이 처음 찼으면 맨 끝에 요약과 확정 약속이 붙는다', () => {
    const a = assembleReply({ ...base, reply: 'Thank you, Emma.', bookingEvent: 'requested', booking: BOOKING, contact: WHATSAPP });
    expect(a.text).toBe(
      [
        'Thank you, Emma.',
        '',
        'Tentative booking (not yet confirmed)',
        '• Date: Wed, Oct 14, 2026 · 14:00 (Korea time)',
        '• Guests: 2',
        '• Name: Emma',
        '• Contact: WhatsApp +65 9123 4567',
        'We will send your booking confirmation today via WhatsApp.',
      ].join('\n')
    );
    expect(a.historyText).toBe(
      'Thank you, Emma.\n[tentative booking summary shown (new): 10/14(수) 14:00; told the visitor when we will send the confirmation]'
    );
  });

  it('바뀐 가예약은 제목과 이력 표시가 다르다', () => {
    const a = assembleReply({ ...base, reply: 'Noted.', bookingEvent: 'changed', booking: BOOKING, contact: WHATSAPP });
    expect(a.text).toContain('Updated tentative booking (not yet confirmed)');
    expect(a.historyText).toContain('summary shown (updated)');
  });

  it('알릴 일이 없거나 연락처가 없으면 요약을 붙이지 않는다', () => {
    expect(assembleReply({ ...base, reply: 'Hi', booking: BOOKING, contact: WHATSAPP }).text).toBe('Hi');
    expect(assembleReply({ ...base, reply: 'Hi', bookingEvent: 'requested', booking: BOOKING, contact: null }).text).toBe('Hi');
  });

  it('금액 줄 · 정체 답 · 가예약 요약이 함께 있어도 순서는 정체 답 → 글(금액 줄) → 요약', () => {
    const a = assembleReply({
      ...base,
      reply: `Price:\n{{${THERMAGE}}}`,
      identityQuestion: true,
      bookingEvent: 'requested',
      booking: BOOKING,
      contact: WHATSAPP,
    });
    const text = a.text;
    expect(text.indexOf('An automated assistant')).toBe(0);
    expect(text.indexOf('KRW 2,400,000')).toBeGreaterThan(text.indexOf('Price:'));
    expect(text.indexOf('Tentative booking')).toBeGreaterThan(text.indexOf('The exact amount'));
    expect(text.length).toBeLessThan(MAX_ASSEMBLED_CHARS);
  });
});

describe('assembleReply — 제안 줄 · 혜택 문장 (제안형 응대)', () => {
  const KO = getKnowledge('en', NOW, { offers: true });
  const offer = (key: string) => KO.offers.find((o) => o.key === key)!;
  const withOffers: AssembleArgs = {
    ...base,
    rowById: KO.rowById,
    offerById: KO.offerById,
    benefitText: 'BENEFIT SENTENCE',
  };

  it('{{C…}} 자리에 앞 문장 · 그 구성의 금액 줄 · 금액 안내 · 마지막 문장이 들어간다', () => {
    const c = offer('sculptra.first');
    const a = assembleReply({ ...withOffers, reply: `We will confirm the Sculptra price.\n{{${c.id}}}\nWhat time works for you?` });
    expect(a.text).toBe(
      [
        'We will confirm the Sculptra price.',
        "Sculptra can be combined with a lifting treatment such as Ultherapy Prime or Thermage at the same consultation. This month's set:",
        "• Ultherapy Prime 300 shots + ONDA Lifting 60kJ + calming pack (this month's promotion, until Oct 31): KRW 1,590,000 (KRW 1,749,000 incl. VAT)",
        'The exact amount is decided after your consultation with the doctor; the amounts above are approximate.',
        'Which combination suits you is decided by the doctor at the consultation.',
        'What time works for you?',
      ].join('\n')
    );
    expect(a.usedOffers).toEqual([c]);
    expect(a.shownKeys).toEqual(['sculptra.first', 'promo.2026-10.19']);
    expect(a.historyText).toContain('[suggestion shown: 스컬트라 — first]');
    expect(a.historyText).toContain('[price line shown: [리프팅] 울쎄라피 프라임 300샷 + 온다리프팅 60kJ + 진정팩]');
    expect(a.historyText).not.toMatch(/1,590,000/);
  });

  it('가격 부담 줄은 "할인은 더 드릴 수 없다"로 시작하고 예산 문장으로 끝난다', () => {
    const a = assembleReply({ ...withOffers, reply: `{{${offer('ulthera.lighter').id}}}` });
    const lines = a.text.split('\n');
    expect(lines[0]).toBe('We are not able to add a further discount here. Lighter options include:');
    expect(lines[lines.length - 1]).toBe('The doctor will go through what fits your budget and your concerns at the consultation.');
  });

  it('{{B01}} 자리에 혜택 문장이 한 번 들어간다', () => {
    const a = assembleReply({ ...withOffers, reply: 'Yes, we offer Sculptra.\n{{B01}}\nWhen are you visiting?' });
    expect(a.text).toBe('Yes, we offer Sculptra.\nBENEFIT SENTENCE\nWhen are you visiting?');
    expect(a.historyText).toContain('[direct-booking benefit sentence shown]');
    expect(a.shownKeys).toEqual(['benefit']);
  });

  it('가예약 요약 아래 · 확정 약속 앞에 혜택 한 줄이 붙는다', () => {
    const a = assembleReply({
      ...withOffers,
      reply: 'Thank you, Emma.',
      bookingEvent: 'requested',
      booking: BOOKING,
      contact: WHATSAPP,
      benefitLine: 'BENEFIT LINE',
    });
    const lines = a.text.split('\n');
    expect(lines[lines.length - 2]).toBe('BENEFIT LINE');
    expect(lines[lines.length - 1]).toBe('We will send your booking confirmation today via WhatsApp.');
    expect(a.shownKeys).toContain('benefit-line');
    expect(a.historyText).toContain('and the direct-booking benefit]');
  });
});

describe('assembleReply — 예상 결제 금액 (스펙 2026-12-18 §2.2)', () => {
  const CAVEAT = 'The exact amount is decided after your consultation with the doctor; the amounts above are approximate.';
  const ULTHERA_400 = idOf('ulthera.name.shot400');

  it('총액을 물었으면 시술 금액 줄마다 계산 줄을 붙이고, 금액 안내는 마지막 계산 줄 아래에 한 번', () => {
    const a = assembleReply({ ...base, reply: `1. Ultherapy Prime 400 shots:\n{{${ULTHERA_400}}}\n2. Consultation:\n{{${FEE}}}`, totalRequested: true });
    const lines = a.text.split('\n');
    expect(lines[0]).toBe('1. Ultherapy Prime 400 shots:');
    expect(lines[1]).toMatch(/^• Ultherapy Prime · 400 shots: from KRW 1,800,000 \(KRW 1,980,000 incl\. VAT\)$/);
    expect(lines[2]).toBe('  → With the 5% chat-booking discount (−KRW 99,000): estimated from KRW 1,881,000 incl. VAT');
    expect(lines[3]).toBe(CAVEAT);
    expect(lines[4]).toBe('2. Consultation:');
    expect(lines[5]).toContain('KRW 10,000');
    expect(lines).toHaveLength(6);
    expect(a.autoChecksKo).toEqual([]);
  });

  it('이력용 글에는 계산한 금액이 없고 보여 줬다는 표시만 남는다', () => {
    const a = assembleReply({ ...base, reply: `{{${ULTHERA_400}}}`, totalRequested: true });
    expect(a.historyText).toBe('[price line shown: 울쎄라피 프라임 · 400샷]\n[estimated total with VAT and the 5% chat-booking discount shown]');
    expect(a.historyText).not.toMatch(/KRW|\d{1,3},\d{3}/);
  });

  it('5% 겹침을 직원이 확인해야 하는 줄은 계산하지 않고, 직원 확인 항목을 만든다', () => {
    const rows = new Map(
      [...base.rowById].map(([id, row]) => [id, id === PROMO ? { ...row, benefitStack: 'ask' as const } : row])
    );
    const a = assembleReply({ ...base, rowById: rows, reply: `{{${THERMAGE}}}\n{{${PROMO}}}`, totalRequested: true });
    const lines = a.text.split('\n');
    expect(lines[1]).toMatch(/^  → With the 5% chat-booking discount/);
    expect(lines[3]).toBe('  → 5% chat-booking discount: our team will confirm whether it applies to this offer.');
    expect(a.autoChecksKo).toEqual(['「[리프팅] 써마지 FLX 600샷 + 온다리프팅 30kJ + LDM관리」 채팅 예약 5% 적용 여부']);
    expect(a.historyText).toContain('[told the visitor that our team will confirm whether the 5% discount applies to this offer]');
  });

  it('총액을 묻지 않았으면 계산 줄도 직원 확인 항목도 없다', () => {
    const rows = new Map([...base.rowById].map(([id, row]) => [id, { ...row, benefitStack: 'ask' as const }]));
    const a = assembleReply({ ...base, rowById: rows, reply: `{{${THERMAGE}}}` });
    expect(a.text.split('\n')).toHaveLength(2);
    expect(a.autoChecksKo).toEqual([]);
  });

  it('프로그램이 붙인 관련 프로모션 줄에도 계산 줄이 붙는다', () => {
    const a = assembleReply({ ...base, rowById: K.rowById, reply: `{{${THERMAGE}}}\nOK?`, totalRequested: true });
    const lines = a.text.split('\n');
    expect(lines.filter((l) => l.startsWith('• '))).toHaveLength(3);
    expect(lines.filter((l) => l.startsWith('  → With the 5% chat-booking discount'))).toHaveLength(3);
    expect(lines[lines.length - 2]).toBe(CAVEAT);
    expect(lines[lines.length - 1]).toBe('OK?');
  });
});

describe('assembleReply — 손님 번호 안내 (2027-01)', () => {
  const HINT = 'Mention this code so we can find your chat: 4827';
  const withNumber: AssembleArgs = { ...base, guestNumber: '4827' };

  it('AI가 병원 WeChat 아이디를 적었으면 맨 끝에 손님 번호를 보내 달라는 한 줄이 붙는다', () => {
    const a = assembleReply({ ...withNumber, reply: 'You can add us on WeChat: livps0414\nWhat date would you prefer?' });
    expect(a.text).toBe(['You can add us on WeChat: livps0414', 'What date would you prefer?', HINT].join('\n'));
  });

  it('이력용 글에는 번호 숫자를 남기지 않는다 (AI가 숫자를 따라 쓰지 않게)', () => {
    const a = assembleReply({ ...withNumber, reply: 'Our WeChat ID is livps0414.' });
    expect(a.historyText).toBe(
      'Our WeChat ID is livps0414.\n[asked the visitor to send their chat code when they message us on a messenger — the system adds the code]'
    );
    expect(a.historyText).not.toContain('4827');
  });

  it('병원 WhatsApp 번호(띄어 쓴 꼴) · LINE 친구 추가 링크가 들어 있어도 붙는다', () => {
    for (const reply of [
      'Our WhatsApp is +82 10-6888-2773.',
      'WhatsApp: 010 6888 2773',
      'Message us here: https://wa.me/821068882773',
      'Add us on LINE: https://line.me/ti/p/VJYu9BSnsX',
    ]) {
      expect(assembleReply({ ...withNumber, reply }).text, reply).toBe(`${reply}\n${HINT}`);
    }
  });

  it('LINE 을 남긴 손님의 가예약 요약(병원 LINE 링크가 붙는다) 뒤에도 붙는다', () => {
    const a = assembleReply({
      ...withNumber,
      reply: 'Thank you, Emma.',
      bookingEvent: 'requested',
      booking: BOOKING,
      contact: { channel: 'line', handle: 'emma_line' },
    });
    const lines = a.text.split('\n');
    expect(lines[lines.length - 2]).toContain('https://line.me/ti/p/VJYu9BSnsX');
    expect(lines[lines.length - 1]).toBe(HINT);
  });

  it('병원 메신저 연락처가 없는 답에는 붙지 않는다 — 손님의 연락처만 있는 가예약 요약도 마찬가지', () => {
    expect(assembleReply({ ...withNumber, reply: 'Ulthera takes about an hour.' }).text).toBe('Ulthera takes about an hour.');
    const booked = assembleReply({ ...withNumber, reply: 'Thank you, Emma.', bookingEvent: 'requested', booking: BOOKING, contact: WHATSAPP });
    expect(booked.text).toContain('+65 9123 4567');
    expect(booked.text).not.toContain('Mention this code');
  });

  it('손님 번호를 넘기지 않으면 붙지 않는다', () => {
    expect(assembleReply({ ...base, reply: 'Our WeChat ID is livps0414.' }).text).toBe('Our WeChat ID is livps0414.');
    expect(assembleReply({ ...base, guestNumber: null, reply: 'Our WeChat ID is livps0414.' }).text).toBe('Our WeChat ID is livps0414.');
  });

  it('손님 언어로 붙는다', () => {
    const ja = assembleReply({ ...withNumber, locale: 'ja', reply: 'WeChat ID: livps0414' });
    expect(ja.text).toBe('WeChat ID: livps0414\nこのコードをお送りいただければ、相談内容を引き継ぎます：4827');
    const zh = assembleReply({ ...withNumber, locale: 'zh', reply: '微信号：livps0414' });
    expect(zh.text).toBe('微信号：livps0414\n发送此代码，我们即可接续您的咨询记录：4827');
  });

  it('붙이면 길이 한도를 넘는 답에는 붙이지 않는다', () => {
    const body = `WeChat: livps0414 ${'a'.repeat(MAX_ASSEMBLED_CHARS - 30)}`;
    const a = assembleReply({ ...withNumber, reply: body });
    expect(a.text).toBe(body);
    expect(a.text.length).toBeLessThanOrEqual(MAX_ASSEMBLED_CHARS);
  });
});

describe('mentionsClinicMessenger — 병원 메신저 연락처가 글에 있는가', () => {
  it('WeChat 아이디(대소문자 무시) · WhatsApp 번호 · LINE 링크 · wa.me 링크', () => {
    for (const text of ['livps0414', 'LIVPS0414', '+82 10-6888-2773', '+82 (10) 6888 2773', '01068882773', 'https://line.me/ti/p/VJYu9BSnsX', 'wa.me/821068882773']) {
      expect(mentionsClinicMessenger(text), text).toBe(true);
    }
  });
  it('금액 · 날짜 · 손님의 번호 · 다른 전화번호는 아니다', () => {
    for (const text of [
      'KRW 2,400,000 (KRW 2,640,000 incl. VAT)',
      'October 14, 14:00',
      '+65 9123 4567',
      // 숫자가 글 여기저기에 흩어져 있을 뿐이다 — 이어 붙여 병원 번호로 읽지 않는다
      'Room 10, 6888 shots in total, code 2773',
      'Please call 02-544-4888',
      'LINE ID: emma_line',
    ]) {
      expect(mentionsClinicMessenger(text), text).toBe(false);
    }
  });
});

import { describe, it, expect } from 'vitest';
import { getKnowledge } from '../knowledge';
import {
  buildDynamicPrompt,
  buildHistory,
  buildStaticPrompt,
  buildSystemPrompt,
  contactStateText,
  maskAmounts,
  offerStateText,
  shownPromotionsText,
  type DynamicPromptArgs,
  type HistoryMessage,
} from '../prompt';

const MORNING = new Date('2026-10-02T01:00:00Z');
const EVENING = new Date('2026-10-02T12:00:00Z');
const DYNAMIC: DynamicPromptArgs = {
  locale: 'ja',
  calendarText: '2026-10-02 Fri (today): open 10:00-19:00\n2026-10-03 Sat (tomorrow): open 10:00-16:00',
  nowLine: '2026-10-02 Fri 16:20 — the clinic is open right now.',
  bookingText: 'date: (not given yet)\ncontact: (not given yet)',
  contactStateText: 'No contact on file. You have not asked for one yet in this conversation.',
};

describe('buildStaticPrompt', () => {
  it('규칙 → 사실 문장 → 가격 줄 순서다', () => {
    const text = buildStaticPrompt(getKnowledge('en', MORNING));
    expect(text.startsWith('You are the chat consultant of LIV Plastic Surgery')).toBe(true);
    const at = (s: string) => text.indexOf(s);
    expect(at('# Prices — you never type an amount')).toBeGreaterThan(0);
    expect(at('# Output')).toBeGreaterThan(at('# Hard rules'));
    expect(at('# CLINIC FACTS (Korean)')).toBeGreaterThan(at('# Output'));
    expect(at('# PRICE ROWS (Korean; amounts exclude VAT)')).toBeGreaterThan(at('# CLINIC FACTS (Korean)'));
    expect(text).toContain('{{P001}} 울쎄라피 프라임 · 100샷 — KRW 490,000 부터');
    expect(text).toContain('"identity_question": boolean');
  });

  it('보기로 드는 꼬리표는 실제로 없는 것이다 — 모델이 보기를 그대로 베껴도 엉뚱한 금액이 나가지 않게', () => {
    const k = getKnowledge('en', MORNING);
    const text = buildStaticPrompt(k);
    const rules = text.slice(0, text.indexOf('# CLINIC FACTS (Korean)'));
    const examples = [...rules.matchAll(/\{\{([PMF]\d{2,3})\}\}/g)].map((m) => m[1]);
    expect(examples.length).toBeGreaterThan(0);
    for (const id of examples) expect(k.rowById.has(id), id).toBe(false);
  });

  it('검사와 짝이 되는 규칙이 들어 있다 — 꼬리표는 제 줄에, 대괄호 표시는 따라 쓰지 않는다, 주소는 자료에 있는 것만, 시각은 HH:MM', () => {
    const text = buildStaticPrompt(getKnowledge('en', MORNING));
    expect(text).toContain('on a line of its own');
    expect(text).toContain('Text in square brackets in earlier messages');
    expect(text).toContain('starting with https://');
    expect(text).toContain('not in digits and not in words');
    expect(text).toContain('booking.time: 24-hour Korea time written as HH:MM only');
    expect(text).toContain('a fraction of the price');
    expect(text).toContain('only a contact that the visitor wrote in this conversation');
    // "영구적인가요 · 보장하나요 · 최고인가요"에 정직하게 답하는 법 — 검사가 통과시키는 말("not permanent" · "cannot guarantee")을 알려 준다
    expect(text).toContain('You may say that an effect is "not permanent" and that we "cannot guarantee" a result');
  });

  it('같은 날 · 같은 언어면 시각이 달라도 글자 하나까지 같다 (캐시)', () => {
    expect(buildStaticPrompt(getKnowledge('en', MORNING))).toBe(buildStaticPrompt(getKnowledge('en', EVENING)));
  });

  it('시각·달력·손님 정보가 들어 있지 않다', () => {
    const text = buildStaticPrompt(getKnowledge('en', MORNING));
    expect(text).not.toContain('# CALENDAR');
    expect(text).not.toContain('# NOW');
    expect(text).not.toContain('# BOOKING SO FAR');
  });
});

describe('buildDynamicPrompt · buildSystemPrompt', () => {
  it('달력 → 지금 → 가예약 → 연락처 → 언어 순서다. 답할 시점의 약속은 주지 않는다 (스펙 2026-12-18 §3.1)', () => {
    const text = buildDynamicPrompt(DYNAMIC);
    expect(text).toBe(
      [
        '# CALENDAR (Korea time)',
        '2026-10-02 Fri (today): open 10:00-19:00',
        '2026-10-03 Sat (tomorrow): open 10:00-16:00',
        '',
        '# NOW (Korea time)',
        '2026-10-02 Fri 16:20 — the clinic is open right now.',
        '',
        '# BOOKING SO FAR (server record)',
        'date: (not given yet)',
        'contact: (not given yet)',
        '',
        '# CONTACT STATE',
        'No contact on file. You have not asked for one yet in this conversation.',
        '',
        '# VISITOR LANGUAGE',
        "The visitor is on the Japanese site. Write the reply in the language of the visitor's latest message if that language is English, Japanese, Chinese, Vietnamese, Thai, Russian, French, Mongolian, Arabic or Korean. In any other case, or if you cannot tell, use Japanese.",
      ].join('\n')
    );
  });

  it('이미 보여 준 프로모션은 연락처 뒤 · 언어 앞에, 있을 때만', () => {
    const text = buildDynamicPrompt({ ...DYNAMIC, shownPromotionsText: 'SHOWN' });
    expect(text.indexOf('# PROMOTIONS ALREADY SHOWN\nSHOWN')).toBeGreaterThan(text.indexOf('# CONTACT STATE'));
    expect(text.indexOf('# VISITOR LANGUAGE')).toBeGreaterThan(text.indexOf('# PROMOTIONS ALREADY SHOWN'));
    expect(buildDynamicPrompt(DYNAMIC)).not.toContain('# PROMOTIONS ALREADY SHOWN');
  });

  it('바뀌지 않는 부분이 앞에 온다', () => {
    const k = getKnowledge('ja', MORNING);
    const system = buildSystemPrompt(k, DYNAMIC);
    const fixed = buildStaticPrompt(k);
    expect(system.startsWith(fixed)).toBe(true);
    expect(system.slice(fixed.length)).toBe(`\n\n${buildDynamicPrompt(DYNAMIC)}`);
  });
});

describe('maskAmounts', () => {
  it('금액은 가리고, 샷 수·날짜·시각은 그대로 둔다', () => {
    expect(maskAmounts('Ulthera 600 shots is KRW 2,200,000 (VAT included)')).toBe('Ulthera 600 shots is [amount] (VAT included)');
    expect(maskAmounts('220만원입니다')).toBe('[amount]입니다');
    expect(maskAmounts('600샷 275만 원 → 이벤트 2,200,000원')).toBe('600샷 [amount] → 이벤트 [amount]');
    expect(maskAmounts('10/14 14:00, 2 people, 300-400 shots')).toBe('10/14 14:00, 2 people, 300-400 shots');
  });

  it('검사(guards)와 같은 식을 쓴다 — 다른 문자의 숫자 · 단위 낱말로 쓴 금액도 가린다', () => {
    expect(maskAmounts('サーマジは２４０万ウォンです')).toBe('サーマジは[amount]です');
    expect(maskAmounts('Около 2,4 млн вон')).toBe('Около [amount]');
    expect(maskAmounts('We have 2 wonderful options')).toBe('We have 2 wonderful options');
  });
});

describe('buildHistory', () => {
  const msg = (patch: Partial<HistoryMessage> & { id: string }): HistoryMessage => ({
    sender: 'visitor',
    source: 'app',
    original_text: '',
    translated_text: null,
    ...patch,
  });

  it('손님 글은 원문, AI 답은 이력용 글, 자동 안내는 보인 글, 직원 글은 표시를 붙이고 금액을 가린다', () => {
    const turns = buildHistory(
      [
        msg({ id: 's1', sender: 'system', original_text: 'Hello! How can we help you today?' }),
        msg({ id: 'v1', original_text: 'How much is Thermage?', translated_text: '써마지 얼마인가요?' }),
        msg({ id: 'a1', sender: 'operator', source: 'ai', original_text: '한국어 번역', translated_text: 'Prices:\n• Thermage: from KRW 2,400,000' }),
        msg({ id: 'v2', original_text: 'Can I get a discount?' }),
        msg({ id: 'k1', sender: 'operator', source: 'auto', original_text: '접수했습니다', translated_text: "We've received your message." }),
        msg({ id: 'v3', original_text: 'ok' }),
        msg({ id: 'o1', sender: 'operator', source: 'slack', original_text: '220만원입니다', translated_text: 'It is KRW 2,200,000.' }),
        msg({ id: 'v4', original_text: 'Thanks. Oct 14?' }),
      ],
      new Map([['a1', 'Prices:\n[price line shown: 써마지 레이저 · 600샷]']])
    );
    expect(turns).toEqual([
      { role: 'user', content: 'How much is Thermage?' },
      { role: 'assistant', content: JSON.stringify({ reply: 'Prices:\n[price line shown: 써마지 레이저 · 600샷]' }) },
      { role: 'user', content: 'Can I get a discount?' },
      { role: 'assistant', content: JSON.stringify({ reply: "We've received your message." }) },
      { role: 'user', content: 'ok' },
      { role: 'assistant', content: JSON.stringify({ reply: '[our staff] It is [amount].' }) },
      { role: 'user', content: 'Thanks. Oct 14?' },
    ]);
  });

  it('이력용 글이 없는 AI 답은 보낸 글의 금액을 가려 넣는다', () => {
    const turns = buildHistory(
      [msg({ id: 'a1', sender: 'operator', source: 'ai', original_text: 'x', translated_text: '• Thermage: from KRW 2,400,000' })],
      new Map()
    );
    expect(turns).toEqual([{ role: 'assistant', content: JSON.stringify({ reply: '• Thermage: from [amount]' }) }]);
  });

  it('같은 쪽의 글이 이어지면 한 차례로 합친다', () => {
    const turns = buildHistory(
      [msg({ id: 'v1', original_text: 'Hello' }), msg({ id: 'v2', original_text: 'Anyone there?' })],
      new Map()
    );
    expect(turns).toEqual([{ role: 'user', content: 'Hello\nAnyone there?' }]);
  });

  it('최근 글만 넣는다', () => {
    const many = Array.from({ length: 40 }, (_, i) => msg({ id: `v${i}`, original_text: `m${i}` }));
    const turns = buildHistory(many, new Map(), 30);
    expect(turns).toHaveLength(1);
    expect(turns[0].content.split('\n')).toHaveLength(30);
    expect(turns[0].content.startsWith('m10')).toBe(true);
  });

  it('번역이 없는 직원 글은 원문을 쓴다. 빈 글은 넣지 않는다', () => {
    const turns = buildHistory(
      [
        msg({ id: 'o1', sender: 'operator', source: 'app', original_text: '내일 오전에 연락드리겠습니다', translated_text: null }),
        msg({ id: 'v1', original_text: '   ' }),
      ],
      new Map()
    );
    expect(turns).toEqual([{ role: 'assistant', content: JSON.stringify({ reply: '[our staff] 내일 오전에 연락드리겠습니다' }) }]);
  });
});

describe('제안형 응대 (스펙 2026-10-12 §4.1 · §4.2)', () => {
  it('켜져 있을 때만 제안 규칙 · OFFER ROWS · 반응 출력 칸이 들어간다', () => {
    const on = buildStaticPrompt(getKnowledge('en', MORNING, { offers: true }));
    const off = buildStaticPrompt(getKnowledge('en', MORNING));
    expect(on).toContain('# Suggestions — OFFER ROWS');
    expect(on).toContain('# OFFER ROWS (Korean)');
    expect(on).toContain('"reaction": "R1"|"R2"|"R3"|"R4"|"R5"|"R6"|"R7"|null, "offer_declined": boolean');
    expect(on.indexOf('# OFFER ROWS (Korean)')).toBeGreaterThan(on.indexOf('# PRICE ROWS'));
    expect(off).not.toContain('OFFER ROWS');
    expect(off).not.toContain('"reaction"');
    // 어느 쪽이든 혜택은 {{B01}} 로, 시술이 있는지 물으면 한 줄 소개를 붙인다
    for (const p of [on, off]) {
      expect(p).toContain('by writing the tag {{B01}} on a line of its own');
      expect(p).toContain('시술 한 줄 소개');
    }
  });

  it('보기로 드는 제안 꼬리표 {{C00}} 은 실제로 없다', () => {
    const k = getKnowledge('en', MORNING, { offers: true });
    expect(k.offerById.has('C00')).toBe(false);
  });

  it('OFFER STATE: 첫 답 · 거절 · 남은 수 · 혜택 문장이 나갔는지', () => {
    const base = { offersOn: true, sentReplies: 0, benefitShown: false, declined: false, shownOffers: [], maxOffers: 2 };
    expect(offerStateText(base)).toBe(
      'The direct-booking benefit ({{B01}}) has not been shown yet in this conversation.\nThis is your first reply in this conversation: do not use any suggestion tag.'
    );
    expect(offerStateText({ ...base, sentReplies: 2, declined: true })).toContain('The visitor declined suggestions');
    expect(
      offerStateText({ ...base, sentReplies: 2, benefitShown: true, shownOffers: [{ id: 'C01', label: '스컬트라 — first' }] })
    ).toBe(
      [
        'The direct-booking benefit ({{B01}}) was already shown in this conversation. Write it again only if the visitor asks about the benefit or a discount.',
        'Suggestions already shown: 스컬트라 — first ({{C01}}).',
        'Suggestions you may still make in this conversation: 1 (at most one per reply).',
      ].join('\n')
    );
    expect(offerStateText({ ...base, offersOn: false, sentReplies: 3 })).toBe(
      'The direct-booking benefit ({{B01}}) has not been shown yet in this conversation.'
    );
  });

  it('OFFER STATE 는 바뀌는 부분(가예약 뒤 · 언어 앞)에 들어간다', () => {
    const text = buildDynamicPrompt({ ...DYNAMIC, offerStateText: 'STATE' });
    expect(text.indexOf('# OFFER STATE\nSTATE')).toBeGreaterThan(text.indexOf('# BOOKING SO FAR'));
    expect(text.indexOf('# VISITOR LANGUAGE')).toBeGreaterThan(text.indexOf('# OFFER STATE'));
    expect(buildDynamicPrompt(DYNAMIC)).not.toContain('# OFFER STATE');
  });
});

describe('직원 의견 반영 (스펙 2026-12-18)', () => {
  const text = buildStaticPrompt(getKnowledge('en', MORNING));
  const rules = text.slice(0, text.indexOf('# CLINIC FACTS (Korean)'));

  it('답의 순서: 직접 답(질문마다 번호) → 금액 → 필요한 설명 → 맺음말은 따로', () => {
    expect(rules).toContain('# Reply structure');
    const at = (s: string) => rules.indexOf(s);
    expect(at('a. The direct answer')).toBeGreaterThan(at('# Reply structure'));
    expect(at('b. Prices')).toBeGreaterThan(at('a. The direct answer'));
    expect(at('c. An extra explanation only when')).toBeGreaterThan(at('b. Prices'));
    expect(rules).toContain('as its own numbered item ("1.", "2.", …) in the order asked');
    expect(rules).toContain('Never skip a question');
    expect(rules).toContain('Do not open with a general description of a treatment');
    expect(rules).toContain('"closing": string');
  });

  it('관련 프로모션은 프로그램이 붙인다 — AI는 손님이 물었거나 정가 줄이 없는 시술일 때만 프로모션 꼬리표를 쓴다', () => {
    expect(rules).toContain('the system adds the current promotion rows that include the treatments you priced');
    expect(rules).toContain('Never mention a promotion, discount or event that is not in PRICE ROWS');
    expect(rules).not.toContain('show it together with the regular row');
  });

  it('총액은 프로그램이 계산한다 — AI는 total_requested 만 세우고 "계산할 수 없다"고 말하지 않는다', () => {
    expect(rules).toContain('set total_requested=true');
    expect(rules).toContain('never say that we cannot calculate it');
    expect(rules).toContain('"total_requested": boolean');
  });

  it('직원 확인: 질문 하나에 항목 하나, 확정해 말하지 않을 것, 답할 시점을 약속하지 않는다', () => {
    expect(rules).toContain('"staff_checks_ko": string[]');
    expect(rules).toContain('one item per question');
    expect(rules).toContain('Do not merge different questions into one item');
    expect(rules).toContain('whether a particular doctor');
    expect(rules).toContain('Never say when our team will reply');
    expect(text).not.toContain('REPLY PROMISE');
    // 가격 줄이 없는 금액도 직원 확인 항목이다(예: 울쎄라 300샷 가격)
    expect(rules).toContain('any price that has no PRICE ROW');
  });

  it('연락처: 있으면 묻지 않고, 없으면 한 번만 부담 없이 — WeChat · LINE · WhatsApp · 이메일', () => {
    expect(rules).toContain('# Contact — see CONTACT STATE');
    expect(rules).toContain('WeChat ID, LINE ID, WhatsApp number or email');
    expect(rules).toContain('"contact_asked": boolean');
  });

  it('CONTACT STATE: 있는 연락처 · 아직 안 물음 · 이미 물음 · 병원 WeChat 을 열어 봄', () => {
    expect(contactStateText({ contact: { channel: 'wechat', handle: 'emma_0328' }, askedCount: 2, wechatOpened: true })).toBe(
      'On file: WeChat emma_0328. Do not ask for a contact.'
    );
    expect(contactStateText({ contact: null, askedCount: 0, wechatOpened: false })).toBe(
      'No contact on file. You have not asked for one yet in this conversation.'
    );
    expect(contactStateText({ contact: null, askedCount: 1, wechatOpened: false })).toBe(
      'No contact on file. You already asked for one in this conversation (1 time): do not ask again unless the visitor wants to book and a date and time are known.'
    );
    expect(contactStateText({ contact: null, askedCount: 0, wechatOpened: true })).toBe(
      'No contact on file. You have not asked for one yet in this conversation.\nThe visitor opened our WeChat QR code in the chat window: ask for their WeChat ID or the name shown on their WeChat profile so that our team can recognise their friend request.'
    );
  });

  it('PROMOTIONS ALREADY SHOWN: 오늘의 꼬리표와 이름 — 없으면 빈 글자', () => {
    const k = getKnowledge('en', MORNING);
    const shown = shownPromotionsText(k.rows, new Set(['promo.2026-10.16', 'promo.2026-10.20', 'promo.2099-01.01']));
    expect(shown).toBe(
      'Already shown in this conversation — do not show these again unless the visitor asks about them: {{M16}} [리프팅] 울쎄라피 프라임 200샷 + 써마지 FLX 600샷 + LDM관리; {{M20}} [리프팅] 써마지 FLX 600샷 + 온다리프팅 30kJ + LDM관리'
    );
    expect(shownPromotionsText(k.rows, new Set())).toBe('');
    expect(shownPromotionsText(k.rows, new Set(['thermage.name.shot600']))).toBe('');
  });
});

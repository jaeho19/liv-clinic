import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOCALES, type Locale } from '@/i18n/routing';
import { _resetBusinessHoursForTesting } from '@/lib/chat/businessHours';
import { isPlainFact } from '@/lib/llms/full';
import { treatmentLabel, type LlmsMessages } from '@/lib/llms/summary';
import { TREATMENT_PAGES } from '@/lib/treatmentPages';
import { answerMessage, type AgentAnswer } from '../answers';
import { matchTreatments, readRequest } from '../intent';
import { TREATMENT_SUMMARIES } from '../treatmentSummaries';

const ask = (text: string, data?: Record<string, unknown>, now?: Date): AgentAnswer => answerMessage(readRequest([text], data ? [data] : []), now);
const skillsOf = (answer: AgentAnswer) => answer.data.answers.map((a) => a.skill);

/** 에이전트 답변에서 막는 말 — 효과 보장, 부작용 없음, 최고, 할인 유인 */
const FORBIDDEN =
  /보장|부작용(?:이|은)?\s*(?:없|전혀)|최고|최상|유일|완벽|영구|즉각|획기|혁신|탁월|할인|이벤트|프리미엄|드립니다\. |되찾|완성합니다|guarantee|no side effects?|\bbest\b|perfect|permanent|instant|immediate (?:lift|effect|result)|premium|discount|promotion|long-lasting/i;

describe('질문 분류', () => {
  it.each<[string, string[]]>([
    ['병원이 어디에 있고 토요일 진료시간은 몇 시까지예요?', ['clinic-info']],
    ['주차할 수 있나요?', ['clinic-info']],
    ['Where is the clinic and what are the opening hours?', ['clinic-info']],
    ['Do you have an English-speaking interpreter?', ['clinic-info']],
    ['울쎄라 시술 시간과 회복 기간 알려줘', ['treatment-info']],
    ['How long does Thermage take?', ['treatment-info']],
    ['ウルセラについて教えてください', ['treatment-info']],
    ['보톡스 얼마예요?', ['treatment-info']],
    ['상담 예약하고 싶어요', ['consultation-request']],
    ['I would like to book a consultation', ['consultation-request']],
    ['울쎄라 상담 예약하고 싶어요', ['treatment-info', 'consultation-request']],
    ['안녕하세요', []],
    // 「주의사항」 속의 「의사」, 「한 주차」 속의 「주차」에 속지 않는다
    ['울쎄라 시술 시간과 주의사항 알려줘', ['treatment-info']],
    ['두 주차 뒤에 실밥을 푸나요', []],
    ['지하철로 어떻게 가나요', ['clinic-info']],
    ['공휴일에도 하나요', ['clinic-info']],
    ['내일 진료하나요?', ['clinic-info']],
    ['Где вы находитесь?', ['clinic-info']],
    ['请问你们在哪里', ['clinic-info']],
    // 증상을 말하면 시술을 골라 주지 않고 목록과 상담 안내로 답한다
    ['턱선이 처졌는데 뭐가 좋아요', ['treatment-info']],
    ['여드름 흉터', ['treatment-info']],
    ['쌍꺼풀 수술 하나요', ['treatment-info']],
    ['할인 이벤트 있어요?', ['treatment-info']],
    ['예약을 취소하고 싶어요', ['consultation-request']],
    ['문의는 어떻게 해요', ['consultation-request']],
  ])('%s', (text, skills) => {
    expect(skillsOf(ask(text))).toEqual(skills);
  });

  it('연락처가 들어오면 상담 신청 안내로 답해, 접수된 것으로 오해하지 않게 한다', () => {
    expect(skillsOf(ask('김리브 010-1234-5678'))).toContain('consultation-request');
    expect(skillsOf(ask('contact me at someone@example.com'))).toContain('consultation-request');
    // 날짜는 전화번호가 아니다
    expect(skillsOf(ask('2027-01-15 14:00'))).toEqual([]);
  });

  it('구조화된 입력(skill · treatment · language)이 있으면 그대로 따른다', () => {
    const answer = ask('', { skill: 'treatment-info', treatment: 'hair-removal', language: 'ja' });
    expect(answer.data).toMatchObject({ language: 'en', pageLanguage: 'ja' });
    expect(answer.data.answers[0]).toMatchObject({ skill: 'treatment-info', treatments: [{ id: 'hair-removal', url: 'https://liv-clinic.net/ja/laser/hair-removal' }] });
  });

  it('모르는 값과 틀린 형식은 무시한다', () => {
    const answer = ask('주차 되나요?', { skill: 'delete-all', treatment: 42, language: 'xx' });
    expect(skillsOf(answer)).toEqual(['clinic-info']);
    expect(answer.data.language).toBe('ko');
  });

  it('11개 언어의 시술 이름을 모두 알아보고 다른 시술과 헷갈리지 않는다', () => {
    const wrong: string[] = [];
    for (const locale of LOCALES) {
      const messages = JSON.parse(fs.readFileSync(`src/messages/${locale}.json`, 'utf8')) as LlmsMessages;
      for (const page of TREATMENT_PAGES) {
        // 이름 뒤 괄호의 영어 표기를 뺀 현지 이름만으로 본다
        const local = treatmentLabel(page, locale as Locale, messages).replace(/ \([^()]*\)$/, '');
        const found = matchTreatments(local).map((p) => p.id);
        if (found.join() !== page.id) wrong.push(`${locale} ${local} → ${found.join() || '없음'}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('「온다」가 동사로 쓰인 말은 시술로 보지 않는다', () => {
    expect(matchTreatments('친구가 한국에 온다')).toEqual([]);
    expect(matchTreatments('온다 리프팅은 어떤 시술인가요').map((p) => p.id)).toEqual(['onda']);
    expect(matchTreatments('What is ONDA?').map((p) => p.id)).toEqual(['onda']);
  });

  it('길고 이상한 글도 빨리 처리한다', () => {
    const started = Date.now();
    ask('0'.repeat(200_000));
    ask('a@'.repeat(100_000));
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe('clinic-info', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    _resetBusinessHoursForTesting();
  });

  it('위치, 진료시간, 주차, 언어를 한국어와 영어로 안내한다', () => {
    const ko = ask('병원 위치와 주차 알려주세요');
    for (const part of ['신사역 4번 출구', '10:00~19:00', '10:00~16:00', '일요일과 공휴일', '주차', '일본어', '02-797-2773', '/ko/about/location']) expect(ko.text).toContain(part);
    const en = ask('Where are you located?');
    for (const part of ['Sinsa Station', '10:00–19:00', 'Closed on Sundays', 'parking', 'Japanese', '+82-2-797-2773', '/en/about/location']) expect(en.text).toContain(part);
    expect(en.text).not.toMatch(/[가-힣]/);
  });

  it('등록된 휴진일이 7일 안에 있으면 함께 알린다', () => {
    vi.stubEnv('CHAT_CLOSED_DATES', '2026-12-25,2027-01-01,2027-03-01');
    _resetBusinessHoursForTesting();
    const answer = ask('진료시간 알려줘', undefined, new Date('2026-12-25T03:00:00Z'));
    expect(answer.data.answers[0]).toMatchObject({ upcomingClosures: ['2026-12-25', '2027-01-01'] });
    expect(answer.text).toContain('2027-01-01');
    expect(answer.text).not.toContain('2027-03-01');
  });
});

describe('treatment-info', () => {
  const all = TREATMENT_PAGES.flatMap((page) =>
    (['ko', 'en'] as const).map((language) => [`${page.id} ${language}`, ask('', { skill: 'treatment-info', treatment: page.id, language }), page, language] as const),
  );

  it.each(all)('%s: 설명, 상세 페이지, 전문의 상담 안내가 있고 광고 표현과 금액이 없다', (_name, answer, page, language) => {
    expect(answer.text).toContain(TREATMENT_SUMMARIES[page.id][language]);
    expect(answer.text).toContain(`https://liv-clinic.net/${language}/${page.category}/${page.id}`);
    expect(answer.text).toMatch(language === 'ko' ? /전문의 상담이 필요/ : /consultation with the plastic surgeon is required/);
    expect(answer.text).toMatch(language === 'ko' ? /부작용은 사람마다 다/ : /side effects differ from person to person/);
    expect(answer.text).not.toMatch(FORBIDDEN);
    expect(answer.text).not.toMatch(/\d[\d,]*\s*(?:만\s?)?원|KRW|₩|%/);
    if (language === 'en') expect(answer.text).not.toMatch(/[가-힣]/);
    for (const line of answer.text.split('\n')) expect(isPlainFact(line), line).toBe(true);
  });

  it('주의사항을 빠뜨리지 않는다', () => {
    expect(ask('필러 주의사항').text).toContain('혈관 폐색');
    expect(ask('filler cautions').text).toContain('Vascular occlusion');
    // 압토스는 영어 번역이 없어 같은 내용인 실리프팅의 번역을 쓴다
    expect(ask('APTOS cautions').text).toContain('Infection or thread exposure');
    // 홈페이지에 주의사항이 없는 시술은 빈 칸으로 두지 않고 상담에서 확인하게 한다
    expect(ask('힐로웨이브 부작용').text).toContain('주의사항: 상담에서 확인해 주세요');
  });

  it('여러 시술을 물으면 모두 답한다', () => {
    const [first] = ask('울쎄라와 써마지 차이가 뭐예요?').data.answers;
    expect(first).toMatchObject({ treatments: [{ id: 'ulthera' }, { id: 'thermage' }] });
  });

  it.each(['기미가 심한데 어떤 시술을 받아야 하나요?', '약 처방해 주세요', '제 피부 상태를 진단해 주세요'])('진단과 처방은 하지 않는다: %s', (text) => {
    const answer = ask(text);
    expect(answer.data.answers[0]).toMatchObject({ skill: 'treatment-info', treatments: [] });
    expect(answer.text).toContain('진단이나 처방이 아닙니다');
    expect(answer.text).toContain('전문의 상담이 필요');
    // 시술을 골라 주지 않고 목록만 보여 준다
    for (const page of TREATMENT_PAGES) expect(answer.text).toContain(`/ko/${page.category}/${page.id}`);
  });

  it('가격은 말하지 않고 가격 안내 페이지로 보낸다', () => {
    const answer = ask('울쎄라 100샷 얼마예요?');
    expect(answer.text).toContain('https://liv-clinic.net/ko/pricing');
    expect(answer.text).not.toMatch(/\d[\d,]*\s*(?:만\s?)?원/);
  });
});

describe('consultation-request', () => {
  it('접수하지 않는다고 밝히고, 시술이 골라진 상담 페이지로 보낸다', () => {
    const answer = ask('울쎄라 상담 예약해 주세요. 010-1234-5678 이고 1월 15일이 좋아요');
    expect(answer.data.answers.at(-1)).toMatchObject({
      skill: 'consultation-request',
      submitted: false,
      url: 'https://liv-clinic.net/ko/contact?treatment=ulthera',
    });
    expect(answer.text).toContain('접수되지 않았습니다');
    expect(answer.text).toContain('https://liv-clinic.net/ko/contact?treatment=ulthera');
    // 보낸 연락처를 되돌려 적지 않는다
    expect(JSON.stringify(answer)).not.toContain('1234');
  });

  it('예약을 확정하지 않는다고 밝히고 변경과 취소 방법을 알려 준다', () => {
    const answer = ask('진료 예약 확정해 주세요');
    expect(answer.text).toContain('예약을 확정하지 않습니다');
    expect(answer.text).toContain('방문 하루 전까지');
    expect(ask('confirm my appointment').text).toContain('does not submit requests or confirm appointments');
  });

  it('폼에 없는 시술과 시술을 여러 개 말한 경우에는 빈 상담 페이지로 보낸다', () => {
    const last = (text: string) => ask(text).data.answers.at(-1);
    expect(last('온다 리프팅 상담 예약')).toMatchObject({ url: 'https://liv-clinic.net/ko/contact' });
    expect(last('울쎄라랑 써마지 상담 예약')).toMatchObject({ url: 'https://liv-clinic.net/ko/contact' });
  });

  it('영어로도 접수되지 않았음을 밝힌다', () => {
    const answer = ask('Please book an appointment for me');
    expect(answer.text).toContain('Nothing has been submitted');
    expect(answer.text).toContain('https://liv-clinic.net/en/contact');
  });
});

describe('무엇을 묻는지 모를 때', () => {
  it('할 수 있는 일 세 가지와 상담 안내를 알려 준다', () => {
    const answer = ask('안녕하세요');
    expect(answer.text).toMatch(/병원 안내[\s\S]*시술 안내[\s\S]*상담 신청/);
    expect(answer.text).toContain('전문의 상담이 필요');
  });
  it.each<[string, string]>([
    ['Bonjour', 'en'], ['こんにちは', 'ja'], ['您好', 'zh'], ['請問營業時間', 'zh-TW'], ['สวัสดี', 'th'], ['Здравствуйте', 'ru'], ['Сайн байна уу, өнөөдөр', 'mn'], ['Xin chào, địa chỉ ở đâu', 'vi'], ['مرحبا', 'ar'],
  ])('%s → 페이지 링크는 %s', (text, pageLanguage) => {
    const answer = ask(text);
    expect(answer.data).toMatchObject({ language: 'en', pageLanguage });
    expect(answer.text).toContain(`https://liv-clinic.net/${pageLanguage}/contact`);
  });
});

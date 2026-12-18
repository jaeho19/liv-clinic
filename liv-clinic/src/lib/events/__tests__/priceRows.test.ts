import { describe, it, expect } from 'vitest';
import { BASE_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.base.generated';
import { EXTRA_PRICE_ROWS } from '@/lib/chat/ai/knowledge/priceRows.extra';
import {
  acceptTranslatedLabel,
  defaultBenefitStack,
  deriveIncludes,
  INCLUDE_OPTIONS,
  parseKoreanAmount,
  parsePriceLines,
  sanitizePriceRowInputs,
} from '../priceRows';

// 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 §5.3) — 붙여 넣은 줄을 이름과 금액으로 나눈다.

describe('parseKoreanAmount — 포스터에 적는 금액 꼴', () => {
  it('만 원 · 천 원 · 쉼표 · 숫자만', () => {
    expect(parseKoreanAmount('100만원')).toBe(1_000_000);
    expect(parseKoreanAmount('100 만원')).toBe(1_000_000);
    expect(parseKoreanAmount('19만 9천원')).toBe(199_000);
    expect(parseKoreanAmount('45만9천원')).toBe(459_000);
    expect(parseKoreanAmount('19만')).toBe(190_000);
    expect(parseKoreanAmount('1.5만원')).toBe(15_000);
    expect(parseKoreanAmount('459,000원')).toBe(459_000);
    expect(parseKoreanAmount('1,590,000')).toBe(1_590_000);
    expect(parseKoreanAmount('300000원')).toBe(300_000);
  });

  it('금액이 아니면 null — 샷 수 · 용량 · 횟수는 금액이 아니다', () => {
    for (const text of ['300샷', '2cc', '3회', '100kj', '10줄', '', '만원']) expect(parseKoreanAmount(text), text).toBeNull();
  });
});

describe('parsePriceLines — 한 줄에 구성 이름과 금액', () => {
  it('12월 포스터의 줄들', () => {
    const { rows, skipped } = parsePriceLines(
      [
        'LIV 한정특가 리프팅',
        '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj ............ 100만원',
        '울쎄라피 프라임 400샷 + 온다리프팅 80kj + LDM    200 만원',
        '리쥬란힐러 2cc + LDM 6분 + 수분팩 19만 9천원',
        '',
        '벨로테로 / 쥬비덤 / 레스틸렌 (1cc) 45만 9천원',
        'NAMICA 19 10줄 (기본실) 350 → 300만원',
      ].join('\n')
    );
    expect(rows).toEqual([
      { labelKo: '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj', amount: 1_000_000 },
      { labelKo: '울쎄라피 프라임 400샷 + 온다리프팅 80kj + LDM', amount: 2_000_000 },
      { labelKo: '리쥬란힐러 2cc + LDM 6분 + 수분팩', amount: 199_000 },
      { labelKo: '벨로테로 / 쥬비덤 / 레스틸렌 (1cc)', amount: 459_000 },
      { labelKo: 'NAMICA 19 10줄 (기본실)', amount: 3_000_000 },
    ]);
    expect(skipped).toEqual(['LIV 한정특가 리프팅']);
  });

  it('금액이 둘이면(1시린지 / 2시린지) 줄을 둘로 나누고 괄호의 말을 이름에 붙인다', () => {
    expect(parsePriceLines('힐로웨이브 2cc + LDM 6분 + 수분팩 40만원(1시린지) / 75만원(2시린지)').rows).toEqual([
      { labelKo: '힐로웨이브 2cc + LDM 6분 + 수분팩 (1시린지)', amount: 400_000 },
      { labelKo: '힐로웨이브 2cc + LDM 6분 + 수분팩 (2시린지)', amount: 750_000 },
    ]);
    expect(parsePriceLines('쥬베룩볼륨 1병 + LDM 6분 + LED 55만원 / 100만원 (2병)').rows).toEqual([
      { labelKo: '쥬베룩볼륨 1병 + LDM 6분 + LED', amount: 550_000 },
      { labelKo: '쥬베룩볼륨 1병 + LDM 6분 + LED (2병)', amount: 1_000_000 },
    ]);
  });

  it('빗금으로 나눈 조각마다 이름과 금액이 있으면 따로따로 — 겉의 괄호는 벗긴다', () => {
    expect(parsePriceLines('(리쥬란 2cc 추가 19만/ hb2cc 추가 25만/ 스킨보톡스 추가 10만)').rows).toEqual([
      { labelKo: '리쥬란 2cc 추가', amount: 190_000 },
      { labelKo: 'hb2cc 추가', amount: 250_000 },
      { labelKo: '스킨보톡스 추가', amount: 100_000 },
    ]);
    expect(parsePriceLines('(울쎄라 100샷 추가 35만원)').rows).toEqual([{ labelKo: '울쎄라 100샷 추가', amount: 350_000 }]);
  });

  it('금액을 읽지 못한 줄은 따로 돌려준다', () => {
    const { rows, skipped } = parsePriceLines('포텐자(모공) + 쥬베룩스킨5cc\n상담 후 결정\n주름보톡스 3부위 15만원');
    expect(rows).toEqual([{ labelKo: '주름보톡스 3부위', amount: 150_000 }]);
    expect(skipped).toEqual(['포텐자(모공) + 쥬베룩스킨5cc', '상담 후 결정']);
  });
});

describe('deriveIncludes — 함께 안내할 시술(주인공 시술의 기본 가격 줄)', () => {
  it('더하기로 이은 조각마다 본다. 덤(LDM · 진정팩)과 "or" 로 고르는 조각은 뺀다', () => {
    expect(deriveIncludes('(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj')).toEqual(['ulthera.name']);
    expect(deriveIncludes('울쎄라피 프라임 200샷 + 써마지flx 600샷 + LDM')).toEqual(['ulthera.name', 'thermage.name.shot']);
    expect(deriveIncludes('써마지flx 600샷 + 아이써마지 225샷 + 스킨보톡스 + LDM')).toEqual(['thermage.name.shot', 'thermage.name.eyeTip']);
    expect(deriveIncludes('(한정특가) 덴서티알파팁 600샷 + 스킨보톡스 or 물광주사')).toEqual(['density.alphaTip']);
    expect(deriveIncludes('포텐자(모공) + 쥬베룩스킨5cc or 나비존 스킨보톡스(독일산) + 크라이오 + 모델링')).toEqual(['pigmentation.potenza']);
    expect(deriveIncludes('포텐자(모공) + 쥬베룩스킨5cc + 프락셀 3회')).toEqual(['pigmentation.potenza', 'skinbooster.juvelook']);
    expect(deriveIncludes('리쥬란힐러 2cc + LDM 6분 + 수분팩')).toEqual(['skinbooster.rejuran.']);
    expect(deriveIncludes('리쥬란hb 2cc + LDM 6분 + 수분팩')).toEqual(['skinbooster.rejuranHbPlus']);
    expect(deriveIncludes('벨로테로 / 쥬비덤 / 레스틸렌 (1cc)')).toEqual(['guide.filler.imported']);
    expect(deriveIncludes('NAMICA 19 10줄 (기본실)')).toEqual(['thread.name.aptosNamica']);
    expect(deriveIncludes('LL25 2줄 (심부볼 전용 실)')).toEqual(['thread.name.aptosLight25']);
  });

  it('기본 가격 줄이 없는 시술 · "추가" 줄은 비워 둔다', () => {
    expect(deriveIncludes('(한정특가) 바디온다 100kj + 바디슬림주사')).toEqual([]);
    expect(deriveIncludes('스컬트라 1병 + LDM 6분 + LED')).toEqual([]);
    expect(deriveIncludes('주름보톡스 3부위')).toEqual([]);
    expect(deriveIncludes('울쎄라 100샷 추가')).toEqual([]);
  });

  it('고를 수 있는 시술(INCLUDE_OPTIONS)은 모두 실제 기본 가격 줄을 가리킨다', () => {
    const keys = [...BASE_PRICE_ROWS, ...EXTRA_PRICE_ROWS.filter((r) => r.group === 'base')].map((r) => r.key);
    for (const opt of INCLUDE_OPTIONS) expect(keys.some((k) => k.startsWith(opt.prefix)), opt.prefix).toBe(true);
    expect(new Set(INCLUDE_OPTIONS.map((o) => o.prefix)).size).toBe(INCLUDE_OPTIONS.length);
  });
});

describe('5% 겹침의 기본값 · 저장할 값 거르기', () => {
  it("이름에 '한정특가'가 있으면 직원 확인(ask), 아니면 적용(yes)", () => {
    expect(defaultBenefitStack('(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj')).toBe('ask');
    expect(defaultBenefitStack('한정 특가 덴서티')).toBe('ask');
    expect(defaultBenefitStack('주름보톡스 3부위')).toBe('yes');
  });

  it('sanitizePriceRowInputs: 꼴이 맞는 줄만, 순서를 매겨 돌려준다', () => {
    const { rows, errors } = sanitizePriceRowInputs([
      { labelKo: '  주름보톡스   3부위 ', amount: 150000, benefitStack: 'yes', includes: [], noteKo: ' 독일산 ' },
      { labelKo: '(한정특가) 울쎄라', amount: '1000000', unit: 'starting', benefitStack: 'ask', includes: ['ulthera.name', 'not a key!', 'ulthera.name'] },
      { labelKo: '', amount: 1000 },
      { labelKo: '금액 없음', amount: null },
      { labelKo: '이상한 겹침', amount: 5000, benefitStack: 'maybe' },
    ]);
    expect(rows).toEqual([
      { sortOrder: 1, labelKo: '주름보톡스 3부위', amount: 150000, unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: '독일산' },
      { sortOrder: 2, labelKo: '(한정특가) 울쎄라', amount: 1000000, unit: 'starting', benefitStack: 'ask', includes: ['ulthera.name'], noteKo: null },
      { sortOrder: 3, labelKo: '이상한 겹침', amount: 5000, unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: null },
    ]);
    expect(errors).toEqual(['3번째 줄: 이름이 비어 있습니다', '4번째 줄: 금액을 넣어 주세요']);
    expect(sanitizePriceRowInputs('nope')).toEqual({ rows: [], errors: ['가격 줄의 꼴이 올바르지 않습니다'] });
  });
});

describe('acceptTranslatedLabel — 번역한 이름을 받아도 되는가', () => {
  it('숫자가 원문과 같아야 한다 (샷 수 · 용량이 바뀌면 안 된다)', () => {
    expect(acceptTranslatedLabel('울쎄라피 프라임 300샷 + 온다리프팅 20kj', 'Ultherapy Prime 300 shots + ONDA Lifting 20kJ')).toBe(true);
    expect(acceptTranslatedLabel('울쎄라피 프라임 300샷 + 온다리프팅 20kj', 'Ultherapy Prime 200 shots + ONDA Lifting 20kJ')).toBe(false);
    expect(acceptTranslatedLabel('물광주사 2.5cc', 'Skin booster 2.5cc')).toBe(true);
    expect(acceptTranslatedLabel('주름보톡스 3부위', 'Wrinkle Botox three areas')).toBe(false);
  });

  it('이름에 숫자가 든 상표(리투오 = Re2O)는 숫자로 세지 않는다', () => {
    expect(acceptTranslatedLabel('리투오 1시린지 + LDM 6분 + LED', 'Re2O 1 syringe + LDM care 6 min + LED care')).toBe(true);
    expect(acceptTranslatedLabel('리투오 1시린지', 'Re2O 2 syringes')).toBe(false);
  });

  it('비었거나 너무 길거나, 금액 · 퍼센트 · 금지 표현이 들어 있으면 받지 않는다', () => {
    expect(acceptTranslatedLabel('주름보톡스 3부위', '')).toBe(false);
    expect(acceptTranslatedLabel('주름보톡스 3부위', `Botox 3 ${'x'.repeat(300)}`)).toBe(false);
    expect(acceptTranslatedLabel('주름보톡스 3부위', 'Botox 3 areas, the best price')).toBe(false);
    expect(acceptTranslatedLabel('주름보톡스 3부위', 'Botox 3 areas (KRW 150,000)')).toBe(false);
    expect(acceptTranslatedLabel('주름보톡스 3부위', 'Botox 3 areas 50% off')).toBe(false);
  });
});

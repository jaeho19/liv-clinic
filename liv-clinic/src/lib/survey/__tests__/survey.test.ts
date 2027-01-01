import { describe, expect, it } from 'vitest';
import {
  RATING_QUESTION_IDS,
  SURVEY_LOCALES,
  SURVEY_PARTS,
  TREATMENT_IDS,
  GIFT_CODE_VALID_DAYS,
  PRAISE_STAFF_MAX,
  RESUBMIT_AFTER_DAYS,
  REVERSED_SCALE_VERSION,
  SAME_SCALE_OLD_VERSION,
  SURVEY_PUBLIC_PATH,
  SURVEY_SHARE_PATH,
  SURVEY_VERSION,
  isNegativeScore,
  isPositiveScore,
  reverseScore,
  scaleChoices,
} from '../questions';
import { SURVEY_COPY, fillCopy } from '../copy';
import { surveySubmissionSchema, toSurveyResponseInsert, visibleParts } from '../schema';
import {
  formatGiftCode,
  generateGiftCode,
  giftCodeLastDay,
  giftCodeStatus,
  normalizeGiftCode,
  seoulDate,
} from '../giftCode';
import { positiveShareOf, readRatings, seoulMonth, summarizeSurvey, type SurveyResponseLike } from '../summary';
import { buildSurveyCsv } from '../csv';
import { periodRange } from '../periods';

describe('관리자 기간', () => {
  it('이번 달·지난달·최근 3개월·올해 (연말·연초 넘김 포함)', () => {
    expect(periodRange('this_month', '2026-11-18')).toEqual({ from: '2026-11-01', to: '2026-11-18' });
    expect(periodRange('last_month', '2026-11-18')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(periodRange('last_month', '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(periodRange('last_month', '2026-03-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('last_3_months', '2027-01-05')).toEqual({ from: '2026-11-01', to: '2027-01-05' });
    expect(periodRange('this_year', '2026-11-18')).toEqual({ from: '2026-01-01', to: '2026-11-18' });
  });
});

const base = {
  locale: 'ko',
  version: 4,
  first_visit: true,
  treatments: ['botox'],
  ratings: { desk_kind: 5, nurse_pain: 4 },
  skipped_parts: [],
  recommend: 5,
};

describe('문항 구조', () => {
  it('카톡으로 보내는 주소는 짧은 /survey(미들웨어가 /ko/survey 로 rewrite), 공개 주소와 다르다', () => {
    expect(SURVEY_SHARE_PATH).toBe('/survey');
    expect(SURVEY_PUBLIC_PATH).toBe('/ko/survey');
  });

  it('문항 버전 4(매우 그렇다 = 5점), 반대 방향은 버전 3, 같은 방향의 옛 버전은 2, 같은 휴대폰 재응답은 90일 뒤', () => {
    expect(SURVEY_VERSION).toBe(4);
    expect(REVERSED_SCALE_VERSION).toBe(3);
    expect(SAME_SCALE_OLD_VERSION).toBe(2);
    expect(RESUBMIT_AFTER_DAYS).toBe(90);
    for (const locale of SURVEY_LOCALES) {
      expect(SURVEY_COPY[locale].recommend.scale).toHaveLength(5);
      expect(SURVEY_COPY[locale].already.again).toContain('{days}');
    }
  });

  it('5단계는 5점 = 매우 그렇다 … 1점 = 전혀 아니다 — 화면은 5번부터 1번 순서로 놓고 단추 번호가 곧 저장 점수다', () => {
    expect(scaleChoices(SURVEY_COPY.ko.scale)).toEqual([
      { score: 5, label: '매우 그렇다' },
      { score: 4, label: '그렇다' },
      { score: 3, label: '보통이다' },
      { score: 2, label: '아니다' },
      { score: 1, label: '전혀 아니다' },
    ]);
    expect(scaleChoices(SURVEY_COPY.ko.recommend.scale).map((c) => `${c.score} ${c.label}`)).toEqual([
      '5 꼭 추천함',
      '4 추천함',
      '3 보통',
      '2 추천 안 함',
      '1 전혀 추천 안 함',
    ]);
    for (const locale of SURVEY_LOCALES) {
      // 언어가 달라도 첫 단추가 5점(가장 긍정), 마지막 단추가 1점이다
      expect(scaleChoices(SURVEY_COPY[locale].scale).map((c) => c.score)).toEqual([5, 4, 3, 2, 1]);
      expect(scaleChoices(SURVEY_COPY[locale].scale)[0].label).toBe(SURVEY_COPY[locale].scale[4]);
      expect(scaleChoices(SURVEY_COPY[locale].recommend.scale)[4].label).toBe(SURVEY_COPY[locale].recommend.scale[0]);
    }
    // 관리자 「응답 하나씩 보기」는 점수 - 1 번째 문구를 쓴다 — 문구 배열은 1점~5점 순서여야 한다
    expect(SURVEY_COPY.ko.scale).toEqual(['전혀 아니다', '아니다', '보통이다', '그렇다', '매우 그렇다']);
    expect(SURVEY_COPY.ko.recommend.scale).toEqual(['전혀 추천 안 함', '추천 안 함', '보통', '추천함', '꼭 추천함']);
    expect(SURVEY_COPY.en.scale[4]).toBe('Strongly agree');
    expect(SURVEY_COPY.en.scale[0]).toBe('Strongly disagree');
    expect(SURVEY_COPY.ja.scale[4]).toBe('とてもそう思う');
    expect(SURVEY_COPY.zh.scale[4]).toBe('非常同意');
    expect(SURVEY_COPY['zh-TW'].recommend.scale[4]).toBe('一定會');
    // 4~5점이 긍정, 1~2점이 부정 — 숫자가 클수록 좋다
    expect([1, 2, 3, 4, 5].map(isPositiveScore)).toEqual([false, false, false, true, true]);
    expect([1, 2, 3, 4, 5].map(isNegativeScore)).toEqual([true, true, false, false, false]);
    // 반대 방향(매우 그렇다 = 1점) ↔ 지금 방향
    expect([1, 2, 3, 4, 5].map(reverseScore)).toEqual([5, 4, 3, 2, 1]);
    expect(reverseScore(reverseScore(4))).toBe(4);
  });

  it('대표원장 확정안 15문항(평가 11 + 시작 2 + 추천 1 + 의견 1)에 칭찬하고 싶은 직원 1을 더해 16문항 — 안내 문구의 숫자와 같다', () => {
    expect(RATING_QUESTION_IDS).toHaveLength(11);
    const total = 2 + RATING_QUESTION_IDS.length + 1 + 1 + 1;
    expect(total).toBe(16);
    for (const locale of SURVEY_LOCALES) expect(SURVEY_COPY[locale].meta).toContain(String(total));
  });

  it('모든 평가 문항은 정확히 한 파트에 속하고, 파트마다 문항은 2개 이하', () => {
    const fromParts = SURVEY_PARTS.flatMap((p) => p.questions);
    expect([...fromParts].sort()).toEqual([...RATING_QUESTION_IDS].sort());
    for (const part of SURVEY_PARTS) expect(part.questions.length).toBeLessThanOrEqual(2);
  });

  it('직원 파트 이름은 원장님이 알려 준 호칭', () => {
    const labels = SURVEY_PARTS.map((p) => p.adminLabel);
    for (const title of ['상담실장', '데스크 코디네이터', '간호사', '피부관리사']) {
      expect(labels).toContain(title);
    }
  });
});

describe('문구 (5개 언어)', () => {
  it('언어마다 같은 키를 갖고 빈 문구가 없다', () => {
    const shape = (value: unknown): unknown =>
      value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, shape(v)]))
        : typeof value;
    const reference = shape(SURVEY_COPY.ko);
    for (const locale of SURVEY_LOCALES) {
      expect(shape(SURVEY_COPY[locale])).toEqual(reference);
    }
    const walk = (value: unknown, path: string): void => {
      if (typeof value === 'string') {
        // detail(괄호 설명이 없는 시술)·subtitle(시설 파트)은 비어 있어도 된다 — 대신 언어마다 같이 비어야 한다
        const optional = path.endsWith('.detail') || path.endsWith('.subtitle');
        if (!optional) expect(value.trim(), path).not.toBe('');
        return;
      }
      if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) walk(v, `${path}.${k}`);
      }
    };
    for (const locale of SURVEY_LOCALES) walk(SURVEY_COPY[locale], locale);
    for (const locale of SURVEY_LOCALES) {
      for (const id of TREATMENT_IDS) {
        expect(SURVEY_COPY[locale].treatments.items[id].detail === '', `${locale}.${id}.detail`).toBe(
          SURVEY_COPY.ko.treatments.items[id].detail === '',
        );
      }
      for (const part of SURVEY_PARTS) {
        expect(SURVEY_COPY[locale].parts[part.id].subtitle === '').toBe(SURVEY_COPY.ko.parts[part.id].subtitle === '');
      }
    }
  });

  it('모든 문항·시술·파트의 문구가 있다', () => {
    for (const locale of SURVEY_LOCALES) {
      const copy = SURVEY_COPY[locale];
      for (const id of RATING_QUESTION_IDS) expect(copy.questions[id], `${locale}.${id}`).toBeTruthy();
      for (const id of TREATMENT_IDS) expect(copy.treatments.items[id].label).toBeTruthy();
      for (const part of SURVEY_PARTS) expect(copy.parts[part.id].title).toBeTruthy();
      expect(copy.scale).toHaveLength(5);
    }
  });

  it('외국어 문구에 한글이 섞이지 않는다', () => {
    for (const locale of SURVEY_LOCALES.filter((l) => l !== 'ko')) {
      expect(JSON.stringify(SURVEY_COPY[locale]), locale).not.toMatch(/[가-힣]/);
    }
  });

  it('fillCopy 가 자리표시를 바꾼다', () => {
    expect(fillCopy('{answered}/{total} 답함', { answered: 3, total: 14 })).toBe('3/14 답함');
    expect(fillCopy('{days}일', { days: GIFT_CODE_VALID_DAYS })).toBe('90일');
    expect(fillCopy('{x} 그대로', {})).toBe('{x} 그대로');
  });
});

describe('제출 검증', () => {
  it('기본 응답을 받는다', () => {
    expect(surveySubmissionSchema.safeParse(base).success).toBe(true);
  });

  it('설문 화면이 실제로 보내는 모양(빈 기타 칸·허니팟 포함)을 받는다 — 버전 4는 보낸 점수 그대로 저장', () => {
    // 첫 단추(5 매우 그렇다)부터 마지막 단추(1 전혀 아니다)까지 차례로 누른 요청
    const sent = {
      locale: 'ko', version: 4, first_visit: true, treatments: ['botox'], treatment_other: '',
      ratings: { desk_kind: 5, desk_flow: 4, counsel_fit: 3, counsel_cost: 2, doctor_explain: 1 },
      skipped_parts: [], recommend: 5, comment: '', website: '',
    };
    const row = toSurveyResponseInsert(surveySubmissionSchema.parse(sent));
    expect(row).toMatchObject({ survey_version: 4, treatment_other: null, skipped_parts: [], recommend: 5, first_visit: true, comment: null });
    expect(row.ratings).toEqual({ desk_kind: 5, desk_flow: 4, counsel_fit: 3, counsel_cost: 2, doctor_explain: 1 });
    expect('website' in row).toBe(false);
  });

  it('배포 전에 열어 둔 버전 3 화면(매우 그렇다 = 1점)이 낸 응답은 뒤집어 버전 4로 저장 — 2026-12-30 로컬 화면에서 잡은 요청', () => {
    const sent = {
      locale: 'ko', version: 3, first_visit: true, treatments: ['botox'], treatment_other: '',
      ratings: { desk_kind: 1, desk_flow: 2, counsel_fit: 3, counsel_cost: 4, doctor_explain: 5 },
      skipped_parts: [], recommend: 1, comment: '', website: '',
    };
    const row = toSurveyResponseInsert(surveySubmissionSchema.parse(sent));
    expect(row).toMatchObject({ survey_version: 4, treatment_other: null, skipped_parts: [], recommend: 5, first_visit: true, comment: null });
    expect(row.ratings).toEqual({ desk_kind: 5, desk_flow: 4, counsel_fit: 3, counsel_cost: 2, doctor_explain: 1 });
    expect('website' in row).toBe(false);
  });

  it('오래 열어 둔 버전 2 화면(매우 그렇다 = 5점, 지금과 같은 방향)이 낸 응답은 점수 그대로 버전 4로 저장 — 2026-11-18 로컬 미리보기에서 잡은 요청', () => {
    const sent = {
      locale: 'ko', version: 2, first_visit: false, treatments: ['lifting_device', 'skincare'], treatment_other: '',
      ratings: { desk_kind: 5, desk_flow: 4, doctor_explain: 5, doctor_risk: 3, nurse_kind: 5, nurse_pain: 4, skin_kind: 5, skin_care: 5, facility_clean: 4 },
      skipped_parts: ['counselor'], recommend: 4, comment: '원장님 설명이 자세해서 좋았어요.', website: '',
    };
    const row = toSurveyResponseInsert(surveySubmissionSchema.parse(sent));
    expect(row).toMatchObject({ survey_version: 4, treatment_other: null, skipped_parts: ['counselor'], recommend: 4, first_visit: false });
    expect(row.ratings).toEqual({
      desk_kind: 5, desk_flow: 4, doctor_explain: 5, doctor_risk: 3, nurse_kind: 5, nurse_pain: 4, skin_kind: 5, skin_care: 5, facility_clean: 4,
    });
    expect('website' in row).toBe(false);
  });

  it('필수 문항(첫 방문·시술·추천)이 빠지면 거절', () => {
    for (const key of ['first_visit', 'treatments', 'recommend'] as const) {
      const rest: Record<string, unknown> = { ...base };
      delete rest[key];
      expect(surveySubmissionSchema.safeParse(rest).success, key).toBe(false);
    }
    expect(surveySubmissionSchema.safeParse({ ...base, treatments: [] }).success).toBe(false);
  });

  it('점수 범위·모르는 문항·모르는 언어를 거절', () => {
    expect(surveySubmissionSchema.safeParse({ ...base, recommend: 6 }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, recommend: 0 }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, recommend: 4.5 }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, ratings: { desk_kind: 0 } }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, ratings: { desk_kind: 6 } }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, ratings: { lang: 3 } }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, locale: 'vi' }).success).toBe(false);
    // 버전 1(종합 0~10점) 화면이 열린 채 남아 있다가 내도 받지 않는다 — 척도가 다르다
    expect(surveySubmissionSchema.safeParse({ ...base, version: 1, recommend: 9 }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, version: 5 }).success).toBe(false);
  });

  it('「상담만 받음」은 다른 시술과 같이 고를 수 없고, 같은 시술 두 번도 거절', () => {
    expect(surveySubmissionSchema.safeParse({ ...base, treatments: ['consult_only', 'botox'] }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...base, treatments: ['botox', 'botox'] }).success).toBe(false);
  });

  it('칭찬하고 싶은 직원은 선택, 200자까지 — 이 칸이 없는 옛 화면의 응답도 받는다', () => {
    expect('praise_staff' in base).toBe(false);
    expect(toSurveyResponseInsert(surveySubmissionSchema.parse(base)).praise_staff).toBeNull();
    const row = (praise_staff: string) => toSurveyResponseInsert(surveySubmissionSchema.parse({ ...base, praise_staff }));
    expect(row('   ').praise_staff).toBeNull();
    expect(row(' 상담실장님, 설명이 친절했어요 ').praise_staff).toBe('상담실장님, 설명이 친절했어요');
    expect(surveySubmissionSchema.safeParse({ ...base, praise_staff: '가'.repeat(PRAISE_STAFF_MAX) }).success).toBe(true);
    expect(surveySubmissionSchema.safeParse({ ...base, praise_staff: '가'.repeat(PRAISE_STAFF_MAX + 1) }).success).toBe(false);
  });

  it('자유 의견은 1000자까지', () => {
    expect(surveySubmissionSchema.safeParse({ ...base, comment: 'a'.repeat(1000) }).success).toBe(true);
    expect(surveySubmissionSchema.safeParse({ ...base, comment: 'a'.repeat(1001) }).success).toBe(false);
  });
});

describe('저장 형태로 바꾸기', () => {
  const parse = (value: unknown) => toSurveyResponseInsert(surveySubmissionSchema.parse(value));

  it('넘긴 파트의 점수는 버리고, 시술은 목록 순서로', () => {
    const row = parse({
      ...base,
      treatments: ['laser', 'botox'],
      ratings: { desk_kind: 4, nurse_kind: 2, nurse_pain: 3, skin_care: 5 },
      skipped_parts: ['skincare'],
    });
    expect(row.treatments).toEqual(['botox', 'laser']);
    expect(row.ratings).toEqual({ desk_kind: 4, nurse_kind: 2, nurse_pain: 3 });
    expect(row.skipped_parts).toEqual(['skincare']);
  });

  it('「상담만 받음」이면 간호사·피부관리사 파트는 넘긴 것으로 저장', () => {
    const row = parse({ ...base, treatments: ['consult_only'], ratings: { nurse_kind: 5, counsel_fit: 4 } });
    expect(row.skipped_parts).toEqual(['nurse', 'skincare']);
    expect(row.ratings).toEqual({ counsel_fit: 4 });
  });

  it('빈 의견·기타 시술 없이 적은 기타 이름은 null', () => {
    const row = parse({ ...base, comment: '   ', treatment_other: '리쥬란' });
    expect(row.comment).toBeNull();
    expect(row.treatment_other).toBeNull();
    const withOther = parse({ ...base, treatments: ['other'], treatment_other: ' 리쥬란 ' });
    expect(withOther.treatment_other).toBe('리쥬란');
  });

  it('visibleParts: 상담만 받으면 시술 파트가 빠지고, 넘긴 파트도 빠진다', () => {
    expect(visibleParts(['consult_only'], []).map((p) => p.id)).toEqual(['desk', 'counselor', 'doctor', 'facility']);
    expect(visibleParts(['botox'], ['doctor']).map((p) => p.id)).toEqual([
      'desk', 'counselor', 'nurse', 'skincare', 'facility',
    ]);
  });
});

describe('답례품 번호', () => {
  it('6자리, 헷갈리는 글자 없음, DB 정규식과 같다', () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateGiftCode();
      expect(code).toMatch(/^[2-9A-HJ-NP-Z]{6}$/);
    }
    // 하위 5비트: 0→2, 31→Z, 32→2, 255→Z, 8→A, 9→B
    expect(generateGiftCode(() => new Uint8Array([0, 31, 32, 255, 8, 9]))).toBe('2Z2ZAB');
  });

  it('직원 입력을 정리한다', () => {
    expect(normalizeGiftCode(' k7p-3qd ')).toBe('K7P3QD');
    expect(normalizeGiftCode('K7P3Q')).toBeNull();
    expect(normalizeGiftCode('O7P3QD')).toBeNull(); // O 는 쓰지 않는 글자
    expect(formatGiftCode('K7P3QD')).toBe('K7P-3QD');
  });

  it('유효 기간: 발급일 포함 90일, 쓴 번호는 used', () => {
    expect(giftCodeLastDay('2026-11-18')).toBe('2027-02-15');
    expect(giftCodeStatus({ issued_on: '2026-11-18', redeemed_at: null }, '2027-02-15')).toBe('unused');
    expect(giftCodeStatus({ issued_on: '2026-11-18', redeemed_at: null }, '2027-02-16')).toBe('expired');
    expect(giftCodeStatus({ issued_on: '2026-11-18', redeemed_at: '2026-11-19T01:00:00Z' }, '2026-11-20')).toBe('used');
  });

  it('서울 날짜: UTC 15시 = 서울 다음 날 0시', () => {
    expect(seoulDate(new Date('2026-11-18T14:59:00Z'))).toBe('2026-11-18');
    expect(seoulDate(new Date('2026-11-18T15:00:00Z'))).toBe('2026-11-19');
  });
});

function response(over: Partial<SurveyResponseLike>): SurveyResponseLike {
  return {
    created_at: '2026-11-18T03:00:00Z',
    locale: 'ko',
    first_visit: true,
    treatments: ['botox'],
    treatment_other: null,
    ratings: {},
    skipped_parts: [],
    recommend: 5,
    comment: null,
    ...over,
  };
}

describe('결과 계산', () => {
  it('추천하는 분 = 종합 평가 4~5점 비율, 평균과 4~5점, 3점, 1~2점 수', () => {
    expect(positiveShareOf([])).toBeNull();
    expect(positiveShareOf([5, 4, 3, 2, 1])).toBe(0.4);
    expect(positiveShareOf([5, 5, 4, 1])).toBe(0.75);
    // 꼭 추천함 1명, 추천함 1명, 보통 1명, 전혀 추천 안 함 1명
    const s = summarizeSurvey([response({ recommend: 5 }), response({ recommend: 4 }), response({ recommend: 3 }), response({ recommend: 1 })]);
    expect(s).toMatchObject({ recommendAvg: 3.3, recommendPositive: 0.5, positive: 2, neutral: 1, negative: 1 });
  });

  it('점수 방향을 뒤집어도 뜻이 같다 — 반대 방향(매우 그렇다 = 1점) 응답을 뒤집으면 추천 수와 아쉽게 답한 비율이 그대로다', () => {
    // 2026-12-30 방향으로 받은 응답: 종합 1, 1, 2, 4점, 간호사 친절 1, 2, 5점
    const old = [
      { recommend: 1, ratings: { nurse_kind: 1 } },
      { recommend: 1, ratings: { nurse_kind: 2 } },
      { recommend: 2, ratings: { nurse_kind: 5 } },
      { recommend: 4, ratings: {} },
    ];
    const flipped = old.map((r) =>
      response({
        recommend: reverseScore(r.recommend),
        ratings: Object.fromEntries(Object.entries(r.ratings).map(([k, v]) => [k, reverseScore(v)])),
      }),
    );
    const s = summarizeSurvey(flipped);
    // 12/30 계산: 1~2점 3명, 4점 1명, 평균 2.0 → 지금 계산: 4~5점 3명, 2점 1명, 평균 6 - 2.0 = 4.0
    expect(s).toMatchObject({ recommendAvg: 4, recommendPositive: 0.75, positive: 3, neutral: 0, negative: 1 });
    const nurseKind = s.questions.find((q) => q.id === 'nurse_kind')!;
    // 12/30 계산: 평균 2.7, 4~5점(아니다 이하) 1/3 → 지금 계산: 평균 3.3, 1~2점 1/3
    expect(nurseKind.avg).toBe(3.3);
    expect(nurseKind.negativeShare).toBeCloseTo(1 / 3);
  });

  it('파트 점수는 넘긴 응답을 빼고 평균, 넘긴 수는 따로 센다', () => {
    const summary = summarizeSurvey([
      response({ ratings: { nurse_kind: 5, nurse_pain: 3, desk_kind: 4 } }),
      response({ ratings: { nurse_kind: 1 }, skipped_parts: [] }),
      response({ ratings: { desk_kind: 2 }, skipped_parts: ['nurse'] }),
      response({ treatments: ['consult_only'], ratings: { desk_kind: 5 } }),
    ]);
    const nurse = summary.parts.find((p) => p.id === 'nurse')!;
    expect(nurse.avg).toBe(3); // (5+3+1)/3
    expect(nurse.n).toBe(2);
    expect(nurse.skipped).toBe(2); // 직접 넘김 1 + 상담만 1
    const desk = summary.parts.find((p) => p.id === 'desk')!;
    expect(desk.avg).toBe(3.7); // (4+2+5)/3
    const nursePain = summary.questions.find((q) => q.id === 'nurse_pain')!;
    expect(nursePain).toMatchObject({ avg: 3, n: 1, negativeShare: 0 });
    // 간호사 친절: 5점(매우 그렇다) 1명, 1점(전혀 아니다) 1명 → 아쉽게 답한 비율 절반
    const nurseKind = summary.questions.find((q) => q.id === 'nurse_kind')!;
    expect(nurseKind.negativeShare).toBe(0.5);
    // 데스크 친절: 4점, 2점, 5점 → 1~2점이 3명 중 1명
    const deskKind = summary.questions.find((q) => q.id === 'desk_kind')!;
    expect(deskKind.negativeShare).toBeCloseTo(1 / 3);
  });

  it('달은 서울 기준, 시술별 수와 의견(최신순)', () => {
    const summary = summarizeSurvey([
      response({ created_at: '2026-10-31T15:30:00Z', recommend: 2, comment: '대기가 길었어요' }), // 서울 11/1
      response({ created_at: '2026-10-31T14:30:00Z', treatments: ['laser', 'botox'], recommend: 4 }), // 서울 10/31
      response({ created_at: '2026-11-02T00:00:00Z', comment: '  친절했어요 ' }),
    ]);
    expect(summary.months.map((m) => [m.month, m.count])).toEqual([['2026-10', 1], ['2026-11', 2]]);
    expect(seoulMonth('2026-10-31T15:30:00Z')).toBe('2026-11');
    expect(summary.treatments[0]).toEqual({ id: 'botox', count: 3, recommendAvg: 3.7 }); // (2+4+5)/3
    // 11월: 종합 2점(추천 안 함)과 5점(꼭 추천함) → 평균 3.5, 추천하는 분 절반
    expect(summary.months.at(-1)).toMatchObject({ month: '2026-11', recommendAvg: 3.5, recommendPositive: 0.5 });
    expect(summary.comments.map((c) => c.comment)).toEqual(['친절했어요', '대기가 길었어요']);
    expect(summary.firstVisitShare).toBe(1);
  });

  it('칭찬하고 싶은 직원은 적은 글만 최신순으로 모은다(그 전 응답은 값이 없다)', () => {
    const summary = summarizeSurvey([
      response({ created_at: '2027-01-04T01:00:00Z', praise_staff: ' 상담실장님 ' }),
      response({ created_at: '2027-01-05T01:00:00Z', praise_staff: '간호사 선생님', treatments: ['laser'] }),
      response({ praise_staff: null }),
      response({}),
    ]);
    expect(summary.praises.map((p) => [p.praise, p.treatments])).toEqual([['간호사 선생님', ['laser']], ['상담실장님', ['botox']]]);
  });

  it('ratings 에 이상한 값이 있어도 무시한다', () => {
    expect(readRatings({ desk_kind: 3, desk_flow: '5', nurse_kind: 9, x: 1 })).toEqual({ desk_kind: 3 });
    expect(readRatings(null)).toEqual({});
    expect(summarizeSurvey([]).recommendAvg).toBeNull();
  });
});

describe('엑셀(CSV)', () => {
  it('BOM·서울 시각·문항 열·수식 방지', () => {
    const csv = buildSurveyCsv([
      response({
        created_at: '2026-11-18T15:05:00Z',
        treatments: ['botox', 'other'],
        treatment_other: '리쥬란',
        ratings: { desk_kind: 5 },
        skipped_parts: ['skincare'],
        comment: '=HYPERLINK("x")\n좋아요, 감사',
      }),
    ]);
    expect(csv.startsWith('﻿제출 시각,')).toBe(true);
    const [header, line] = csv.slice(1).split('\r\n');
    expect(header).toContain('데스크 코디네이터: 친절하게 맞아 줌 (5 매우 그렇다 ~ 1 전혀 아니다)');
    expect(header).toContain('"종합 평가(추천, 5 꼭 추천함 ~ 1 전혀 추천 안 함)"');
    expect(line.startsWith('2026-11-19 00:05,ko,처음,"보톡스, 기타",리쥬란,5,')).toBe(true);
    expect(line).toContain('피부관리사');
    expect(line).toContain(`"'=HYPERLINK(""x"")\n좋아요, 감사"`);
  });
});

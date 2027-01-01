import {
  RATING_QUESTION_IDS,
  SURVEY_PARTS,
  TREATMENT_IDS,
  isNegativeScore,
  isPartShown,
  isPositiveScore,
  type PartId,
  type RatingQuestionId,
  type TreatmentId,
} from './questions';

/**
 * 관리자 화면 「만족도 설문」의 숫자 계산 — 순수 함수(테스트: __tests__/survey.test.ts).
 *
 * 점수는 설문 화면의 단추 번호와 같다(문항 버전 4): 5점 = 매우 그렇다 … 1점 = 전혀 아니다.
 * 그래서 평균은 5점에 가까울수록 좋다.
 *
 * - 종합 평가 = 「가족이나 지인에게 추천하시겠습니까?」 1~5점(5점 꼭 추천함). 추천 비율 = 4~5점을 준 분의 비율.
 * - 파트 점수 = 그 파트 문항 점수(1~5)를 모두 모은 평균. 넘긴 파트·보이지 않은 파트는 빠진다.
 * - 달은 서울 시각 기준.
 */

export interface SurveyResponseLike {
  id?: string;
  created_at: string;
  survey_version?: number;
  locale: string;
  first_visit: boolean;
  treatments: string[];
  treatment_other: string | null;
  ratings: unknown;
  skipped_parts: string[];
  recommend: number;
  /** 「칭찬하고 싶은 직원」에 적은 글(2027-01-01 문항 추가 — 그 전 응답은 null) */
  praise_staff?: string | null;
  comment: string | null;
}

export interface ScoreStat {
  avg: number | null;
  /** 점수를 준 응답 수 */
  n: number;
}

export interface PartStat extends ScoreStat {
  id: PartId;
  /** 「오늘 만나지 않았어요」나 「상담만 받음」으로 이 파트를 넘긴 응답 수 */
  skipped: number;
}

export interface QuestionStat extends ScoreStat {
  id: RatingQuestionId;
  part: PartId;
  /** 1~2점(아니다 이하)을 준 비율 0~1 */
  negativeShare: number | null;
}

export interface MonthStat {
  month: string;
  count: number;
  recommendAvg: number | null;
  /** 4~5점(추천함 이상) 비율 0~1 */
  recommendPositive: number | null;
  parts: Record<PartId, number | null>;
}

export interface TreatmentStat {
  id: TreatmentId;
  count: number;
  recommendAvg: number | null;
}

export interface SurveyComment {
  created_at: string;
  comment: string;
  recommend: number;
  treatments: string[];
  treatment_other: string | null;
  first_visit: boolean;
}

/** 「칭찬하고 싶은 직원」에 적은 글 한 건 */
export interface SurveyPraise {
  created_at: string;
  praise: string;
  treatments: string[];
  treatment_other: string | null;
}

export interface SurveySummary {
  count: number;
  /** 종합 평가 평균(1~5, 5점에 가까울수록 좋다) */
  recommendAvg: number | null;
  /** 4~5점(추천함 이상) 비율 0~1 */
  recommendPositive: number | null;
  /** 종합 평가 응답 수: 4~5점(추천함 이상), 3점(보통), 1~2점(추천 안 함 이하) */
  positive: number;
  neutral: number;
  negative: number;
  firstVisitShare: number | null;
  parts: PartStat[];
  questions: QuestionStat[];
  months: MonthStat[];
  treatments: TreatmentStat[];
  praises: SurveyPraise[];
  comments: SurveyComment[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return round1(values.reduce((sum, v) => sum + v, 0) / values.length);
}

/** 응답의 ratings JSON 에서 문항 점수만 꺼낸다(모르는 키·이상한 값은 버림). */
export function readRatings(raw: unknown): Partial<Record<RatingQuestionId, number>> {
  const out: Partial<Record<RatingQuestionId, number>> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const record = raw as Record<string, unknown>;
  for (const id of RATING_QUESTION_IDS) {
    const value = record[id];
    if (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5) {
      out[id] = value;
    }
  }
  return out;
}

/** 4~5점(추천하겠다)을 준 비율 0~1. 응답이 없으면 null */
export function positiveShareOf(scores: number[]): number | null {
  if (scores.length === 0) return null;
  return scores.filter(isPositiveScore).length / scores.length;
}

/** created_at(UTC ISO) → 서울 기준 'YYYY-MM' */
export function seoulMonth(createdAt: string): string {
  return new Date(Date.parse(createdAt) + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

/** 「오늘 만나지 않았어요」나 「상담만 받음」으로 이 파트에 답하지 않은 응답인가 */
export function partSkipped(response: SurveyResponseLike, partId: PartId): boolean {
  const part = SURVEY_PARTS.find((p) => p.id === partId)!;
  if (!isPartShown(part, response.treatments as TreatmentId[])) return true;
  return response.skipped_parts.includes(partId);
}

function partScores(responses: SurveyResponseLike[], partId: PartId) {
  const part = SURVEY_PARTS.find((p) => p.id === partId)!;
  const values: number[] = [];
  let answered = 0;
  let skipped = 0;
  for (const response of responses) {
    if (partSkipped(response, partId)) {
      skipped += 1;
      continue;
    }
    const ratings = readRatings(response.ratings);
    const mine = part.questions
      .map((q) => ratings[q])
      .filter((v): v is number => typeof v === 'number');
    if (mine.length > 0) answered += 1;
    values.push(...mine);
  }
  return { avg: mean(values), n: answered, skipped };
}

export function summarizeSurvey(responses: SurveyResponseLike[]): SurveySummary {
  const count = responses.length;
  const scores = responses.map((r) => r.recommend);

  const parts: PartStat[] = SURVEY_PARTS.map((part) => ({ id: part.id, ...partScores(responses, part.id) }));

  const questions: QuestionStat[] = SURVEY_PARTS.flatMap((part) =>
    part.questions.map((questionId) => {
      const values = responses
        .filter((r) => !partSkipped(r, part.id))
        .map((r) => readRatings(r.ratings)[questionId])
        .filter((v): v is number => typeof v === 'number');
      return {
        id: questionId,
        part: part.id,
        avg: mean(values),
        n: values.length,
        negativeShare: values.length > 0 ? values.filter(isNegativeScore).length / values.length : null,
      };
    }),
  );

  const byMonth = new Map<string, SurveyResponseLike[]>();
  for (const response of responses) {
    const month = seoulMonth(response.created_at);
    byMonth.set(month, [...(byMonth.get(month) ?? []), response]);
  }
  const months: MonthStat[] = [...byMonth.keys()].sort().map((month) => {
    const rows = byMonth.get(month)!;
    const monthScores = rows.map((r) => r.recommend);
    const partAvgs = Object.fromEntries(
      SURVEY_PARTS.map((part) => [part.id, partScores(rows, part.id).avg]),
    ) as Record<PartId, number | null>;
    return {
      month,
      count: rows.length,
      recommendAvg: mean(monthScores),
      recommendPositive: positiveShareOf(monthScores),
      parts: partAvgs,
    };
  });

  const treatments: TreatmentStat[] = TREATMENT_IDS.map((id) => {
    const rows = responses.filter((r) => r.treatments.includes(id));
    return { id, count: rows.length, recommendAvg: mean(rows.map((r) => r.recommend)) };
  })
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);

  const praises: SurveyPraise[] = responses
    .filter((r) => typeof r.praise_staff === 'string' && r.praise_staff.trim().length > 0)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((r) => ({
      created_at: r.created_at,
      praise: r.praise_staff!.trim(),
      treatments: r.treatments,
      treatment_other: r.treatment_other,
    }));

  const comments: SurveyComment[] = responses
    .filter((r) => typeof r.comment === 'string' && r.comment.trim().length > 0)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((r) => ({
      created_at: r.created_at,
      comment: r.comment!.trim(),
      recommend: r.recommend,
      treatments: r.treatments,
      treatment_other: r.treatment_other,
      first_visit: r.first_visit,
    }));

  return {
    count,
    recommendAvg: mean(scores),
    recommendPositive: positiveShareOf(scores),
    positive: scores.filter(isPositiveScore).length,
    neutral: scores.filter((s) => !isPositiveScore(s) && !isNegativeScore(s)).length,
    negative: scores.filter(isNegativeScore).length,
    firstVisitShare: count > 0 ? responses.filter((r) => r.first_visit).length / count : null,
    parts,
    questions,
    months,
    treatments,
    praises,
    comments,
  };
}

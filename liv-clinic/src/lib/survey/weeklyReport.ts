import { addDays, seoulDate } from './giftCode';
import {
  QUESTION_ADMIN_LABELS,
  RATING_QUESTION_IDS,
  SURVEY_PARTS,
  TREATMENT_ADMIN_LABELS,
  type PartId,
  type TreatmentId,
} from './questions';
import { partSkipped, readRatings, type SurveyResponseLike } from './summary';

/**
 * 만족도 설문 주간 보고 메일 (사용자 요청 2027-01-01) — 계산과 글 만들기. 순수 함수만 둔다.
 *
 * - 월요일 오전 9시에 지난주 월~일요일 응답을 보낸다. 비교 기준은 그 앞 4주다.
 * - 점수가 대부분 4~5점에 몰려 평균만으로는 주마다 차이가 잘 안 보인다 → 낮은 점수 한 건과 손님이 쓴 글을 앞세운다.
 * - 숫자는 여기서 계산하고 AI(weeklyReportAi.ts)는 해석 문장과 「어느 의견을 보여 줄지」만 정한다.
 *   손님이 쓴 글은 언제나 저장된 원문을 그대로 싣는다(사용자 결정).
 * - 익명 설문이라 제출 시각은 싣지 않는다.
 */

/** 이 점수 이하가 하나라도 있으면 특이사항으로 싣는다 */
const LOW_SCORE = 3;
/** 파트 평균이 앞 4주보다 이만큼 낮으면 특이사항 */
const PART_DROP = 0.2;
/** 파트 비교는 답한 분이 이만큼은 될 때만 */
const PART_MIN_N = 5;
const BASE_WEEKS = 4;
/** 앞 4주의 주당 응답이 이보다 적으면 응답 수 감소를 따지지 않는다 */
const COUNT_MIN_WEEKLY = 4;

export interface ReportRange {
  /** 지난주 월요일 */
  from: string;
  /** 지난주 일요일 */
  to: string;
  /** 비교 기준 4주 */
  baseFrom: string;
  baseTo: string;
}

/** 지금(서울)보다 앞서 끝난 가장 최근의 월~일요일과 그 앞 4주 */
export function reportRange(now: Date): ReportRange {
  const today = seoulDate(now);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const thisMonday = addDays(today, -((weekday + 6) % 7));
  const from = addDays(thisMonday, -7);
  return { from, to: addDays(from, 6), baseFrom: addDays(from, -7 * BASE_WEEKS), baseTo: addDays(from, -1) };
}

function mean2(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100) / 100;
}

interface PartScore {
  avg: number | null;
  n: number;
}

function partScore(responses: SurveyResponseLike[], partId: PartId): PartScore {
  const part = SURVEY_PARTS.find((p) => p.id === partId)!;
  const values: number[] = [];
  let n = 0;
  for (const response of responses) {
    if (partSkipped(response, partId)) continue;
    const ratings = readRatings(response.ratings);
    const mine = part.questions.map((q) => ratings[q]).filter((v): v is number => typeof v === 'number');
    if (mine.length > 0) n += 1;
    values.push(...mine);
  }
  return { avg: mean2(values), n };
}

export interface PartLine {
  id: PartId;
  label: string;
  avg: number | null;
  n: number;
  baseAvg: number | null;
  /** 앞 4주보다 눈에 띄게 낮다 */
  dropped: boolean;
}

/** 손님이 쓴 글 한 건. text 는 저장된 원문 그대로 */
export interface QuotedText {
  /** AI 에 건네는 번호 — 의견 c1, c2 …, 칭찬 p1, p2 … */
  key: string;
  text: string;
  /** 한국어가 아닌 설문 화면에서 쓴 글 — 번역을 붙인다 */
  foreign: boolean;
  /** 받은 시술과 종합 점수. 누가 썼는지 짐작하게 하는 제출 시각은 넣지 않는다 */
  who: string;
}

export interface LowResponse {
  who: string;
  /** 낮은 점수를 준 문항 — 「원장: 상태를 보고 쉽게 설명 2점」 */
  items: string[];
  comment: QuotedText | null;
}

export interface WeeklyFacts {
  range: ReportRange;
  count: number;
  recommendAvg: number | null;
  baseCount: number;
  baseRecommendAvg: number | null;
  /** 앞 4주의 주당 응답 수보다 절반 이하로 줄었다 */
  countDropped: boolean;
  parts: PartLine[];
  lows: LowResponse[];
  comments: QuotedText[];
  praises: QuotedText[];
  gifts: { issued: number; redeemed: number };
}

function treatmentText(response: SurveyResponseLike): string {
  return response.treatments
    .map((t) =>
      t === 'other' && response.treatment_other ? response.treatment_other : (TREATMENT_ADMIN_LABELS[t as TreatmentId] ?? t),
    )
    .join(', ');
}

function whoText(response: SurveyResponseLike): string {
  return `${treatmentText(response)} / 종합 ${response.recommend}점`;
}

function lowItems(response: SurveyResponseLike): string[] {
  const ratings = readRatings(response.ratings);
  const items: string[] = [];
  for (const id of RATING_QUESTION_IDS) {
    const score = ratings[id];
    const part = SURVEY_PARTS.find((p) => p.questions.includes(id))!;
    if (typeof score !== 'number' || score > LOW_SCORE || partSkipped(response, part.id)) continue;
    items.push(`${part.adminLabel}: ${QUESTION_ADMIN_LABELS[id]} ${score}점`);
  }
  if (response.recommend <= LOW_SCORE) items.push(`종합 평가 ${response.recommend}점`);
  return items;
}

export function buildWeeklyFacts(
  range: ReportRange,
  week: SurveyResponseLike[],
  base: SurveyResponseLike[],
  gifts: { issued: number; redeemed: number },
): WeeklyFacts {
  const quote = (key: string, text: string, response: SurveyResponseLike): QuotedText => ({
    key,
    text,
    foreign: response.locale !== 'ko',
    who: whoText(response),
  });

  const comments: QuotedText[] = [];
  const praises: QuotedText[] = [];
  const lows: LowResponse[] = [];
  for (const response of week) {
    const comment = response.comment?.trim() ? quote(`c${comments.length + 1}`, response.comment.trim(), response) : null;
    if (comment) comments.push(comment);
    if (response.praise_staff?.trim()) {
      praises.push(quote(`p${praises.length + 1}`, response.praise_staff.trim(), response));
    }
    const items = lowItems(response);
    if (items.length > 0) lows.push({ who: whoText(response), items, comment });
  }

  const parts = SURVEY_PARTS.map((part): PartLine => {
    const now = partScore(week, part.id);
    const before = partScore(base, part.id);
    const dropped =
      now.avg !== null &&
      before.avg !== null &&
      now.n >= PART_MIN_N &&
      before.n >= PART_MIN_N &&
      // 부동소수 오차로 4.8 - 4.6 이 0.2 보다 작게 나오지 않게 100배 정수로 견준다
      Math.round(before.avg * 100) - Math.round(now.avg * 100) >= PART_DROP * 100;
    return { id: part.id, label: part.adminLabel, avg: now.avg, n: now.n, baseAvg: before.avg, dropped };
  });

  const weekly = base.length / BASE_WEEKS;
  return {
    range,
    count: week.length,
    recommendAvg: mean2(week.map((r) => r.recommend)),
    baseCount: base.length,
    baseRecommendAvg: mean2(base.map((r) => r.recommend)),
    countDropped: weekly >= COUNT_MIN_WEEKLY && week.length <= weekly / 2,
    parts,
    lows,
    comments,
    praises,
    gifts,
  };
}

/** AI 가 정한 것. 글 자체는 담지 않고 번호(key)로만 가리킨다 */
export interface WeeklyReading {
  /** 해석 문장 */
  summary: string;
  /** 병원이 살펴볼 의견 — 불만, 요청, 부작용 이야기 */
  issues: Array<{ key: string; topic: string }>;
  /** 외국어 글의 한국어 번역 */
  translations: Record<string, string>;
}

function score(value: number | null): string {
  return value === null ? '응답 없음' : `${value.toFixed(2)}점`;
}

/** 2026-12-28 → 12/28 */
function shortDate(date: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
}

/** 계산한 사실을 글로 — AI 에 건네고, AI 가 쓴 숫자가 여기에 있는 숫자인지도 이 글로 확인한다 */
export function factLines(facts: WeeklyFacts): string[] {
  return [
    `지난주 응답 ${facts.count}건, 직전 4주 응답 ${facts.baseCount}건`,
    `종합 평가: 지난주 ${score(facts.recommendAvg)}, 직전 4주 ${score(facts.baseRecommendAvg)} (5점 만점)`,
    ...facts.parts.map((p) => `${p.label}: 지난주 ${score(p.avg)} (${p.n}명), 직전 4주 ${score(p.baseAvg)}`),
    `3점 이하를 준 응답 ${facts.lows.length}건`,
    `자유 의견 ${facts.comments.length}건, 칭찬하고 싶은 직원을 적은 응답 ${facts.praises.length}건`,
  ];
}

const esc = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const HEADING = 'color:#6d4e42;font-size:17px;margin:22px 0 8px';
const QUOTE = 'margin:6px 0 12px;padding:6px 12px;border-left:3px solid #b4988d;white-space:pre-wrap';

export interface WeeklyMail {
  subject: string;
  html: string;
  text: string;
}

/** 메일 한 통. reading 이 null(AI 실패)이면 해석 없이 의견 전체를 싣는다. */
export function renderWeeklyMail(facts: WeeklyFacts, reading: WeeklyReading | null, adminUrl: string): WeeklyMail {
  const period = `${shortDate(facts.range.from)}~${shortDate(facts.range.to)}`;
  const subject = `[리브성형외과] 주간 만족도 보고 (${period})`;
  const html: string[] = [];
  const text: string[] = [];

  const heading = (title: string) => {
    html.push(`<h3 style="${HEADING}">${esc(title)}</h3>`);
    text.push('', `■ ${title}`);
  };
  const line = (content: string) => {
    html.push(`<p style="margin:6px 0">${esc(content)}</p>`);
    text.push(content);
  };
  const quoted = (q: QuotedText) => {
    const ko = q.foreign ? reading?.translations[q.key] : undefined;
    html.push(
      `<blockquote style="${QUOTE}">"${esc(q.text)}"${ko ? `\n(번역) ${esc(ko)}` : ''}\n<small style="color:#888">${esc(q.who)}</small></blockquote>`,
    );
    text.push(`  "${q.text}"`, ...(ko ? [`  (번역) ${ko}`] : []), `  - ${q.who}`);
  };

  html.push(`<h2 style="color:#6d4e42;font-size:20px;margin:0 0 8px">주간 만족도 보고 (${period})</h2>`);
  text.push(`주간 만족도 보고 (${period})`);

  if (facts.count === 0) {
    line('지난주에는 들어온 설문 응답이 없습니다.');
    line(`직전 4주에는 모두 ${facts.baseCount}건이 들어왔습니다.`);
  } else {
    line(
      `응답 ${facts.count}건, 종합 평가 ${score(facts.recommendAvg)} (직전 4주 ${score(facts.baseRecommendAvg)}), ` +
        (facts.lows.length > 0 ? `3점 이하를 준 응답 ${facts.lows.length}건` : '3점 이하 없음'),
    );

    if (reading) {
      heading('해석');
      line(reading.summary);
    }

    heading('특이사항');
    // 낮은 점수에 이미 실은 의견은 아래에서 되풀이하지 않는다
    const shown = new Set(facts.lows.flatMap((low) => (low.comment ? [low.comment.key] : [])));
    const issues = (reading?.issues ?? []).filter((issue) => !shown.has(issue.key));
    const drops = facts.parts.filter((p) => p.dropped);

    for (const low of facts.lows) {
      line(`낮은 점수: ${low.items.join(', ')}`);
      if (low.comment) quoted(low.comment);
      else line(`${low.who}, 의견은 적지 않음`);
    }
    for (const p of drops) {
      line(`${p.label} 점수가 낮아졌습니다: ${score(p.avg)} (직전 4주 ${score(p.baseAvg)}, 지난주 ${p.n}명 응답)`);
    }
    for (const issue of issues) {
      const comment = facts.comments.find((c) => c.key === issue.key);
      if (!comment) continue;
      line(issue.topic);
      quoted(comment);
    }
    if (facts.countDropped) {
      line(`응답이 평소보다 적습니다: ${facts.count}건 (직전 4주는 한 주 평균 ${Math.round(facts.baseCount / BASE_WEEKS)}건)`);
    }
    if (facts.lows.length + drops.length + issues.length === 0 && !facts.countDropped) {
      line(reading ? '없음' : '점수에서는 특이사항이 없습니다.');
    }

    heading('칭찬하고 싶은 직원');
    if (facts.praises.length === 0) line('적어 주신 분이 없습니다.');
    for (const praise of facts.praises) quoted(praise);

    if (!reading && facts.comments.length > 0) {
      heading('자유 의견 전체');
      line('해석을 만들지 못해 의견을 모두 그대로 싣습니다.');
      for (const comment of facts.comments) if (!shown.has(comment.key)) quoted(comment);
    }

    heading('파트별 점수');
    html.push(
      '<table border="1" cellpadding="6" style="border-collapse:collapse;border-color:#e0d6d1;font-size:14px">' +
        '<tr><th>파트</th><th>지난주</th><th>직전 4주</th><th>응답</th></tr>' +
        facts.parts
          .map((p) => `<tr><td>${esc(p.label)}</td><td>${score(p.avg)}</td><td>${score(p.baseAvg)}</td><td>${p.n}명</td></tr>`)
          .join('') +
        '</table>',
    );
    text.push(...facts.parts.map((p) => `${p.label} ${score(p.avg)} (직전 4주 ${score(p.baseAvg)}, ${p.n}명)`));
    line(`답례품 번호 ${facts.gifts.issued}건 발급, 「드림」 처리 ${facts.gifts.redeemed}건`);
  }

  html.push(`<p style="margin:20px 0 0;color:#888;font-size:13px"><a href="${esc(adminUrl)}">관리자 페이지에서 전체 응답 보기</a></p>`);
  text.push('', `전체 응답: ${adminUrl}`);

  return {
    subject,
    html: `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#333;max-width:680px">${html.join('\n')}</div>`,
    text: text.join('\n'),
  };
}

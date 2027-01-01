'use client';

import {
  QUESTION_ADMIN_LABELS,
  SCALE_MAX,
  SURVEY_PARTS,
  TREATMENT_ADMIN_LABELS,
  type PartId,
  type TreatmentId,
} from '@/lib/survey/questions';
import { SURVEY_COPY } from '@/lib/survey/copy';
import type { SurveyResponseLike, SurveySummary } from '@/lib/survey/summary';
import ResponseList from './ResponseList';
import { seoulDateTime } from '@/lib/survey/csv';

/**
 * 「만족도 설문」 결과 — summarizeSurvey() 결과를 그대로 그린다(계산 없음).
 * 점수는 설문 화면의 번호와 같다(5점 = 매우 그렇다 … 1점 = 전혀 아니다) — 평균이 5점에 가까울수록 좋다.
 * 막대는 한 가지 색(브랜드 주색)이고 좋을수록 길다. 파트·문항은 아쉬운 순서(평균 점수가 작은 순서)로 보여 준다.
 */

const PART_LABEL = Object.fromEntries(SURVEY_PARTS.map((p) => [p.id, p.adminLabel])) as Record<PartId, string>;
const OVERALL_WORDS = SURVEY_COPY.ko.recommend.scale;
const SMALL_SAMPLE = 30;

/** 아쉬운 순 = 평균 점수가 작은 순(5점이 가장 좋다). 응답이 없는 줄은 맨 뒤로 */
function worstFirst(a: { avg: number | null }, b: { avg: number | null }): number {
  return (a.avg ?? 99) - (b.avg ?? 99);
}

function score(value: number | null): string {
  return value === null ? '–' : value.toFixed(1);
}

function percent(value: number | null): string {
  return value === null ? '–' : `${Math.round(value * 100)}%`;
}


function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#e5e5e5] bg-white p-4 lg:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-bold text-[#6d4e42]">{title}</h3>
        {note && <p className="text-xs text-[#8a8a8a]">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Tile({ label, value, unit, sub }: { label: string; value: string; unit?: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-[#e5e5e5] bg-white px-4 py-3.5">
      <p className="text-xs text-[#8a8a8a]">{label}</p>
      <p className="mt-1 text-[28px] font-bold leading-none text-[#6d4e42] tabular-nums">
        {value}
        {unit && <span className="ms-1 text-sm font-medium text-[#8a8a8a]">{unit}</span>}
      </p>
      {sub && <p className="mt-2 text-xs text-[#8a8a8a]">{sub}</p>}
    </div>
  );
}

export default function SurveyDashboard({
  summary,
  gifts,
  responses,
}: {
  summary: SurveySummary;
  gifts: { issued: number; redeemed: number };
  /** 「응답 하나씩 보기」용 원본 응답(최신순) */
  responses: SurveyResponseLike[];
}) {
  const parts = [...summary.parts].sort(worstFirst);
  const questions = [...summary.questions].sort(worstFirst);

  if (summary.count === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[#e5e5e5] bg-white px-4 py-12 text-center text-sm text-[#8a8a8a]">
        이 기간에는 응답이 없어요.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-[#eadfd9] bg-[#faf6f3] px-3 py-2 text-xs leading-relaxed text-[#6d4e42]">
        <b>점수 읽는 법</b> 설문 화면의 번호와 같아요. 5점이 「매우 그렇다」, 1점이 「전혀 아니다」라서 평균이 5점에 가까울수록 좋아요.
        2026년 12월 30일 하루 동안은 1점이 「매우 그렇다」였는데, 12월 31일에 처음 기준으로 되돌리고 그동안 받은 응답도 같은 기준으로 옮겼어요.
      </p>

      {summary.count < SMALL_SAMPLE && (
        <p className="rounded-lg bg-[#faf6f3] px-3 py-2 text-xs text-[#6d4e42]">
          응답이 {summary.count}건이라 숫자가 크게 흔들릴 수 있어요. 30건쯤 모일 때까지는 참고만 해 주세요.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          label="응답 수"
          value={String(summary.count)}
          unit="건"
          sub={`답례품 ${gifts.redeemed}건 드림 · 번호 ${gifts.issued}건 발급`}
        />
        <Tile
          label="종합 평가 평균"
          value={score(summary.recommendAvg)}
          unit="/ 5점"
          sub={`4~5점(추천) ${summary.positive}명, 3점 ${summary.neutral}명, 1~2점 ${summary.negative}명`}
        />
        <Tile label="추천하는 분" value={percent(summary.recommendPositive)} sub="종합 평가에 4~5점(꼭 추천함, 추천함)을 준 분" />
        <Tile label="첫 방문 손님" value={percent(summary.firstVisitShare)} sub="나머지는 다시 방문" />
      </div>
      <p className="text-xs text-[#8a8a8a]">
        종합 평가는 「가족이나 지인에게 추천하시겠습니까?」에 준 점수예요(5점 꼭 추천함, 1점 전혀 추천 안 함). 「추천하는 분」은 그중 4~5점을 준 분의 비율이에요.
      </p>

      <Card title="파트별 점수" note="5점 만점이고 그 파트 문항 2개의 평균이에요. 아쉬운 파트부터 보여 주고, 막대는 길수록 좋아요.">
        <ul className="space-y-2.5">
          {parts.map((part) => (
            <li key={part.id} className="grid grid-cols-[88px_1fr_auto] items-center gap-3 sm:grid-cols-[120px_1fr_auto]">
              <span className="text-sm text-[#575756]">{PART_LABEL[part.id]}</span>
              <div
                className="h-3 rounded-[4px] bg-[#f3efed]"
                title={part.avg === null ? '응답 없음' : `${PART_LABEL[part.id]} ${score(part.avg)}점 (응답 ${part.n}건)`}
              >
                {part.avg !== null && (
                  <div
                    className="h-full rounded-[4px] bg-[#b4988d]"
                    // 5점(매우 그렇다)이 꽉 찬 막대 — 좋을수록 길다
                    style={{ width: `${(part.avg / SCALE_MAX) * 100}%` }}
                  />
                )}
              </div>
              <span className="w-[150px] whitespace-nowrap text-end text-xs text-[#8a8a8a] tabular-nums sm:w-[190px]">
                <b className="me-1.5 text-sm font-bold text-[#6d4e42]">{score(part.avg)}</b>
                응답 {part.n}
                {part.skipped > 0 && ` · 만나지 않음 ${part.skipped}`}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="문항별 점수" note="아쉽게 답한 비율은 1~2점(아니다, 전혀 아니다)을 준 분의 비율이에요.">
        <div className="-mx-4 overflow-x-auto px-4 lg:-mx-5 lg:px-5">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-[#e5e5e5] text-left text-xs text-[#8a8a8a]">
                <th className="py-2 pe-3 font-medium">파트</th>
                <th className="py-2 pe-3 font-medium">문항</th>
                <th className="py-2 pe-3 text-end font-medium">평균</th>
                <th className="py-2 pe-3 text-end font-medium">아쉽게 답한 비율</th>
                <th className="py-2 text-end font-medium">응답</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q.id} className="border-b border-[#f3f3f3] last:border-0">
                  <td className="py-2 pe-3 text-[#8a8a8a]">{PART_LABEL[q.part]}</td>
                  <td className="py-2 pe-3 text-[#575756]">{QUESTION_ADMIN_LABELS[q.id]}</td>
                  <td className="py-2 pe-3 text-end font-semibold text-[#6d4e42] tabular-nums">{score(q.avg)}</td>
                  <td className="py-2 pe-3 text-end tabular-nums text-[#575756]">{percent(q.negativeShare)}</td>
                  <td className="py-2 text-end tabular-nums text-[#8a8a8a]">{q.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="달별 변화" note="종합 평가와 파트 점수는 5점 만점이고, 5점에 가까울수록 좋아요.">
        <div className="-mx-4 overflow-x-auto px-4 lg:-mx-5 lg:px-5">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[#e5e5e5] text-xs text-[#8a8a8a]">
                <th className="py-2 pe-3 text-left font-medium">달</th>
                <th className="py-2 pe-3 text-end font-medium">응답</th>
                <th className="py-2 pe-3 text-end font-medium">종합 평가</th>
                <th className="py-2 pe-3 text-end font-medium">추천하는 분</th>
                {SURVEY_PARTS.map((p) => (
                  <th key={p.id} className="py-2 pe-3 text-end font-medium last:pe-0">
                    {p.adminLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...summary.months].reverse().map((m) => (
                <tr key={m.month} className="border-b border-[#f3f3f3] last:border-0 tabular-nums">
                  <td className="py-2 pe-3 text-[#575756]">{m.month.replace('-', '년 ')}월</td>
                  <td className="py-2 pe-3 text-end text-[#575756]">{m.count}</td>
                  <td className="py-2 pe-3 text-end font-semibold text-[#6d4e42]">{score(m.recommendAvg)}</td>
                  <td className="py-2 pe-3 text-end text-[#575756]">{percent(m.recommendPositive)}</td>
                  {SURVEY_PARTS.map((p) => (
                    <td key={p.id} className="py-2 pe-3 text-end text-[#575756] last:pe-0">
                      {score(m.parts[p.id])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={`칭찬하고 싶은 직원 ${summary.praises.length}건`} note="손님이 적은 글 그대로, 최신순">
        {summary.praises.length === 0 ? (
          <p className="text-sm text-[#8a8a8a]">이 기간에 적어 주신 분이 없어요. 2027년 1월에 넣은 문항이라 그 전 응답에는 없어요.</p>
        ) : (
          <ul className="max-h-[360px] space-y-2 overflow-y-auto pe-1">
            {summary.praises.map((p, i) => (
              <li key={`${p.created_at}-${i}`} className="rounded-lg bg-[#faf8f7] px-3.5 py-2.5">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#575756]">{p.praise}</p>
                <p className="mt-1 text-xs text-[#8a8a8a]">
                  <span className="tabular-nums">{seoulDateTime(p.created_at)}</span>{' '}
                  {p.treatments
                    .map((t) => (t === 'other' && p.treatment_other ? p.treatment_other : TREATMENT_ADMIN_LABELS[t as TreatmentId] ?? t))
                    .join(', ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="받은 시술별" note="한 분이 여러 시술을 고를 수 있어요">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e5e5e5] text-xs text-[#8a8a8a]">
                <th className="py-2 pe-3 text-left font-medium">시술</th>
                <th className="py-2 pe-3 text-end font-medium">응답</th>
                <th className="py-2 text-end font-medium">종합 평가</th>
              </tr>
            </thead>
            <tbody>
              {summary.treatments.map((t) => (
                <tr key={t.id} className="border-b border-[#f3f3f3] last:border-0 tabular-nums">
                  <td className="py-2 pe-3 text-[#575756]">{TREATMENT_ADMIN_LABELS[t.id]}</td>
                  <td className="py-2 pe-3 text-end text-[#575756]">{t.count}</td>
                  <td className="py-2 text-end font-semibold text-[#6d4e42]">{score(t.recommendAvg)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={`자유 의견 ${summary.comments.length}건`} note="최신순 · 직원 회의와 교육에만 써 주세요">
          {summary.comments.length === 0 ? (
            <p className="text-sm text-[#8a8a8a]">이 기간에 적어 주신 의견이 없어요.</p>
          ) : (
            <ul className="max-h-[520px] space-y-2.5 overflow-y-auto pe-1">
              {summary.comments.map((c, i) => (
                <li key={`${c.created_at}-${i}`} className="rounded-lg bg-[#faf8f7] px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8a8a8a]">
                    <span className="tabular-nums">{seoulDateTime(c.created_at)}</span>
                    <span className="rounded-full bg-white px-2 py-px font-semibold text-[#6d4e42]">
                      종합 {c.recommend}점 {OVERALL_WORDS[c.recommend - 1] ?? ''}
                    </span>
                    <span>{c.first_visit ? '첫 방문' : '다시 방문'}</span>
                    <span>
                      ·{' '}
                      {c.treatments
                        .map((t) => (t === 'other' && c.treatment_other ? c.treatment_other : TREATMENT_ADMIN_LABELS[t as TreatmentId] ?? t))
                        .join(', ')}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#575756]">{c.comment}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ResponseList responses={responses} />
    </div>
  );
}

'use client';

/**
 * 「보고」 탭: 날짜별 현황표.
 * 신규 문의는 그날 적은 문의 수, 나머지는 하루 마감 때 적은 전체 손님 숫자다.
 * 직원이 표를 따로 만들지 않도록 주 합계와 합계를 붙이고 복사와 엑셀 받기를 둔다.
 */
import { useMemo, useState } from 'react';
import {
  buildReportRows,
  COUNT_FIELDS,
  groupByWeek,
  REPORT_HEADERS,
  reportToCsv,
  reportToTsv,
  sumReport,
  type CountField,
  type DailyCounts,
} from '@/lib/inflow/dailyReport';
import { copyText } from '@/lib/copyText';
import { formatMonthDay, shiftDate, todayStr } from './dateUtil';

type Period = 'this_month' | 'last_month' | 'last_14' | 'custom';

const PERIOD_LABELS: Record<Period, string> = {
  this_month: '이번 달',
  last_month: '지난달',
  last_14: '최근 14일',
  custom: '기간 지정',
};

function rangeOf(period: Exclude<Period, 'custom'>, today: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (period === 'this_month') return { from: `${y}-${pad(m)}-01`, to: today };
  if (period === 'last_month') {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    const lastDay = new Date(py, pm, 0).getDate();
    return { from: `${py}-${pad(pm)}-01`, to: `${py}-${pad(pm)}-${pad(lastDay)}` };
  }
  return { from: shiftDate(today, -13), to: today };
}

const num = (v: number | null) => (v == null ? '–' : v.toLocaleString('ko-KR'));

interface Props {
  leads: { contact_date: string }[];
  counts: DailyCounts[];
}

export default function InflowReportTab({ leads, counts }: Props) {
  const today = todayStr();
  const [period, setPeriod] = useState<Period>('this_month');
  const [custom, setCustom] = useState(() => rangeOf('this_month', today));
  const [copied, setCopied] = useState(false);

  const range = period === 'custom' ? custom : rangeOf(period, today);
  const rows = useMemo(() => buildReportRows(leads, counts, range.from, range.to), [leads, counts, range.from, range.to]);
  const weeks = useMemo(() => groupByWeek(rows), [rows]);
  const total = useMemo(() => sumReport(rows), [rows]);
  const openDays = rows.filter((r) => !r.closed).length;

  const copy = async () => {
    const ok = await copyText(reportToTsv(rows));
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 1800);
  };

  const download = () => {
    const blob = new Blob([reportToCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `일일현황_${range.from}_${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cell = 'py-2 px-3 text-right tabular-nums';
  const line = (r: { newInquiries: number } & Record<CountField, number | null>) => (
    <>
      <td className={cell}>{r.newInquiries.toLocaleString('ko-KR')}</td>
      {COUNT_FIELDS.map((f) => (
        <td key={f} className={cell}>
          {num(r[f])}
        </td>
      ))}
    </>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 bg-white rounded-xl border border-[#e5e5e5] p-3 mb-4">
        <div className="flex flex-wrap gap-1">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={`min-h-[36px] px-3 text-sm rounded-lg cursor-pointer transition-colors ${
                period === p ? 'bg-[#b4988d] text-white font-medium' : 'text-[#575756] hover:bg-[#f6f6f6]'
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
        {period === 'custom' ? (
          <div className="flex items-center gap-1.5 text-sm text-[#575756]">
            <input
              type="date"
              value={custom.from}
              max={custom.to}
              onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })}
              className="h-9 px-2 border border-[#e5e5e5] rounded-lg"
              aria-label="시작일"
            />
            ~
            <input
              type="date"
              value={custom.to}
              min={custom.from}
              onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })}
              className="h-9 px-2 border border-[#e5e5e5] rounded-lg"
              aria-label="끝날"
            />
          </div>
        ) : (
          <span className="text-xs text-[#8a8a8a] tabular-nums">
            {range.from} ~ {range.to}
          </span>
        )}
        <div className="flex-1" />
        <button
          type="button"
          onClick={copy}
          disabled={rows.length === 0}
          className="min-h-[36px] px-3 text-sm border border-[#e5e5e5] rounded-lg hover:bg-[#f6f6f6] cursor-pointer disabled:opacity-50"
        >
          {copied ? '복사했어요' : '표 복사'}
        </button>
        <button
          type="button"
          onClick={download}
          disabled={rows.length === 0}
          className="min-h-[36px] px-3 text-sm border border-[#e5e5e5] rounded-lg hover:bg-[#f6f6f6] cursor-pointer disabled:opacity-50"
        >
          엑셀 받기
        </button>
      </div>

      <p className="text-xs text-[#8a8a8a] mb-3">
        신규 문의는 그날 적은 문의 수이고, 예약부터 후속 연락까지는 「일일 입력」 탭의 하루 마감에 적은 전체 손님 숫자입니다.
        {openDays > 0 && ` 마감하지 않은 날이 ${openDays}일 있어 그 날의 칸은 비어 있습니다.`}
      </p>

      {rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#e5e5e5] p-10 text-center text-sm text-[#8a8a8a]">
          이 기간에는 적힌 문의와 마감한 날이 없습니다.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#e5e5e5] overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead>
              <tr className="text-xs text-[#8a8a8a] border-b border-[#f0f0f0]">
                {REPORT_HEADERS.map((h, i) => (
                  <th key={h} className={`py-2.5 px-3 font-medium ${i === 0 ? 'text-left pl-4' : 'text-right'}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <WeekRows key={w.weekStart} showTotal={weeks.length > 1} week={w} line={line} />
              ))}
              <tr className="font-bold text-[#6d4e42] bg-[#faf8f7]">
                <td className="py-2.5 pl-4 pr-3">합계 ({total.days}일)</td>
                {line(total)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function WeekRows({
  week,
  showTotal,
  line,
}: {
  week: ReturnType<typeof groupByWeek>[number];
  showTotal: boolean;
  line: (r: { newInquiries: number } & Record<CountField, number | null>) => React.ReactNode;
}) {
  return (
    <>
      {week.rows.map((r) => (
        <tr key={r.day} className="border-b border-[#f6f6f6] text-[#575756]">
          <td className="py-2 pl-4 pr-3">
            {formatMonthDay(r.day)}
            {!r.closed && <span className="ml-2 text-[11px] text-amber-700">마감 전</span>}
          </td>
          {line(r)}
        </tr>
      ))}
      {showTotal && (
        <tr className="border-b border-[#f0f0f0] text-[#6d4e42] bg-[#fdfbfa] font-medium">
          <td className="py-2 pl-4 pr-3">{formatMonthDay(week.weekStart)} 주 합계</td>
          {line(week.total)}
        </tr>
      )}
    </>
  );
}

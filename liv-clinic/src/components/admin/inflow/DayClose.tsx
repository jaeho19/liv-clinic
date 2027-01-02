'use client';

/**
 * 하루 마감.
 * 신규 문의는 그날 적은 문의 수가 자동으로 들어간다. 전체 손님의 예약, 노쇼, 내원, 결제, 미결제와
 * 후속 연락은 베가스를 보고 적는다. 마감하면 「보고」 탭의 표에 그날 줄이 들어간다.
 */
import { useState } from 'react';
import type { createClient } from '@/lib/supabase-browser';
import { COUNT_FIELDS, COUNT_FIELD_LABELS, parseCount, type CountField, type DailyCounts } from '@/lib/inflow/dailyReport';
import { formatMonthDay } from './dateUtil';

const HINTS: Record<CountField, string> = {
  reserved: '전체 손님, 베가스를 보고',
  no_show: '전체 손님, 베가스를 보고',
  visited: '전체 손님, 베가스를 보고',
  paid: '전체 손님, 베가스를 보고',
  unpaid: '전체 손님, 베가스를 보고',
  followup: '그날 연락한 수',
};

type Texts = Record<CountField, string>;

function toTexts(row: DailyCounts | null): Texts {
  const t = {} as Texts;
  for (const f of COUNT_FIELDS) t[f] = row?.[f] == null ? '' : String(row[f]);
  return t;
}

function closedAtText(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

interface Props {
  supabase: ReturnType<typeof createClient>;
  date: string;
  /** 그날 적은 문의 수 */
  newCount: number;
  row: DailyCounts | null;
  onSaved: () => void;
}

/** 날짜가 바뀌면 key 로 다시 만들어 그날 값으로 시작한다 */
export default function DayClose(props: Props) {
  return <DayCloseForm key={`${props.date}|${props.row?.closed_at ?? ''}`} {...props} />;
}

function DayCloseForm({ supabase, date, newCount, row, onSaved }: Props) {
  const [texts, setTexts] = useState<Texts>(() => toTexts(row));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'done'; text: string } | null>(null);

  const save = async () => {
    const values = {} as Record<CountField, number | null>;
    for (const f of COUNT_FIELDS) {
      const p = parseCount(texts[f]);
      if (!p.ok) {
        setMessage({ kind: 'error', text: `「${COUNT_FIELD_LABELS[f]}」 칸에는 0 이상의 숫자만 적을 수 있습니다.` });
        return;
      }
      values[f] = p.value;
    }
    setSaving(true);
    const { error } = await supabase
      .from('daily_counts')
      .upsert({ day: date, ...values, closed_at: new Date().toISOString() }, { onConflict: 'day' });
    setSaving(false);
    if (error) {
      setMessage({ kind: 'error', text: '마감하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.' });
      return;
    }
    setMessage({ kind: 'done', text: '마감했습니다. 「보고」 탭의 표에 들어갔습니다.' });
    onSaved();
  };

  return (
    <section className="bg-white rounded-xl border border-[#e5e5e5] p-4 mt-4" aria-label="하루 마감">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
        <h3 className="font-bold text-sm text-[#6d4e42]">{formatMonthDay(date)} 하루 마감</h3>
        <span className="text-xs text-[#8a8a8a]">
          {row?.closed_at ? `${closedAtText(row.closed_at)}에 마감함. 고쳐서 다시 마감할 수 있습니다.` : '아직 마감하지 않았습니다.'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        <div className="rounded-lg border border-emerald-300 bg-emerald-50/50 p-2.5">
          <p className="text-xs font-medium text-[#575756]">신규 문의</p>
          <p className="text-xl font-bold text-emerald-700 leading-tight mt-1">{newCount}</p>
          <p className="text-[11px] text-[#8a8a8a] mt-1">그날 적은 문의 수, 자동</p>
        </div>
        {COUNT_FIELDS.map((f) => (
          <div key={f} className="rounded-lg border border-[#e5e5e5] p-2.5">
            <label htmlFor={`close-${f}`} className="block text-xs font-medium text-[#575756]">
              {COUNT_FIELD_LABELS[f]}
            </label>
            <input
              id={`close-${f}`}
              type="text"
              inputMode="numeric"
              value={texts[f]}
              onChange={(e) => setTexts({ ...texts, [f]: e.target.value })}
              className="w-full h-9 mt-1 px-2 text-sm border border-[#e5e5e5] rounded-lg outline-none focus:border-[#b4988d]"
            />
            <p className="text-[11px] text-[#8a8a8a] mt-1">{HINTS[f]}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-3">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="min-h-[40px] px-5 text-sm bg-[#6d4e42] text-white rounded-lg hover:bg-[#5a3d33] transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? '마감 중...' : '마감'}
        </button>
        {message && (
          <p role="status" className={`text-xs ${message.kind === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}

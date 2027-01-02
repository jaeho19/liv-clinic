/**
 * 유입 통계 「하루 마감」과 「보고」 표의 계산 (화면과 분리한 순수 함수).
 *
 * 신규 문의는 그날 적은 문의 수(inflow_leads 의 연락일)에서 자동으로 센다.
 * 예약, 노쇼, 내원, 결제, 미결제, 후속 연락은 전체 손님 숫자라 베가스를 보고 적은 값(daily_counts)을 쓴다.
 * 적지 않은 칸은 0 이 아니라 빈칸(null)으로 두고 합계에서 뺀다.
 */

export interface DailyCounts {
  day: string;
  reserved: number | null;
  no_show: number | null;
  visited: number | null;
  paid: number | null;
  unpaid: number | null;
  followup: number | null;
  closed_at: string | null;
}

export const COUNT_FIELDS = ['reserved', 'no_show', 'visited', 'paid', 'unpaid', 'followup'] as const;
export type CountField = (typeof COUNT_FIELDS)[number];

export const COUNT_FIELD_LABELS: Record<CountField, string> = {
  reserved: '예약',
  no_show: '예약 노쇼',
  visited: '내원',
  paid: '결제',
  unpaid: '미결제',
  followup: '후속 연락',
};

export interface ReportRow extends Record<CountField, number | null> {
  day: string;
  /** 그날 적은 문의 수 */
  newInquiries: number;
  closed: boolean;
}

export type ReportTotal = Record<CountField, number | null> & { newInquiries: number; days: number };

/** 기간 안에서 문의가 있거나 마감 값이 있는 날만, 날짜 오름차순으로 */
export function buildReportRows(
  leads: { contact_date: string }[],
  counts: DailyCounts[],
  from: string,
  to: string
): ReportRow[] {
  const inRange = (d: string) => d >= from && d <= to;
  const newByDay = new Map<string, number>();
  for (const l of leads) {
    if (inRange(l.contact_date)) newByDay.set(l.contact_date, (newByDay.get(l.contact_date) ?? 0) + 1);
  }
  const countByDay = new Map(counts.filter((c) => inRange(c.day)).map((c) => [c.day, c]));
  const days = Array.from(new Set([...newByDay.keys(), ...countByDay.keys()])).sort();
  return days.map((day) => {
    const c = countByDay.get(day);
    return {
      day,
      newInquiries: newByDay.get(day) ?? 0,
      reserved: c?.reserved ?? null,
      no_show: c?.no_show ?? null,
      visited: c?.visited ?? null,
      paid: c?.paid ?? null,
      unpaid: c?.unpaid ?? null,
      followup: c?.followup ?? null,
      closed: !!c?.closed_at,
    };
  });
}

/** 합계. 한 번도 적히지 않은 칸은 null 로 남긴다(0 과 구별). */
export function sumReport(rows: ReportRow[]): ReportTotal {
  const total = { newInquiries: 0, days: rows.length } as ReportTotal;
  for (const f of COUNT_FIELDS) total[f] = null;
  for (const r of rows) {
    total.newInquiries += r.newInquiries;
    for (const f of COUNT_FIELDS) {
      const v = r[f];
      if (v != null) total[f] = (total[f] ?? 0) + v;
    }
  }
  return total;
}

/** 그 날짜가 든 주의 월요일 (YYYY-MM-DD) */
export function weekStart(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

export interface ReportWeek {
  weekStart: string;
  rows: ReportRow[];
  total: ReportTotal;
}

export function groupByWeek(rows: ReportRow[]): ReportWeek[] {
  const weeks: ReportWeek[] = [];
  for (const r of rows) {
    const ws = weekStart(r.day);
    const last = weeks[weeks.length - 1];
    if (last && last.weekStart === ws) last.rows.push(r);
    else weeks.push({ weekStart: ws, rows: [r], total: sumReport([]) });
  }
  for (const w of weeks) w.total = sumReport(w.rows);
  return weeks;
}

export const REPORT_HEADERS = ['날짜', '신규 문의', ...COUNT_FIELDS.map((f) => COUNT_FIELD_LABELS[f])];

function cells(label: string, r: { newInquiries: number } & Record<CountField, number | null>): string[] {
  return [label, String(r.newInquiries), ...COUNT_FIELDS.map((f) => (r[f] == null ? '' : String(r[f])))];
}

/** 표를 줄 목록으로. 주가 둘 이상이면 주마다 「주 합계」 줄을 넣고 맨 끝에 「합계」를 붙인다. */
export function reportToTable(rows: ReportRow[]): string[][] {
  const out: string[][] = [REPORT_HEADERS];
  const weeks = groupByWeek(rows);
  for (const w of weeks) {
    for (const r of w.rows) out.push(cells(r.day, r));
    if (weeks.length > 1) out.push(cells(`${w.weekStart} 주 합계`, w.total));
  }
  out.push(cells('합계', sumReport(rows)));
  return out;
}

/** 붙여넣기용(탭 구분) */
export function reportToTsv(rows: ReportRow[]): string {
  return reportToTable(rows)
    .map((line) => line.join('\t'))
    .join('\n');
}

/** 엑셀에서 바로 열리는 CSV (BOM 포함) */
export function reportToCsv(rows: ReportRow[]): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return (
    '\uFEFF' +
    reportToTable(rows)
      .map((line) => line.map(esc).join(','))
      .join('\n')
  );
}

/** 입력 칸의 글자 → 저장할 값. 빈칸은 null, 0 이상의 정수만 받는다. */
export function parseCount(text: string): { ok: true; value: number | null } | { ok: false } {
  const s = text.trim();
  if (s === '') return { ok: true, value: null };
  if (!/^\d{1,5}$/.test(s)) return { ok: false };
  return { ok: true, value: Number(s) };
}

import { describe, expect, test } from 'vitest';
import {
  buildReportRows,
  groupByWeek,
  parseCount,
  REPORT_HEADERS,
  reportToCsv,
  reportToTable,
  reportToTsv,
  sumReport,
  weekStart,
  type DailyCounts,
} from '../dailyReport';

const count = (day: string, p: Partial<DailyCounts> = {}): DailyCounts => ({
  day,
  reserved: null,
  no_show: null,
  visited: null,
  paid: null,
  unpaid: null,
  followup: null,
  closed_at: null,
  ...p,
});

const leads = [
  { contact_date: '2026-12-14' },
  { contact_date: '2026-12-14' },
  { contact_date: '2026-12-15' },
  { contact_date: '2026-12-21' },
  { contact_date: '2026-11-30' },
];

const counts = [
  count('2026-12-14', { reserved: 12, no_show: 1, visited: 10, paid: 9, unpaid: 0, followup: 0, closed_at: '2026-12-14T09:00:00Z' }),
  count('2026-12-16', { reserved: 8, no_show: 0, visited: 6, paid: 5, unpaid: 0, followup: 0, closed_at: '2026-12-16T09:00:00Z' }),
  count('2026-12-21', { reserved: 5, visited: 2 }),
];

describe('buildReportRows', () => {
  const rows = buildReportRows(leads, counts, '2026-12-01', '2026-12-31');

  test('문의가 있거나 마감 값이 있는 날만 날짜순으로 나온다', () => {
    expect(rows.map((r) => r.day)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-21']);
  });

  test('신규 문의는 그날 적은 문의 수다', () => {
    expect(rows.map((r) => r.newInquiries)).toEqual([2, 1, 0, 1]);
  });

  test('마감하지 않은 날의 전체 손님 숫자는 빈칸이다', () => {
    expect(rows[1]).toMatchObject({ reserved: null, visited: null, closed: false });
    expect(rows[0]).toMatchObject({ reserved: 12, no_show: 1, visited: 10, paid: 9, unpaid: 0, followup: 0, closed: true });
  });

  test('기간 밖의 날은 빠진다', () => {
    expect(buildReportRows(leads, counts, '2026-12-15', '2026-12-16').map((r) => r.day)).toEqual(['2026-12-15', '2026-12-16']);
  });
});

describe('sumReport', () => {
  test('적힌 값만 더하고 한 번도 적히지 않은 칸은 빈칸으로 둔다', () => {
    const rows = buildReportRows(leads, counts, '2026-12-01', '2026-12-31');
    expect(sumReport(rows)).toEqual({
      newInquiries: 4,
      days: 4,
      reserved: 25,
      no_show: 1,
      visited: 18,
      paid: 14,
      unpaid: 0,
      followup: 0,
    });
    expect(sumReport(buildReportRows(leads, [], '2026-12-01', '2026-12-31')).reserved).toBeNull();
  });
});

describe('주 묶음', () => {
  test('월요일을 주의 시작으로 본다', () => {
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14');
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekStart('2027-01-02')).toBe('2026-12-28');
  });

  test('주마다 합계를 낸다', () => {
    const weeks = groupByWeek(buildReportRows(leads, counts, '2026-12-01', '2026-12-31'));
    expect(weeks.map((w) => [w.weekStart, w.rows.length, w.total.newInquiries, w.total.reserved])).toEqual([
      ['2026-12-14', 3, 3, 20],
      ['2026-12-21', 1, 1, 5],
    ]);
  });
});

describe('내보내기', () => {
  const rows = buildReportRows(leads, counts, '2026-12-01', '2026-12-31');

  test('머리줄은 현황표와 같은 순서다', () => {
    expect(REPORT_HEADERS).toEqual(['날짜', '신규 문의', '예약', '예약 노쇼', '내원', '결제', '미결제', '후속 연락']);
  });

  test('주가 둘 이상이면 주 합계 줄이 들어가고 끝에 합계가 붙는다', () => {
    const table = reportToTable(rows);
    expect(table.map((l) => l[0])).toEqual([
      '날짜',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-14 주 합계',
      '2026-12-21',
      '2026-12-21 주 합계',
      '합계',
    ]);
    expect(table[1]).toEqual(['2026-12-14', '2', '12', '1', '10', '9', '0', '0']);
    expect(table[2]).toEqual(['2026-12-15', '1', '', '', '', '', '', '']);
    expect(table[table.length - 1]).toEqual(['합계', '4', '25', '1', '18', '14', '0', '0']);
  });

  test('한 주뿐이면 주 합계 줄은 없다', () => {
    const one = buildReportRows(leads, counts, '2026-12-14', '2026-12-16');
    expect(reportToTable(one).map((l) => l[0])).toEqual(['날짜', '2026-12-14', '2026-12-15', '2026-12-16', '합계']);
  });

  test('붙여넣기용은 탭으로, CSV 는 쉼표로 나눈다', () => {
    expect(reportToTsv(rows).split('\n')[1]).toBe('2026-12-14\t2\t12\t1\t10\t9\t0\t0');
    const csv = reportToCsv(rows);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\n')[1]).toBe('2026-12-14,2,12,1,10,9,0,0');
  });
});

describe('parseCount', () => {
  test('빈칸은 값 없음, 0 이상의 정수만 받는다', () => {
    expect(parseCount('')).toEqual({ ok: true, value: null });
    expect(parseCount(' 12 ')).toEqual({ ok: true, value: 12 });
    expect(parseCount('0')).toEqual({ ok: true, value: 0 });
    expect(parseCount('-1')).toEqual({ ok: false });
    expect(parseCount('3.5')).toEqual({ ok: false });
    expect(parseCount('열')).toEqual({ ok: false });
  });
});

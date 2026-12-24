import { describe, expect, it } from 'vitest';
import { closureText, closuresWithin, kstDateKey } from '../closureNotice';

const DECEMBER = ['2026-12-24', '2026-12-25', '2027-01-01'];

describe('kstDateKey', () => {
  it('한국 날짜로 센다 — 한국 자정은 UTC 전날 15시', () => {
    expect(kstDateKey(new Date('2026-12-23T14:59:00Z'))).toBe('2026-12-23');
    expect(kstDateKey(new Date('2026-12-23T15:00:00Z'))).toBe('2026-12-24');
  });
});

describe('closuresWithin — 오늘부터 7일 뒤까지', () => {
  it('8일 뒤 휴진일은 아직 알리지 않는다', () => {
    expect(closuresWithin(DECEMBER, '2026-12-24')).toEqual(['2026-12-24', '2026-12-25']);
  });
  it('7일 뒤 휴진일부터 알린다(해가 바뀌어도)', () => {
    expect(closuresWithin(DECEMBER, '2026-12-25')).toEqual(['2026-12-25', '2027-01-01']);
  });
  it('지난 휴진일은 뺀다', () => {
    expect(closuresWithin(DECEMBER, '2027-01-02')).toEqual([]);
  });
  it('순서가 섞이고 겹친 값도 날짜순으로 한 번씩만', () => {
    expect(closuresWithin(['2026-12-25', '2026-12-24', '2026-12-25'], '2026-12-20')).toEqual(['2026-12-24', '2026-12-25']);
  });
});

describe('closureText', () => {
  it('없으면 null', () => expect(closureText([])).toBeNull());
  it('하루', () => expect(closureText(['2026-10-09'])).toBe('10월 9일은 쉽니다'));
  it('같은 달은 달을 한 번만 쓴다', () => expect(closureText(['2026-12-24', '2026-12-25'])).toBe('12월 24일, 25일은 쉽니다'));
  it('달이 바뀌면 다시 쓴다', () => expect(closureText(['2026-12-25', '2027-01-01'])).toBe('12월 25일, 1월 1일은 쉽니다'));
  it('사흘 이상 이어지면 묶는다', () => {
    expect(closureText(['2027-02-06', '2027-02-07', '2027-02-08'])).toBe('2월 6일부터 8일까지 쉽니다');
    expect(closureText(['2026-12-30', '2026-12-31', '2027-01-01'])).toBe('12월 30일부터 1월 1일까지 쉽니다');
  });
  it('사흘이어도 떨어져 있으면 묶지 않는다', () => {
    expect(closureText(['2026-10-01', '2026-10-05', '2026-10-06'])).toBe('10월 1일, 5일, 6일은 쉽니다');
  });
});

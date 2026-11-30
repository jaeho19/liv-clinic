import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventItem } from '@/lib/constants';
import { sortEventsForList } from '@/lib/eventOrder';

function ev(id: string, sortOrder: number, startDate: string, endDate: string): EventItem {
  return {
    id,
    sortOrder,
    title: { ko: id, en: id, ja: id, zh: id },
    description: { ko: '', en: '', ja: '', zh: '' },
    posterImage: '',
    startDate,
    endDate,
    category: 'all',
  };
}

describe('sortEventsForList', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0, 0)); // 2026-11-30 정오(로컬)
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('끝난 이벤트는 정렬 순서가 더 작아도 진행 중 이벤트 뒤로 간다', () => {
    const list = [
      ev('oct-ended', 0, '2026-09-28', '2026-10-31'),
      ev('nov-active', 1, '2026-11-02', '2026-11-30'),
      ev('exam-active', 4, '2026-11-24', '2027-02-28'),
    ];
    expect(sortEventsForList(list).map((e) => e.id)).toEqual([
      'nov-active',
      'exam-active',
      'oct-ended',
    ]);
  });

  it('진행 중끼리는 정렬 순서가 작은 것 먼저, 같으면 시작일이 최신인 것 먼저', () => {
    const list = [
      ev('aptos', 1, '2025-01-01', '2099-12-31'),
      ev('ulthera', 2, '2026-02-06', '2099-01-31'),
      ev('skin', 1, '2026-10-13', '2027-01-31'),
      ev('nov', 1, '2026-11-02', '2026-11-30'),
    ];
    expect(sortEventsForList(list).map((e) => e.id)).toEqual(['nov', 'skin', 'aptos', 'ulthera']);
  });

  it('끝난 이벤트끼리는 최근에 끝난 것 먼저 (정렬 순서는 보지 않는다)', () => {
    const list = [
      ev('guerrilla-mar', 1, '2026-03-09', '2026-03-31'),
      ev('sep', 0, '2026-09-01', '2026-09-30'),
      ev('oct', 5, '2026-09-28', '2026-10-31'),
    ];
    expect(sortEventsForList(list).map((e) => e.id)).toEqual(['oct', 'sep', 'guerrilla-mar']);
  });

  it('다음 날(12/1)이 되면 11월 프로모션은 끝난 이벤트 맨 앞(10월보다 앞)으로 간다', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 12, 0, 0)); // 2026-12-01 정오(로컬)
    const list = [
      ev('sep', 0, '2026-09-01', '2026-09-30'),
      ev('oct', 0, '2026-09-28', '2026-10-31'),
      ev('nov', 1, '2026-11-02', '2026-11-30'),
      ev('exam-active', 4, '2026-11-24', '2027-02-28'),
    ];
    expect(sortEventsForList(list).map((e) => e.id)).toEqual(['exam-active', 'nov', 'oct', 'sep']);
  });

  it('종료일 당일은 아직 진행 중으로 본다', () => {
    const list = [
      ev('oct-ended', 0, '2026-09-28', '2026-10-31'),
      ev('ends-today', 9, '2026-11-02', '2026-11-30'),
    ];
    expect(sortEventsForList(list).map((e) => e.id)).toEqual(['ends-today', 'oct-ended']);
  });

  it('원래 배열은 바꾸지 않는다', () => {
    const list = [ev('a-ended', 0, '2026-01-01', '2026-01-31'), ev('b-active', 1, '2026-11-01', '2026-12-31')];
    sortEventsForList(list);
    expect(list.map((e) => e.id)).toEqual(['a-ended', 'b-active']);
  });
});

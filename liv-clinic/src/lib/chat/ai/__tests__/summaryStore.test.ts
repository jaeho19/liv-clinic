import { describe, it, expect } from 'vitest';
import { appendStoredSummary, readStoredSummaries, STORED_SUMMARY_MAX, type StoredAiSummary } from '../summaryStore';

const FIRST: StoredAiSummary = {
  at: '2026-12-18T07:30:00Z',
  from: '2026-12-18T07:21:00Z',
  visitorMessages: 3,
  asked: '울쎄라 300샷 가격, 1월 15일 예약',
  answered: '이벤트가 안내, 가예약 접수',
  todo: '예약 확정 연락',
};

describe('readStoredSummaries — DB에서 읽은 값', () => {
  it('목록이 아니면(칸이 없던 대화 · null) 빈 목록', () => {
    expect(readStoredSummaries(undefined)).toEqual([]);
    expect(readStoredSummaries(null)).toEqual([]);
    expect(readStoredSummaries({})).toEqual([]);
    expect(readStoredSummaries('[]')).toEqual([]);
  });

  it('요약은 물은 것 · 답한 것이 있어야 하고, 요지는 한 줄 이상 있어야 한다. 시간 순으로 돌려준다', () => {
    const later = { at: '2026-12-19T01:00:00Z', from: '2026-12-19T00:50:00Z', visitorMessages: 1, notes: ['방문일을 1월 16일로 바꿈', ''] };
    expect(
      readStoredSummaries([
        later,
        FIRST,
        { at: '2026-12-20T00:00:00Z', asked: '질문만 있다' },
        { at: 'not a date', asked: 'a', answered: 'b' },
        { at: '2026-12-21T00:00:00Z', notes: [] },
        'junk',
        null,
      ])
    ).toEqual([FIRST, { at: later.at, from: later.from, visitorMessages: 1, notes: ['방문일을 1월 16일로 바꿈'] }]);
  });

  it('빠진 값은 채운다 — from 은 at 으로, 손님 글 수는 0, 할 일은 빈 글', () => {
    expect(readStoredSummaries([{ at: FIRST.at, asked: 'a', answered: 'b' }])).toEqual([
      { at: FIRST.at, from: FIRST.at, visitorMessages: 0, asked: 'a', answered: 'b', todo: '' },
    ]);
  });
});

describe('appendStoredSummary — 새 요약 보태기', () => {
  it('빈 목록(또는 칸이 없던 값)에 보탠다', () => {
    expect(appendStoredSummary([], FIRST)).toEqual([FIRST]);
    expect(appendStoredSummary(null, FIRST)).toEqual([FIRST]);
  });

  it('같은 구간의 요약은 바꿔 넣는다(두 번 쌓이지 않는다)', () => {
    const again = { ...FIRST, answered: '이벤트가와 정가를 함께 안내' };
    expect(appendStoredSummary([FIRST], again)).toEqual([again]);
  });

  it('내용이 없는 요약은 보태지 않는다', () => {
    expect(appendStoredSummary([FIRST], { at: '2026-12-19T00:00:00Z', from: '2026-12-19T00:00:00Z', visitorMessages: 1, notes: [] })).toEqual([FIRST]);
  });

  it('최근 20개만 남긴다', () => {
    let list: StoredAiSummary[] = [];
    for (let i = 0; i < STORED_SUMMARY_MAX + 3; i++) {
      const at = new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString();
      list = appendStoredSummary(list, { at, from: at, visitorMessages: 1, asked: `질문 ${i}`, answered: `답 ${i}`, todo: '' });
    }
    expect(list).toHaveLength(STORED_SUMMARY_MAX);
    expect(list[0].asked).toBe('질문 3');
    expect(list[list.length - 1].asked).toBe(`질문 ${STORED_SUMMARY_MAX + 2}`);
  });
});

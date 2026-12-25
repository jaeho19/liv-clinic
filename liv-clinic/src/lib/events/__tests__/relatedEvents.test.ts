import { describe, expect, it } from 'vitest';
import type { EventCategory, EventItem } from '@/lib/constants';
import { relatedEventsOf } from '../relatedEvents';

const item = (id: string, category: EventCategory): EventItem => ({ id, category }) as EventItem;

describe('다른 이벤트 고르기', () => {
  it('지금 보는 이벤트를 빼고 같은 종류와 전체 대상만 순서대로 세 개까지', () => {
    const now = item('now', 'lifting');
    const all = [item('a', 'laser'), now, item('b', 'lifting'), item('c', 'all'), item('d', 'lifting'), item('e', 'all')];
    expect(relatedEventsOf(now, all).map((e) => e.id)).toEqual(['b', 'c', 'd']);
  });

  it('고를 것이 없으면 빈 목록', () => {
    expect(relatedEventsOf(item('now', 'lifting'), [item('a', 'laser')])).toEqual([]);
  });
});

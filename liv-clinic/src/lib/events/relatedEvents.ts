import type { EventItem } from '@/lib/constants';

/** 이벤트 상세 아래의 「다른 이벤트」 — 지금 보는 것을 빼고 같은 종류와 전체 대상 이벤트에서 세 개까지. */
export function relatedEventsOf(event: EventItem, all: readonly EventItem[]): EventItem[] {
  return all
    .filter((e) => e.id !== event.id && (e.category === event.category || e.category === 'all'))
    .slice(0, 3);
}

import { getEventStatus, type EventItem } from '@/lib/constants';

/**
 * 공개 이벤트 목록의 노출 순서.
 *
 * 1. 진행 중 이벤트가 먼저, 끝난 이벤트는 항상 뒤로 — 관리자 「정렬 순서」 숫자와 상관없이.
 *    (끝난 달 프로모션이 정렬 순서 0으로 남아 진행 중 이벤트보다 앞에 뜨던 문제, 2026-11-30)
 * 2. 진행 중끼리: 정렬 순서가 작은 것 먼저, 같으면 시작일이 최신인 것 먼저.
 * 3. 끝난 것끼리: 최근에 끝난 것 먼저 (정렬 순서는 보지 않는다).
 *
 * 날짜는 YYYY-MM-DD 문자열이라 문자열 비교가 곧 날짜 비교다.
 */
export function sortEventsForList(events: EventItem[]): EventItem[] {
  const ended = new Map(events.map((e) => [e.id, getEventStatus(e) === 'ended']));
  return [...events].sort((a, b) => {
    const aEnded = ended.get(a.id)!;
    const bEnded = ended.get(b.id)!;
    if (aEnded !== bEnded) return aEnded ? 1 : -1;
    if (aEnded) {
      return b.endDate.localeCompare(a.endDate) || b.startDate.localeCompare(a.startDate);
    }
    return a.sortOrder - b.sortOrder || b.startDate.localeCompare(a.startDate);
  });
}

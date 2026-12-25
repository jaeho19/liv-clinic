'use client';

import { useSyncExternalStore } from 'react';
import { koreaToday } from '@/lib/eventDates';

const subscribe = () => () => {};

/**
 * 오늘 날짜(한국). 서버가 저장해 둔 화면은 어제 만든 것일 수 있다.
 * 처음에는 서버가 쓴 날짜로 똑같이 그리고, 바로 이어서 지금 날짜로 고친다.
 */
export function useKoreaToday(serverToday: string): string {
  return useSyncExternalStore(subscribe, () => koreaToday(), () => serverToday);
}

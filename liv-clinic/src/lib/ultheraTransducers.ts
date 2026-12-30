import { STOPS } from '@/components/figures/generated/ulthera';

/** 깊이 세 가지의 번역 키(detail.about.depths). 순서는 모형의 STOPS 와 같다. */
export const DEPTH_KEYS = ['1_5', '3_0', '4_5'] as const;

/** 트랜스듀서 여섯 가지. 닿는 층과 쓰는 부위는 번역 파일(detail.transducers.items)에 있다. */
export const TRANSDUCERS = [
  { id: 'ds-10-1_5', name: 'DS 10-1.5', depth: '1.5mm', frequency: '10 MHz', image: '/images/lifting/ulthera/transducers/ds-10-1.5.jpg', group: 'shallow' },
  { id: 'ds-10-1_5-n', name: 'DS 10-1.5N', depth: '1.5mm', frequency: '10 MHz', image: '/images/lifting/ulthera/transducers/ds-10-1.5-n.jpg', group: 'shallow' },
  { id: 'ds-7-3_0-n', name: 'DS 7-3.0N', depth: '3.0mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-3.0-n.jpg', group: 'shallow' },
  { id: 'ds-7-3_0', name: 'DS 7-3.0', depth: '3.0mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-3.0.jpg', group: 'deep' },
  { id: 'ds-4-4_5', name: 'DS 4-4.5', depth: '4.5mm', frequency: '4 MHz', image: '/images/lifting/ulthera/transducers/ds-4-4.5.jpg', group: 'deep' },
  { id: 'ds-7-4_5', name: 'DS 7-4.5', depth: '4.5mm', frequency: '7 MHz', image: '/images/lifting/ulthera/transducers/ds-7-4.5.jpg', group: 'deep' },
] as const;

/** 트랜스듀서의 깊이가 모형의 몇 번째 자리인가 */
export const stopOf = (depth: string) => STOPS.findIndex((stop) => `${stop.mm.toFixed(1)}mm` === depth);

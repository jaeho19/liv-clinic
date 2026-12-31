import { describe, expect, it } from 'vitest';
import { stillReason, type SupportProbe } from '../support';

const good: SupportProbe = { connection: { effectiveType: '4g', saveData: false }, reducedMotion: false };

describe('stillReason', () => {
  it('보통 기기와, 통신 정보를 주지 않는 아이폰은 영상을 튼다', () => {
    expect(stillReason(good)).toBeNull();
    expect(stillReason({ reducedMotion: false })).toBeNull();
  });
  it.each([
    ['reduced_motion', { reducedMotion: true }],
    ['save_data', { connection: { saveData: true, effectiveType: '4g' } }],
    ['slow_network', { connection: { effectiveType: '3g' } }],
  ] as const)('%s 이면 정지 그림을 쓴다', (reason, over) => {
    expect(stillReason({ ...good, ...over })).toBe(reason);
  });
});

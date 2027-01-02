import { describe, expect, test } from 'vitest';
import { getMissingFields, needsReview } from '../taxonomy';

const lead = {
  patient_origin: 'domestic',
  channel_category: null,
  treatment_tags: ['botox'],
  classified_at: null,
};

describe('유입 경로가 빠졌는지 보는 기준 (060)', () => {
  test('예전 행은 유입 경로 칸이 비면 빠진 것이다', () => {
    expect(getMissingFields(lead)).toEqual(['channel']);
    expect(needsReview(lead)).toBe(true);
  });

  test('아직 못 물어본 문의도 빠진 것이다', () => {
    expect(getMissingFields({ ...lead, touch_path: [], path_status: 'not_asked' })).toEqual(['channel']);
  });

  test('본 곳이 적혀 있으면 순서를 몰라도 빠진 것이 아니다', () => {
    expect(getMissingFields({ ...lead, touch_path: ['instagram', 'homepage'], path_status: 'known' })).toEqual([]);
  });

  test('손님이 모른다고 한 문의는 빠진 것이 아니다', () => {
    expect(getMissingFields({ ...lead, touch_path: [], path_status: 'unknown' })).toEqual([]);
    expect(needsReview({ ...lead, path_status: 'unknown' })).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { TREATMENT_PAGES } from '@/lib/treatmentPages';
import { contactTreatmentValue } from '@/lib/contactTreatment';

describe('상담 페이지 주소의 ?treatment= 값', () => {
  it('시술 페이지의 이름을 상담 폼의 선택지로 바꾼다', () => {
    expect(contactTreatmentValue('ulthera')).toBe('lifting-ulthera');
    expect(contactTreatmentValue('botox')).toBe('antiaging-botox');
    expect(contactTreatmentValue('aptos')).toBe('lifting-thread');
    for (const id of ['pigmentation', 'vascular', 'skintone', 'hair-removal']) expect(contactTreatmentValue(id)).toBe('laser');
  });

  it('선택지에 없는 시술은 비워 두고 손님이 고르게 한다', () => {
    expect(TREATMENT_PAGES.filter((p) => !contactTreatmentValue(p.id)).map((p) => p.id)).toEqual(['onda', 'skincare', 'hilowave']);
  });

  it('폼의 값은 그대로 받고, 모르는 값과 빈 값은 버린다', () => {
    expect(contactTreatmentValue('lifting-thermage')).toBe('lifting-thermage');
    expect(contactTreatmentValue('other')).toBe('other');
    for (const bad of [null, '', 'constructor', '<script>', 'ULTHERA ']) expect(contactTreatmentValue(bad)).toBeUndefined();
  });
});

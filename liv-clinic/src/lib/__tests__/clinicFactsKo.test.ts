import { describe, it, expect } from 'vitest';
import { CLINIC_FACTS_KO } from '@/lib/clinicFactsKo';
import { SITE_INFO } from '@/lib/constants';

const all = JSON.stringify(CLINIC_FACTS_KO);

describe('한국어 병원 기본 정보', () => {
  it('꼭 들어가야 하는 사실', () => {
    for (const s of ['리브성형외과', '2025년', SITE_INFO.address.ko, '4번 출구', '성형외과 전문의', SITE_INFO.phone, '김수영', '주차']) {
      expect(all).toContain(s);
    }
  });
  it('다른 병원과 가르는 문장이 있고, 그 병원 이름은 적지 않는다', () => {
    expect(all).toMatch(/다른 (병원|의료기관)/);
    expect(all).not.toMatch(/리브\s?의원|reev/i);
  });
  it('금지 표현과 검수 표식이 없다', () => {
    expect(all).not.toMatch(/최고|1위|유일|보장|검수 필요|답례품/);
  });
  it('구역 6개와 질문 5개', () => {
    expect(CLINIC_FACTS_KO.sections.map((s) => s.id)).toEqual(['basic', 'doctor', 'devices', 'treatments', 'price', 'booking']);
    expect(CLINIC_FACTS_KO.faqs).toHaveLength(5);
  });
  it('주차 안내는 받은 문안 그대로이고 「2시간 무료」는 없다', () => {
    expect(all).toContain('지하 시설물 주차');
    expect(all).toContain('1층 주차장');
    expect(all).not.toContain('2시간 무료');
  });
  it('정식 이름 없이 「리브」만 쓴 곳이 없다', () => {
    expect(all).not.toMatch(/리브(?!성형외과)/);
  });
  it('시술 표는 11줄이고 칸이 비어 있지 않다', () => {
    const table = CLINIC_FACTS_KO.sections.find((s) => s.id === 'treatments')?.table;
    expect(table?.head).toEqual(['시술', '시술 시간', '마취', '회복 기간']);
    expect(table?.body).toHaveLength(11);
    for (const row of table?.body ?? []) {
      expect(row).toHaveLength(4);
      for (const cell of row) expect(cell.trim()).not.toBe('');
    }
  });
  it('줄마다 값이 비어 있지 않다', () => {
    for (const s of CLINIC_FACTS_KO.sections) {
      for (const [label, value] of s.rows ?? []) {
        expect(label.trim()).not.toBe('');
        expect(value.trim()).not.toBe('');
        expect(value).not.toContain('undefined');
      }
    }
  });
});

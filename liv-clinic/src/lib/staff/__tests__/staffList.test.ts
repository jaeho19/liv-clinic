import { describe, it, expect } from 'vitest';
import { activeStaffNames, nurseNames, parseStaffEmail, parseStaffName, STAFF_NAME_MAX } from '../staffList';

const staff = [
  { name: '시험 가', position: '실장', isActive: true },
  { name: '시험 나', position: '간호', isActive: true },
  { name: '시험 다', position: '간호 팀장', isActive: true },
  { name: '시험 라', position: '간호', isActive: false },
  { name: '시험 마', position: '', isActive: true },
];

describe('직원 명단', () => {
  it('비활성 직원은 단추에 나오지 않는다', () => {
    expect(activeStaffNames(staff)).toEqual(['시험 가', '시험 나', '시험 다', '시험 마']);
  });

  it('간호사 단추에는 직책에 간호가 들어간 활성 직원만 나온다', () => {
    expect(nurseNames(staff)).toEqual(['시험 나', '시험 다']);
  });

  it('이름의 앞뒤와 겹친 빈칸을 다듬고, 빈 이름과 너무 긴 이름은 막는다', () => {
    expect(parseStaffName('  시험   가 ')).toEqual({ ok: true, name: '시험 가' });
    expect(parseStaffName('   ').ok).toBe(false);
    expect(parseStaffName(undefined).ok).toBe(false);
    expect(parseStaffName('가'.repeat(STAFF_NAME_MAX)).ok).toBe(true);
    expect(parseStaffName('가'.repeat(STAFF_NAME_MAX + 1)).ok).toBe(false);
  });

  it('빈 이메일은 null 로 둔다', () => {
    expect(parseStaffEmail('')).toBeNull();
    expect(parseStaffEmail(undefined)).toBeNull();
    expect(parseStaffEmail(' a@example.com ')).toBe('a@example.com');
  });
});

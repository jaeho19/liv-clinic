/**
 * 직원 명단 규칙. 명단은 「설정 > 직원 관리」(staff_members) 한 곳에만 있고,
 * 유입 통계의 담당자와 물품 사용 기록의 단추는 모두 이 명단에서 나온다.
 * 기록에는 이름이 글자로 남으므로 직원을 지워도 지난 기록은 바뀌지 않는다.
 */
import type { StaffMember } from '@/types/admin';

/** 직책 칸의 보기. 다른 말을 적어도 된다 */
export const STAFF_POSITION_PRESETS = ['실장', '코디', '마케팅', '간호', '피부관리'] as const;

export const STAFF_NAME_MAX = 30;

type Listed = Pick<StaffMember, 'name' | 'position' | 'isActive'>;

/** 화면에 단추로 보일 이름 (비활성 직원은 뺀다) */
export function activeStaffNames(staff: readonly Listed[]): string[] {
  return Array.from(new Set(staff.filter((s) => s.isActive).map((s) => s.name)));
}

/** 물품 사용 기록의 「간호사」 단추에 보일 이름: 직책에 「간호」가 들어간 직원 */
export function nurseNames(staff: readonly Listed[]): string[] {
  return activeStaffNames(staff.filter((s) => (s.position ?? '').includes('간호')));
}

/** 이름을 다듬는다. 쓸 수 없는 이름이면 직원에게 보일 말을 돌려준다 */
export function parseStaffName(value: unknown): { ok: true; name: string } | { ok: false; message: string } {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!name) return { ok: false, message: '이름을 적어 주세요.' };
  if (name.length > STAFF_NAME_MAX) return { ok: false, message: `이름은 ${STAFF_NAME_MAX}자까지 적을 수 있습니다.` };
  return { ok: true, name };
}

/** 이메일은 적지 않아도 된다. 빈칸은 null 로 저장한다 (빈 글자로 두면 두 번째 직원부터 겹친다고 나온다) */
export function parseStaffEmail(value: unknown): string | null {
  const email = typeof value === 'string' ? value.trim() : '';
  return email || null;
}

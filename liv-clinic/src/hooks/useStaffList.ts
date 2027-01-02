'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { StaffMember } from '@/types/admin';
import { activeStaffNames, nurseNames } from '@/lib/staff/staffList';

const URL = '/api/admin/settings/staff';

export type StaffListStatus = 'loading' | 'ready' | 'error';

/** 「설정 > 직원 관리」의 명단을 읽는다. 여러 화면이 같은 명단을 쓴다 */
export function useStaffList() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [status, setStatus] = useState<StaffListStatus>('loading');

  const load = useCallback(async () => {
    try {
      const res = await fetch(URL);
      if (!res.ok) throw new Error(String(res.status));
      setStaff(await res.json());
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** 이름만으로 직원을 더한다. 잘되면 null, 아니면 화면에 보일 말을 돌려준다 */
  const addStaff = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const res = await fetch(URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          return body?.message ?? '직원을 추가하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.';
        }
        await load();
        return null;
      } catch {
        return '직원을 추가하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.';
      }
    },
    [load]
  );

  const names = useMemo(() => activeStaffNames(staff), [staff]);
  const nurses = useMemo(() => nurseNames(staff), [staff]);
  return { names, nurses, status, addStaff };
}

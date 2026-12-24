import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSession, revalidatePath } = vi.hoisted(() => ({ getSession: vi.fn(), revalidatePath: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('@/lib/supabase-server', () => ({ createServerClient: async () => ({ auth: { getSession } }) }));

import { POST } from '../route';

describe('POST /api/admin/events/revalidate', () => {
  beforeEach(() => { getSession.mockReset(); revalidatePath.mockReset(); });

  it('로그인한 관리자가 부르면 이벤트 상세와 포스터 페이지의 저장본을 비운다', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
    expect((await POST()).status).toBe(200);
    expect(revalidatePath.mock.calls).toEqual([
      ['/[locale]/events/[eventId]', 'page'],
      ['/(viewer)/[locale]/events/[eventId]/poster', 'page'],
    ]);
  });

  it('로그인하지 않았으면 401이고 아무것도 비우지 않는다', async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    expect((await POST()).status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

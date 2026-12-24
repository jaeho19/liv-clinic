import { describe, expect, it, vi } from 'vitest';
import { refreshPublicEventPages } from '../refreshPublicEventPages';

describe('이벤트 저장 뒤 공개 페이지 새로 고침', () => {
  it('관리자 새로 고침 주소를 한 번 부른다', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 200 }));
    await refreshPublicEventPages(fetchImpl);
    expect(fetchImpl.mock.calls).toEqual([['/api/admin/events/revalidate', { method: 'POST' }]]);
  });

  it('실패해도 저장을 막지 않는다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await expect(refreshPublicEventPages(vi.fn(async () => { throw new Error('offline'); }))).resolves.toBeUndefined();
    await expect(refreshPublicEventPages(vi.fn(async () => new Response('{}', { status: 500 })))).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

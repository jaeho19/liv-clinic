/**
 * 이벤트 상세와 포스터 페이지는 결과를 저장해 두고 내보낸다(ISR).
 * DB 를 읽지 못한 순간을 "없는 이벤트"로 저장하면 멀쩡한 이벤트가 검색 제외(noindex) 화면으로 남는다.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

const { maybeSingle, eq, list } = vi.hoisted(() => ({ maybeSingle: vi.fn(), eq: vi.fn(), list: vi.fn() }));
vi.mock('@supabase/supabase-js', () => {
  const query = {
    select: () => query,
    eq: (...args: unknown[]) => { eq(...args); return query; },
    order: () => query,
    maybeSingle,
    then: (resolve: (value: unknown) => void, reject: (reason: unknown) => void) => list().then(resolve, reject),
  };
  return { createClient: () => ({ from: () => query }) };
});

import { getPublishedEventRow, getPublishedEventRows } from '@/lib/eventsServer';

describe('발행된 이벤트 읽기', () => {
  afterEach(() => { maybeSingle.mockReset(); eq.mockReset(); });

  it('한글 주소를 풀어서 찾는다', async () => {
    maybeSingle.mockResolvedValue({ data: { slug: '6월-프로모션' }, error: null });
    expect(await getPublishedEventRow(encodeURIComponent('6월-프로모션'))).toEqual({ slug: '6월-프로모션' });
    expect(eq).toHaveBeenCalledWith('slug', '6월-프로모션');
    expect(eq).toHaveBeenCalledWith('is_published', true);
  });

  it('없는 이벤트는 null', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getPublishedEventRow('no-such-event')).toBeNull();
  });

  it('DB 를 읽지 못하면 없는 이벤트로 치지 않고 오류를 낸다', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: 'timeout' } });
    await expect(getPublishedEventRow('2026-12-promotion')).rejects.toThrow('timeout');
  });
});

describe('발행된 이벤트 목록', () => {
  afterEach(() => { list.mockReset(); eq.mockReset(); });

  it('발행된 것만 읽는다', async () => {
    list.mockResolvedValue({ data: [{ slug: 'a' }], error: null });
    expect(await getPublishedEventRows()).toEqual([{ slug: 'a' }]);
    expect(eq).toHaveBeenCalledWith('is_published', true);
  });

  it('DB 를 읽지 못하면 빈 목록으로 치지 않고 오류를 낸다', async () => {
    list.mockResolvedValue({ data: null, error: { message: 'timeout' } });
    await expect(getPublishedEventRows()).rejects.toThrow('timeout');
  });
});

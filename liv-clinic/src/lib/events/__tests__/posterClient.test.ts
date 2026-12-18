import { describe, it, expect, vi } from 'vitest';
import { POSTER_IMAGE_MAX, posterImageUrls, readPostersForEvent, shouldAutoReadPosters } from '../posterClient';

// 관리자 이벤트 화면: 포스터 여러 장을 차례로 읽혀 한 표로 합친다 (스펙 2026-12-18 §11)

const A = 'https://proj.supabase.co/storage/v1/object/public/events/x/a.webp';
const B = 'https://proj.supabase.co/storage/v1/object/public/events/x/b.webp';
const C = 'https://proj.supabase.co/storage/v1/object/public/events/x/c.webp';
const input = (labelKo: string, amount: number) => ({ labelKo, amount, unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: null });
const json = (body: unknown, status = 200) => ({ ok: status === 200, status, json: async () => body }) as Response;

describe('posterImageUrls · shouldAutoReadPosters', () => {
  it('한국어 대표 포스터와 갤러리 그림을 겹치지 않게 모은다', () => {
    expect(posterImageUrls({ poster_image: A, gallery_images: [B, A, '', C] })).toEqual([A, B, C]);
    expect(posterImageUrls({ poster_image: null, gallery_images: [] })).toEqual([]);
  });

  it('자동으로 읽는 때: 가격 줄이 비어 있고, 그림이 있고, 새 이벤트이거나 그림이 바뀌었을 때만', () => {
    const base = { isNew: false, rowCount: 0, urls: [A, B], initialUrls: [A] };
    expect(shouldAutoReadPosters(base)).toBe(true);
    expect(shouldAutoReadPosters({ ...base, isNew: true, initialUrls: [] })).toBe(true);
    // 그림이 그대로면 읽지 않는다 — 오래된 이벤트를 다른 일로 저장했을 때 옛 포스터의 금액이 저절로 들어가지 않게
    expect(shouldAutoReadPosters({ ...base, initialUrls: [A, B] })).toBe(false);
    // 직원이 넣어 둔 줄이 있으면 건드리지 않는다
    expect(shouldAutoReadPosters({ ...base, rowCount: 3 })).toBe(false);
    expect(shouldAutoReadPosters({ ...base, urls: [] })).toBe(false);
  });
});

describe('readPostersForEvent', () => {
  it('그림마다 읽기 주소를 부르고, 그림 순서대로 합친다. 다른 그림에 또 나온 줄은 한 번만', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const { imageUrl } = JSON.parse(String(init?.body)) as { imageUrl: string };
      if (imageUrl === A) return json({ ok: true, vat: 'excluded', rows: [input('[리프팅] 울쎄라 300샷', 1_000_000)], skipped: [] });
      return json({ ok: true, vat: 'excluded', rows: [input('울쎄라 300샷', 1_000_000), input('주름보톡스 3부위', 150_000)], skipped: [{ label: '흐린 줄', detail: '두 번 읽은 결과가 다릅니다 (50,000원)' }] });
    });
    const out = await readPostersForEvent('ev-1', [A, B], fetchImpl as never);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[0][0]).toBe('/api/admin/events/ev-1/price-rows/from-poster');
    expect(out).toEqual({
      rows: [input('[리프팅] 울쎄라 300샷', 1_000_000), input('주름보톡스 3부위', 150_000)],
      skipped: [{ label: '흐린 줄', detail: '두 번 읽은 결과가 다릅니다 (50,000원)' }],
      readImages: 2,
      failedImages: 0,
      ignoredImages: 0,
      vatIncluded: false,
    });
  });

  it('읽지 못한 그림은 세어 알리고 나머지는 그대로 받는다. 부가세 포함이라고 적힌 그림이 있으면 알린다', async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const { imageUrl } = JSON.parse(String(init?.body)) as { imageUrl: string };
      if (imageUrl === A) return json({ ok: false, error: 'read_failed' }, 502);
      if (imageUrl === B) throw new Error('network');
      return json({ ok: true, vat: 'included', rows: [input('주름보톡스 3부위', 165_000)], skipped: [] });
    });
    const out = await readPostersForEvent('ev-1', [A, B, C], fetchImpl as never);
    expect(out.failedImages).toBe(2);
    expect(out.rows).toHaveLength(1);
    expect(out.vatIncluded).toBe(true);
  });

  it(`그림은 ${POSTER_IMAGE_MAX}장까지만 읽고 나머지 수를 알린다`, async () => {
    const urls = Array.from({ length: POSTER_IMAGE_MAX + 3 }, (_, i) => `${A}?${i}`);
    const fetchImpl = vi.fn(async () => json({ ok: true, vat: 'unknown', rows: [], skipped: [] }));
    const out = await readPostersForEvent('ev-1', urls, fetchImpl as never);
    expect(fetchImpl).toHaveBeenCalledTimes(POSTER_IMAGE_MAX);
    expect(out).toMatchObject({ readImages: POSTER_IMAGE_MAX, ignoredImages: 3, rows: [] });
  });
});

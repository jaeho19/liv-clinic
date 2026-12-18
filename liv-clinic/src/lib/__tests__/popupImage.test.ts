/**
 * 팝업 이미지를 CSS 배경으로 그릴 때 쓰는 크기 계산과 원본 크기 읽기.
 *
 * 팝업을 <img> 로 그리면 구글이 그 그림을 페이지의 이미지로 색인해 검색 결과 썸네일로 쓴다
 * (2026-12-18: 스킨보톡스 칼럼 썸네일이 「12월 진료일정」 팝업). 배경으로 그리면 그림 자체의 크기를
 * 브라우저가 알려 주지 않으므로, 예전 <img> 가 잡던 상자를 여기서 그대로 계산한다.
 */
import { describe, it, expect } from 'vitest';
import { popupImageBoxStyle, loadImageSize, popupImagesToLoad, isPopupCardReady } from '../popupImage';

describe('popupImageBoxStyle', () => {
  const style = popupImageBoxStyle({
    src: 'https://example.supabase.co/storage/v1/object/public/popups/new/a.webp',
    natural: { width: 1200, height: 1600 },
    cardMaxWidth: 480,
  });

  it('그림을 배경으로 넣는다', () => {
    expect(style.backgroundImage).toBe(
      'url("https://example.supabase.co/storage/v1/object/public/popups/new/a.webp")',
    );
    expect(style.backgroundRepeat).toBe('no-repeat');
    expect(style.backgroundSize).toBe('100% 100%');
  });

  it('원본 비율을 지킨다', () => {
    expect(style.aspectRatio).toBe('1200 / 1600');
  });

  it('카드 최대 폭 · 화면 폭 88% · 화면 높이(85dvh - 아래 44px 바) · 원본 폭 가운데 가장 작은 폭을 쓴다', () => {
    expect(style.width).toBe('min(480px, 88vw, calc((85dvh - 44px) * 1200 / 1600), 1200px)');
  });

  it('주소에 따옴표나 역슬래시가 있어도 CSS 문자열을 깨지 않는다', () => {
    const tricky = popupImageBoxStyle({
      src: 'https://example.com/a"b\\c.webp',
      natural: { width: 1000, height: 1250 },
      cardMaxWidth: 400,
    });
    expect(tricky.backgroundImage).toBe('url("https://example.com/a\\"b\\\\c.webp")');
  });
});

describe('loadImageSize', () => {
  type FakeImage = {
    onload: null | (() => void);
    onerror: null | (() => void);
    src: string;
    naturalWidth: number;
    naturalHeight: number;
  };
  const fakeImage = (): FakeImage => ({ onload: null, onerror: null, src: '', naturalWidth: 0, naturalHeight: 0 });

  it('그림이 로드되면 원본 크기를 돌려준다', async () => {
    const img = fakeImage();
    const pending = loadImageSize('https://example.com/a.webp', () => img as unknown as HTMLImageElement);
    expect(img.src).toBe('https://example.com/a.webp');
    img.naturalWidth = 1000;
    img.naturalHeight = 1333;
    img.onload?.();
    await expect(pending).resolves.toEqual({ width: 1000, height: 1333 });
  });

  it('로드에 실패하면 null 을 돌려준다(팝업이 멈추지 않게)', async () => {
    const img = fakeImage();
    const pending = loadImageSize('https://example.com/missing.webp', () => img as unknown as HTMLImageElement);
    img.onerror?.();
    await expect(pending).resolves.toBeNull();
  });

  it('크기가 0 인 그림은 null 로 본다(0 으로 나누는 비율을 만들지 않는다)', async () => {
    const img = fakeImage();
    const pending = loadImageSize('https://example.com/empty.webp', () => img as unknown as HTMLImageElement);
    img.onload?.();
    await expect(pending).resolves.toBeNull();
  });
});

describe('popupImagesToLoad', () => {
  const A = 'https://example.com/a.webp';
  const B = 'https://example.com/b.webp';
  const size = { width: 1200, height: 1600 };

  it('지금 장을 아직 못 읽었으면 지금 장만 읽는다(다음 장과 회선을 나누지 않는다)', () => {
    expect(popupImagesToLoad({ current: A, next: B, sizes: {} })).toEqual([A]);
  });

  it('지금 장을 읽었으면 다음 장을 미리 읽는다', () => {
    expect(popupImagesToLoad({ current: A, next: B, sizes: { [A]: size } })).toEqual([B]);
  });

  it('읽지 못한 장(null)은 다시 읽지 않고 다음 장으로 넘어간다', () => {
    expect(popupImagesToLoad({ current: A, next: B, sizes: { [A]: null } })).toEqual([B]);
  });

  it('둘 다 읽었으면 더 읽지 않는다', () => {
    expect(popupImagesToLoad({ current: A, next: B, sizes: { [A]: size, [B]: size } })).toEqual([]);
  });

  it('팝업이 한 장뿐이면(다음 장 = 지금 장) 한 번만 읽는다', () => {
    expect(popupImagesToLoad({ current: A, next: A, sizes: {} })).toEqual([A]);
    expect(popupImagesToLoad({ current: A, next: A, sizes: { [A]: size } })).toEqual([]);
  });
});

describe('isPopupCardReady', () => {
  const A = 'https://example.com/a.webp';
  const B = 'https://example.com/b.webp';
  const size = { width: 1200, height: 1600 };

  it('첫 그림을 읽기 전에는 카드를 그리지 않는다(아래 바만 먼저 뜨지 않게)', () => {
    expect(isPopupCardReady({ current: A, sizes: {} })).toBe(false);
  });

  it('첫 그림을 읽으면 그린다', () => {
    expect(isPopupCardReady({ current: A, sizes: { [A]: size } })).toBe(true);
  });

  it('첫 그림을 읽지 못해도 그린다(닫기 단추는 있어야 한다)', () => {
    expect(isPopupCardReady({ current: A, sizes: { [A]: null } })).toBe(true);
  });

  it('이미 떠 있는 카드는 다음 장을 읽는 동안 사라지지 않는다', () => {
    expect(isPopupCardReady({ current: B, sizes: { [A]: size } })).toBe(true);
  });

  it('그림이 없는 팝업은 바로 그린다', () => {
    expect(isPopupCardReady({ current: null, sizes: {} })).toBe(true);
  });
});

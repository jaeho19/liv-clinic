/**
 * 팝업 이미지를 CSS 배경으로 그릴 때 쓰는 크기 계산과 원본 크기 읽기.
 *
 * 팝업을 <img> 로 그리면 구글이 그 그림을 페이지의 이미지로 색인해 검색 결과 썸네일로 쓴다
 * (2026-12-18: 스킨보톡스 칼럼 썸네일이 「12월 진료일정」 팝업). 배경으로 그리면 그림 자체의 크기를
 * 브라우저가 알려 주지 않으므로, 예전 <img> 가 잡던 상자를 여기서 그대로 계산한다.
 */
import { describe, it, expect } from 'vitest';
import { popupImageBoxStyle, loadImageSize } from '../popupImage';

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

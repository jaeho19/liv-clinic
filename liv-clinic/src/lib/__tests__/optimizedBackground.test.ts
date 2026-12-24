import { describe, expect, it } from 'vitest';
import { optimizedImageUrl } from '../optimizedImageUrl';

describe('optimizedImageUrl — CSS 배경 그림도 화면 크기에 맞춘 압축본으로', () => {
  it('next/image 가 쓰는 주소를 만든다', () => {
    expect(optimizedImageUrl('/images/equipment/shurink.png', 640)).toBe(
      '/_next/image?url=%2Fimages%2Fequipment%2Fshurink.png&w=640&q=75'
    );
  });

  it('허용된 폭 가운데 요청한 폭보다 크거나 같은 가장 작은 것을 고른다', () => {
    expect(optimizedImageUrl('/images/a.jpg', 700)).toContain('&w=750&');
    expect(optimizedImageUrl('/images/a.jpg', 384)).toContain('&w=384&');
  });

  it('다른 사이트의 그림(유튜브 표지 등)은 그대로 둔다 — 우리 전송량이 아니다', () => {
    const url = 'https://img.youtube.com/vi/x/maxresdefault.jpg';
    expect(optimizedImageUrl(url, 640)).toBe(url);
  });
});

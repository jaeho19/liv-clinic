import { getImageProps } from 'next/image';

/**
 * CSS 배경으로 그리는 그림의 압축본 주소. next/image 와 같은 압축(webp · avif, 폭 맞춤)을 배경에도 쓴다.
 *
 * 배경을 <img> 나 next/image 로 바꾸지 않는 이유: 구글은 <img> 를 그 페이지의 그림으로 색인한다.
 * 배경이던 것을 <img> 로 바꾸면 검색 썸네일이 달라질 수 있다(@/lib/popupImage 머리말의 2026-12-18 사례).
 *
 * @param width 화면에 그려지는 폭의 두 배(선명한 화면 기준). 허용된 폭 가운데 이보다 크거나 같은 것으로 맞춰진다.
 */
export function optimizedImageUrl(src: string, width: number): string {
  if (!src.startsWith('/')) return src; // 유튜브 표지처럼 다른 사이트의 그림은 우리 전송량이 아니다
  const { props } = getImageProps({ src, alt: '', width, height: width });
  // srcSet = "<폭 width 주소> 1x, <폭 2*width 주소> 2x" — 앞의 것이 요청한 폭이다
  return props.srcSet?.split(' ')[0] ?? props.src;
}

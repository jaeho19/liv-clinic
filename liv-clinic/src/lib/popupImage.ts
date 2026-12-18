import type { CSSProperties } from 'react';

/**
 * 팝업 그림을 CSS 배경으로 그리기 위한 도구.
 *
 * 팝업은 모든 페이지 위에 뜬다. <img> 로 그리면 구글이 그 그림을 "이 페이지의 이미지"로 색인해
 * 칼럼·시술 페이지의 검색 썸네일이 그달 팝업(진료일정·프로모션)으로 바뀐다(2026-12-18 확인).
 * 구글은 CSS 배경 이미지를 색인하지 않으므로 배경으로 그린다 — 방문자가 보는 화면은 같다.
 */

export interface ImageSize {
  width: number;
  height: number;
}

/** 팝업 아래 「오늘 하루 보지 않기 / 닫기」 바 높이(px). */
const ACTIONS_BAR_PX = 44;

/**
 * 예전 <img>(width:auto · max-width:100% · max-height:calc(85dvh - 44px))가 잡던 상자와 같은 상자.
 * 배경 그림은 상자 크기를 정해 주지 않으므로 원본 크기로 비율과 폭을 직접 적는다.
 * 폭 = 카드 최대 폭 · 화면 폭의 88% · 화면 높이에 맞춘 폭 · 원본 폭 가운데 가장 작은 값.
 */
export function popupImageBoxStyle({
  src,
  natural,
  cardMaxWidth,
}: {
  src: string;
  natural: ImageSize;
  cardMaxWidth: number;
}): CSSProperties {
  const { width, height } = natural;
  return {
    aspectRatio: `${width} / ${height}`,
    width: `min(${cardMaxWidth}px, 88vw, calc((85dvh - ${ACTIONS_BAR_PX}px) * ${width} / ${height}), ${width}px)`,
    // JSON.stringify 가 따옴표와 역슬래시를 CSS 문자열에서도 통하는 꼴(\" · \\)로 바꿔 준다.
    backgroundImage: `url(${JSON.stringify(src)})`,
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
  };
}

/**
 * 그림의 원본 크기를 읽는다. 화면에 붙이지 않는 Image 객체로 받으므로 문서에는 <img> 가 생기지 않는다.
 * 실패하거나 크기가 0 이면 null — 부르는 쪽은 그 장을 비워 두고 넘어간다.
 */
export function loadImageSize(
  src: string,
  createImage: () => HTMLImageElement = () => new window.Image(),
): Promise<ImageSize | null> {
  return new Promise((resolve) => {
    const image = createImage();
    image.onload = () => {
      const { naturalWidth: width, naturalHeight: height } = image;
      resolve(width > 0 && height > 0 ? { width, height } : null);
    };
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

type KnownSizes = Record<string, ImageSize | null>;

/**
 * 지금 읽기 시작할 그림 주소. 지금 장을 먼저 읽고, 그 뒤에 다음 장을 미리 읽어 둔다 —
 * 슬라이드가 넘어갈 때 그림을 기다리느라 카드가 비어 보이지 않게 한다.
 * 읽지 못한 장(null)도 "읽은 것"으로 쳐서 되풀이해 받지 않는다.
 */
export function popupImagesToLoad({
  current,
  next,
  sizes,
}: {
  current?: string | null;
  next?: string | null;
  sizes: KnownSizes;
}): string[] {
  if (current && !(current in sizes)) return [current];
  if (next && !(next in sizes)) return [next];
  return [];
}

/**
 * 팝업 카드를 그려도 되는가. 첫 그림을 읽기 전에는 그리지 않는다 — 그림 없이 아래
 * 「오늘 하루 보지 않기 / 닫기」 바만 먼저 뜨는 깜빡임을 막는다(<img> 일 때는 없던 일).
 * 한 번 뜬 카드는 다음 장을 읽는 동안에도 그대로 둔다. 그림이 없는 팝업은 바로 그린다.
 */
export function isPopupCardReady({ current, sizes }: { current?: string | null; sizes: KnownSizes }): boolean {
  return !current || Object.keys(sizes).length > 0;
}

import { popupImageBoxStyle, type ImageSize } from '@/lib/popupImage';

/**
 * 팝업 한 장. <img> 대신 배경 그림으로 그린다 — 이유는 `@/lib/popupImage` 머리말.
 * 화면 낭독기에는 예전 alt 와 같은 제목이 붙은 그림으로 읽힌다.
 */
export default function PopupImage({
  src,
  title,
  natural,
  cardMaxWidth,
}: {
  src: string;
  title: string;
  natural: ImageSize;
  cardMaxWidth: number;
}) {
  return (
    <div
      role="img"
      aria-label={title}
      className="mx-auto"
      style={popupImageBoxStyle({ src, natural, cardMaxWidth })}
    />
  );
}

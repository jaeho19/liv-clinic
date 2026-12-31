/**
 * 요소가 화면 가까이 왔을 때 한 번만 알린다. 돌려주는 함수는 지켜보기를 멈춘다.
 *
 * 한참 내려가야 보이는 것(홈 맨 아래의 지도, 원장 소개의 배경 사진)을 페이지를 열자마자 받으면 첫 화면이 그만큼 늦어진다.
 * 2026-12-31 측정에서 홈은 스크롤 없이 3.0MB 를 받았고 그 가운데 지도가 약 0.75MB, 원장 소개의 배경 사진 넷이 약 0.25MB 였다.
 * CSS 배경과 스크립트는 <img loading="lazy"> 와 달리 브라우저가 알아서 미뤄 주지 않는다.
 * 화면 높이의 한두 배 앞에서 받기 시작하면 방문자가 닿을 때는 이미 그려져 있다.
 * IntersectionObserver 가 없는 브라우저에서는 바로 알린다.
 */
export const NEAR_VIEWPORT_MARGIN = '1200px 0px';

export function watchNearViewport(element: Element, onNear: () => void, rootMargin = NEAR_VIEWPORT_MARGIN): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onNear();
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        onNear();
      }
    },
    { rootMargin },
  );
  observer.observe(element);
  return () => observer.disconnect();
}

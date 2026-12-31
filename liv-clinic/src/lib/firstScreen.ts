/** 첫 화면을 거의 지났는지 본다. 홈 첫 화면에서는 떠 있는 연락 버튼과 채팅 말풍선을 미뤄 둔다. */

export function subscribeScroll(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

export const isPastFirstScreen = (): boolean => window.scrollY > window.innerHeight * 0.7;

/** 얼굴 지도는 PC에서 화면 여섯 개 길이다. 부위 글을 읽는 동안에는 아직 첫 화면으로 친다. */
const isPastOpening = (): boolean => {
  const rect = window.document?.getElementById('face-map')?.getBoundingClientRect();
  // 페이지가 도착하는 중에는 숨어 있어 높이가 0이다
  if (!rect?.height) return isPastFirstScreen();
  return rect.bottom < window.innerHeight * 0.3;
};

/** 첫 화면을 지나면 한 번만 부른다. 이미 지났으면 바로 부른다. 돌려주는 함수로 기다리기를 그만둔다. */
export function whenPastFirstScreen(callback: () => void): () => void {
  if (isPastOpening()) {
    callback();
    return () => {};
  }
  const stop = subscribeScroll(() => {
    if (!isPastOpening()) return;
    stop();
    callback();
  });
  return stop;
}

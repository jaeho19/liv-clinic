/**
 * 방문자가 페이지를 처음 만졌을 때(누르기, 터치, 휠, 키 입력) 한 번만 알린다. 돌려주는 함수는 듣기를 멈춘다.
 *
 * 저절로 뜨는 팝업을 이 뒤로 미루는 데 쓴다(ClientSideWidgets). 페이지를 열자마자 팝업을 불러오면
 *   1. 느린 회선에서는 본문이 뜬 지 몇 초 뒤에 팝업이 덮여, 브라우저가 재는 「가장 큰 화면 요소가 뜬 시각(LCP)」이
 *      본문이 아니라 팝업 그림으로 잡힌다(느린 4G 기준 시술 페이지 2초대 → 7~9초, 2026-12-31 측정).
 *   2. 화면을 만지지 않는 검색 로봇에게도 팝업이 본문을 가린 모습으로 보인다.
 * 브라우저는 첫 조작이 있으면 LCP 재기를 멈추므로, 그 뒤에 뜨는 팝업은 값에 들어가지 않는다.
 *
 * scroll 은 듣지 않는다. 주소의 #위치나 뒤로 가기 때 브라우저가 스스로 굴리는 것도 scroll 로 오는데 그것은 조작이 아니다.
 * 손으로 굴리는 것은 터치·휠·키 입력으로 먼저 온다. mousemove 도 듣지 않는다(브라우저가 조작으로 치지 않는다).
 */
export const FIRST_INTERACTION_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;

type Listenable = Pick<Window, 'addEventListener' | 'removeEventListener'>;

const LISTENER_OPTIONS = { passive: true, capture: true } as const;

export function onFirstInteraction(callback: () => void, target: Listenable = window): () => void {
  let done = false;
  const stop = () => {
    for (const type of FIRST_INTERACTION_EVENTS) target.removeEventListener(type, fire, LISTENER_OPTIONS);
  };
  function fire() {
    if (done) return;
    done = true;
    stop();
    callback();
  }
  for (const type of FIRST_INTERACTION_EVENTS) target.addEventListener(type, fire, LISTENER_OPTIONS);
  return stop;
}

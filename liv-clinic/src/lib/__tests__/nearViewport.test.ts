/**
 * 한참 내려가야 보이는 지도와 배경 사진은 화면 가까이 왔을 때 받는다(2026-12-31).
 * 그 전에는 홈을 열자마자 지도 약 0.75MB 와 배경 사진 약 0.25MB 를 받았다.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { NEAR_VIEWPORT_MARGIN, watchNearViewport } from '../nearViewport';

type Callback = (entries: { isIntersecting: boolean }[]) => void;

function stubObserver() {
  const state = {
    callback: null as Callback | null,
    options: undefined as IntersectionObserverInit | undefined,
    observed: 0,
    disconnected: 0,
  };
  class FakeObserver {
    constructor(callback: Callback, options?: IntersectionObserverInit) {
      state.callback = callback;
      state.options = options;
    }
    observe() {
      state.observed += 1;
    }
    disconnect() {
      state.disconnected += 1;
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  return state;
}

const element = {} as Element;

describe('watchNearViewport', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('멀리 있을 때는 알리지 않는다', () => {
    const state = stubObserver();
    const onNear = vi.fn();
    watchNearViewport(element, onNear);
    state.callback!([{ isIntersecting: false }]);
    expect(state.observed).toBe(1);
    expect(onNear).not.toHaveBeenCalled();
  });

  it('가까이 오면 한 번 알리고 지켜보기를 멈춘다', () => {
    const state = stubObserver();
    const onNear = vi.fn();
    watchNearViewport(element, onNear);
    state.callback!([{ isIntersecting: true }]);
    expect(onNear).toHaveBeenCalledTimes(1);
    expect(state.disconnected).toBe(1);
  });

  it('화면보다 넉넉히 앞에서 받기 시작한다', () => {
    const state = stubObserver();
    watchNearViewport(element, () => {});
    expect(state.options?.rootMargin).toBe(NEAR_VIEWPORT_MARGIN);
    expect(NEAR_VIEWPORT_MARGIN).toBe('1200px 0px');
  });

  it('돌려준 함수를 부르면 지켜보기를 멈춘다', () => {
    const state = stubObserver();
    watchNearViewport(element, () => {})();
    expect(state.disconnected).toBe(1);
  });

  it('IntersectionObserver 가 없는 브라우저에서는 바로 알린다', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const onNear = vi.fn();
    watchNearViewport(element, onNear);
    expect(onNear).toHaveBeenCalledTimes(1);
  });
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenPastFirstScreen } from '../firstScreen';

function fakeWindow(scrollY: number) {
  const target = new EventTarget();
  const win = Object.assign(target, { scrollY, innerHeight: 1000 });
  vi.stubGlobal('window', win);
  return (y: number) => {
    win.scrollY = y;
    win.dispatchEvent(new Event('scroll'));
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('첫 화면을 지난 뒤에 부르기', () => {
  it('지날 때까지 기다렸다가 한 번만 부른다', () => {
    const scroll = fakeWindow(0);
    const callback = vi.fn();
    whenPastFirstScreen(callback);
    scroll(600);
    expect(callback).not.toHaveBeenCalled();
    scroll(720);
    scroll(0);
    scroll(900);
    expect(callback).toHaveBeenCalledTimes(1);
  });
  const withFaceMap = (rect: () => { height: number; bottom: number }) =>
    Object.assign(window, {
      document: { getElementById: (id: string) => (id === 'face-map' ? { getBoundingClientRect: rect } : null) },
    });
  it('얼굴 지도가 있으면 그 화면이 거의 지나간 뒤에 부른다', () => {
    const scroll = fakeWindow(0);
    withFaceMap(() => ({ height: 5900, bottom: 6000 - window.scrollY }));
    const callback = vi.fn();
    whenPastFirstScreen(callback);
    scroll(4000);
    expect(callback).not.toHaveBeenCalled();
    scroll(5800);
    expect(callback).toHaveBeenCalledTimes(1);
  });
  it('페이지가 도착하는 중이라 얼굴 지도가 아직 안 그려졌으면 기다린다', () => {
    fakeWindow(0);
    withFaceMap(() => ({ height: 0, bottom: 0 }));
    const callback = vi.fn();
    whenPastFirstScreen(callback);
    expect(callback).not.toHaveBeenCalled();
  });
  it('이미 지났으면 바로 부르고, 그만두면 부르지 않는다', () => {
    const callback = vi.fn();
    fakeWindow(800);
    whenPastFirstScreen(callback);
    expect(callback).toHaveBeenCalledTimes(1);
    const scroll = fakeWindow(0);
    whenPastFirstScreen(callback)();
    scroll(900);
    expect(callback).toHaveBeenCalledTimes(1);
  });
});

describe('페이지 전환 효과', () => {
  it('완전히 투명한 상태에서 시작하지 않는다(LCP 가 늦게 잡힌다)', () => {
    const css = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8');
    const name = /\.page-enter \{\s*animation: (\w+)/.exec(css)![1];
    const from = new RegExp(`@keyframes ${name} \\{\\s*from \\{\\s*opacity: ([\\d.]+)`).exec(css)![1];
    expect(Number(from)).toBeGreaterThan(0);
  });
});

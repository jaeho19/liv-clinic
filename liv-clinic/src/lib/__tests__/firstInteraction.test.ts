/**
 * 저절로 뜨는 팝업은 방문자가 화면을 처음 만진 뒤에 불러온다(2026-12-31).
 * 그 전에 띄우면 느린 회선에서 팝업 그림이 「가장 큰 화면 요소」로 잡혀 첫 화면 표시 시간이 7~9초로 계산됐다.
 */
import { describe, it, expect, vi } from 'vitest';
import { FIRST_INTERACTION_EVENTS, onFirstInteraction } from '../firstInteraction';

function fakeTarget() {
  const listeners = new Map<string, Set<() => void>>();
  const options: unknown[] = [];
  return {
    options,
    addEventListener: vi.fn((type: string, listener: () => void, option?: unknown) => {
      options.push(option);
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: () => void) => {
      listeners.get(type)?.delete(listener);
    }),
    emit(type: string) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener();
    },
    count: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
  };
}

type Target = Parameters<typeof onFirstInteraction>[1];

describe('onFirstInteraction', () => {
  it('아무것도 만지지 않으면 알리지 않는다', () => {
    const target = fakeTarget();
    const callback = vi.fn();
    onFirstInteraction(callback, target as unknown as Target);
    expect(callback).not.toHaveBeenCalled();
    expect(target.count()).toBe(FIRST_INTERACTION_EVENTS.length);
  });

  it.each(FIRST_INTERACTION_EVENTS)('%s 가 오면 알린다', (type) => {
    const target = fakeTarget();
    const callback = vi.fn();
    onFirstInteraction(callback, target as unknown as Target);
    target.emit(type);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('한 번만 알리고 듣기를 멈춘다', () => {
    const target = fakeTarget();
    const callback = vi.fn();
    onFirstInteraction(callback, target as unknown as Target);
    target.emit('touchstart');
    target.emit('pointerdown');
    target.emit('keydown');
    expect(callback).toHaveBeenCalledTimes(1);
    expect(target.count()).toBe(0);
  });

  it('돌려준 함수를 부르면 그 뒤로는 알리지 않는다', () => {
    const target = fakeTarget();
    const callback = vi.fn();
    onFirstInteraction(callback, target as unknown as Target)();
    target.emit('wheel');
    expect(callback).not.toHaveBeenCalled();
  });

  it('브라우저가 스스로 굴리는 scroll 과 마우스 움직임은 조작으로 치지 않는다', () => {
    expect(FIRST_INTERACTION_EVENTS).not.toContain('scroll');
    expect(FIRST_INTERACTION_EVENTS).not.toContain('mousemove');
  });

  it('굴리기를 막지 않도록 passive 로 듣는다', () => {
    const target = fakeTarget();
    onFirstInteraction(() => {}, target as unknown as Target);
    expect(target.options).toHaveLength(FIRST_INTERACTION_EVENTS.length);
    for (const option of target.options) expect(option).toMatchObject({ passive: true });
  });
});

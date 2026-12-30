'use client';

import { useEffect, useState } from 'react';

type Mode = 'tour' | 'row' | 'still';

/** 다음 장면. 한 줄을 고른 동안에는 그 줄의 장면끼리만 돈다. */
const following = (rows: readonly number[], frame: number, mode: Mode) => {
  const next = (frame + 1) % rows.length;
  if (mode === 'tour') return next;
  return rows[next] === rows[frame] ? next : rows.indexOf(rows[frame]);
};

/**
 * 그림의 장면 넘기기. 화면에 보이는 동안 장면을 차례로 돌고, 목록에서 한 줄을 고르면 거기에 머문다.
 * 화면 밖에서는 쉬고, 움직임 줄이기를 켠 기기와 멈춤 단추를 누른 뒤에는 움직이지 않는다.
 *
 * rows: 장면마다 목록의 몇 번째 줄인가. dwell: 장면마다 머무는 시간(ms).
 * rest: 움직이지 않을 때 보여 줄 장면 — 그림 한 장으로 가장 많이 알려 주는 것.
 */
export function useFigureTour(rows: readonly number[], dwell: readonly number[], rest: number) {
  const [el, attach] = useState<HTMLElement | null>(null);
  const [step, setStep] = useState({ frame: rest, previous: rest, turn: 0, reached: rows.length - 1, mode: 'tour' as Mode });
  const [view, setView] = useState<'none' | 'out' | 'in'>('none');
  const { frame, mode } = step;
  const motion = view === 'none' || mode === 'still' ? 'off' : view === 'in' ? 'on' : 'hold';

  useEffect(() => {
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let first = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // 아직 내려가 보지 않은 그림만 첫 장면으로 돌려놓는다. 이미 보이는 그림이 갑자기 바뀌면 안 된다.
        if (first && !entry.isIntersecting && entry.boundingClientRect.top > 0) setStep((s) => ({ ...s, frame: 0, previous: 0, reached: 0 }));
        first = false;
        setView(entry.intersectionRatio >= 0.35 ? 'in' : 'out');
      },
      { threshold: [0, 0.35] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [el]);

  const next = following(rows, frame, mode);
  const wait = dwell[frame];
  useEffect(() => {
    if (motion !== 'on' || next === frame) return;
    const timer = setTimeout(() => setStep((s) => ({ ...s, previous: s.frame, frame: next, turn: s.turn + 1, reached: Math.max(s.reached, next) })), wait);
    return () => clearTimeout(timer);
  }, [motion, frame, next, wait]);

  return {
    /** 그림을 담은 칸의 ref 로 건다 */
    attach,
    motion,
    ...step,
    row: rows[frame],
    /** 목록의 한 줄을 고른다 */
    pick: (row: number) =>
      setStep((s) => ({ frame: rows.indexOf(row), previous: s.frame, turn: s.turn + 1, reached: rows.length - 1, mode: s.mode === 'still' ? 'still' : 'row' })),
    toggle: () => setStep((s) => (s.mode === 'still' ? { ...s, mode: 'tour', turn: s.turn + 1, previous: s.frame } : { ...s, mode: 'still' })),
  } as const;
}

export type FigureTour = ReturnType<typeof useFigureTour>;

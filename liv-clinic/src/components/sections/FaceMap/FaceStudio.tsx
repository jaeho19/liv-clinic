'use client';

// 첫 화면 바로 아래의 프로그램 소개. 사용법은 설명하지 않고, 원본과 시뮬레이션을 좌우로 밀어 견주는 화면 하나만 보인다.
// 사진 두 장은 scripts/face-scan/render.py 의 compare 가 만든다. 가상 인물이고, 조절은 원내 프로그램의 여덟 부위 계산과 같다.
// 화면에 들어오면 경계선이 한 번 저절로 오간다. 손을 대면 멈추고, 움직임 줄이기 설정이면 가운데에 멈춰 있다.

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import Image from 'next/image';
import type { FaceMapCopy } from '@/lib/faceMap/copy';
import styles from './FaceStudio.module.css';

/** 저절로 오갈 때 경계선이 서는 자리(왼쪽에서 %)와 그 때(ms) */
const TOUR = [
  { at: 500, cut: 22 },
  { at: 2100, cut: 80 },
  { at: 4000, cut: 50 },
] as const;
/** 경계선이 갈 수 있는 끝 */
const EDGE = 4;

/** 사진 속 원래 턱선. 사진 왼쪽 위에서 잰 비율(%)이고 render.py 의 compare 가 알려 준다 */
export const ORIGINAL_JAW =
  '80.6,47.3 79.9,54.2 78.5,61.3 76.4,68.8 73.5,74.8 70.2,79.1 66.2,83.0 62.8,85.7 59.3,87.9 55.2,89.5 50.1,89.9 45.0,89.5 41.0,87.8 37.6,85.5 34.3,82.9 30.3,79.0 27.0,74.7 24.1,68.9 22.0,61.4 20.6,54.2 19.7,47.4';

const SIZES = '(min-width: 1280px) 600px, (min-width: 900px) 48vw, 100vw';

export default function FaceStudio({ copy }: { copy: NonNullable<FaceMapCopy['studio']> }) {
  const paneRef = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState(50);
  /** 손을 대면 저절로 움직이지 않는다 */
  const [touched, setTouched] = useState(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane || touched || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timers: number[] = [];
    const stop = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = [];
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        stop();
        if (entry.isIntersecting) timers = TOUR.map(({ at, cut: to }) => window.setTimeout(() => setCut(to), at));
        else setCut(50);
      },
      { threshold: 0.55 },
    );
    observer.observe(pane);
    return () => {
      observer.disconnect();
      stop();
    };
  }, [touched]);

  const move = (value: number) => {
    setTouched(true);
    setCut(Math.round(Math.max(EDGE, Math.min(100 - EDGE, value)) * 10) / 10);
  };
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    move(((event.clientX - left) / width) * 100);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // 붙잡지 못해도 사진 위에서는 그대로 밀 수 있다
    }
    setDragging(true);
    follow(event);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
    const to = step ? cut + step : event.key === 'Home' ? 0 : event.key === 'End' ? 100 : null;
    if (to === null) return;
    event.preventDefault();
    move(to);
  };

  return (
    <section className={styles.root} aria-labelledby="face-studio-title">
      <div className={`container-custom ${styles.grid}`}>
        <div className={styles.head}>
          <h2 id="face-studio-title" className={`font-heading ${styles.title}`}>
            {copy.title}
          </h2>
          <p className={styles.subtitle}>{copy.subtitle}</p>
        </div>

        <div className={styles.screen}>
          <div
            ref={paneRef}
            className={styles.pane}
            data-dragging={dragging}
            style={{ '--cut': `${cut}%` } as CSSProperties}
            onPointerDown={onPointerDown}
            onPointerMove={(event) => dragging && follow(event)}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          >
            <Image src="/images/face-scan/studio-simulation.webp" alt={copy.image} fill sizes={SIZES} draggable={false} />
            <svg className={styles.jaw} viewBox="0 0 100 100" aria-hidden="true">
              <polyline points={ORIGINAL_JAW} />
            </svg>
            <div className={styles.original}>
              <Image src="/images/face-scan/studio-original.webp" alt="" fill sizes={SIZES} draggable={false} />
            </div>
            <span className={styles.tag} data-side="original">
              {copy.original}
            </span>
            <span className={styles.tag} data-side="simulation">
              {copy.simulation}
            </span>
            <div
              className={styles.handle}
              role="slider"
              tabIndex={0}
              aria-label={copy.hint}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(cut)}
              onKeyDown={onKeyDown}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
              </svg>
            </div>
          </div>
          <p className={styles.hint} aria-hidden="true">
            {copy.hint}
          </p>
        </div>

        <div className={styles.body}>
          <p className={styles.lead}>{copy.lead}</p>
          <p className={styles.note}>{copy.note}</p>
        </div>
      </div>
    </section>
  );
}

'use client';

// 병원 공간 영상 띠. 첫 화면을 얼굴 지도가 맡는 언어에서 원장 소개 다음에 둔다(가상 인물 → 진료하는 의사 → 실제 공간).
// 글자가 없는 장식이라 낭독기에서는 뺀다. 영상은 화면에 가까워졌을 때에만 받고, 화면 밖에서는 멈춘다.

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { SPACE_POSTER, SPACE_VIDEO_AV1, SPACE_VIDEO_MP4, SPACE_VIDEO_WEBM } from '@/lib/spaceVideo';

export default function SpaceBand() {
  const rootRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // 움직임 줄이기 설정에서는 첫 장면 그림만 보인다
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        approach.disconnect();
      },
      { rootMargin: '600px 0px' },
    );
    const watch = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    approach.observe(root);
    watch.observe(root);
    return () => {
      approach.disconnect();
      watch.disconnect();
    };
  }, []);

  useEffect(() => {
    const clip = clipRef.current;
    if (!clip) return;
    if (inView) clip.play().catch(() => {});
    else clip.pause();
  }, [inView, near]);

  return (
    <section ref={rootRef} aria-hidden="true" className="relative w-full overflow-hidden bg-walnut aspect-video md:aspect-auto md:h-[60svh] md:min-h-[360px] md:max-h-[640px]">
      <Image src={SPACE_POSTER} alt="" fill sizes="100vw" className="object-cover" />
      {near && (
        <video
          ref={clipRef}
          muted
          loop
          playsInline
          preload="auto"
          onLoadedData={() => setReady(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}
        >
          <source src={SPACE_VIDEO_AV1} type='video/webm; codecs="av01.0.08M.08"' />
          <source src={SPACE_VIDEO_WEBM} type="video/webm" />
          <source src={SPACE_VIDEO_MP4} type="video/mp4" />
        </video>
      )}
      {/* 위는 살짝 누르고, 아래는 다음 구역(핵심 가치)의 호두색으로 풀어 준다 */}
      <div className="absolute inset-0 space-band-shade" />
    </section>
  );
}

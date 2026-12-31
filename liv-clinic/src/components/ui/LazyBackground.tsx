'use client';

import { useEffect, useRef, useState } from 'react';
import { watchNearViewport } from '@/lib/nearViewport';

/**
 * 화면 가까이 왔을 때만 배경 그림을 받는 상자.
 *
 * 그림을 <img> 로 바꾸면 브라우저가 알아서 늦게 받지만, 구글이 그 그림을 페이지의 그림으로 색인해
 * 검색 썸네일이 달라질 수 있다(@/lib/optimizedImageUrl 머리말). 그래서 배경으로 둔 채 받는 때만 미룬다.
 * 크기와 자리는 className 으로 정한다(예: "absolute inset-0 bg-cover bg-center").
 */
export default function LazyBackground({ src, className }: { src: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (near || !ref.current) return;
    return watchNearViewport(ref.current, () => setNear(true));
  }, [near]);

  return <div ref={ref} className={className} style={near ? { backgroundImage: `url(${src})` } : undefined} />;
}

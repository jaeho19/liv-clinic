'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { onFirstInteraction } from '@/lib/firstInteraction';

// 클라이언트 사이드에서만 로드되는 위젯들
// Server Component에서 ssr: false를 사용할 수 없어서 Client Component 래퍼로 분리

const FloatingCTA = dynamic(
  () => import('@/components/layout/FloatingCTA'),
  { ssr: false }
);

const BackToTop = dynamic(
  () => import('@/components/layout/BackToTop'),
  { ssr: false }
);

const ScrollProgress = dynamic(
  () => import('@/components/layout/ScrollProgress'),
  { ssr: false }
);

const PopupManager = dynamic(
  () => import('@/components/layout/PopupManager'),
  { ssr: false }
);

export default function ClientSideWidgets() {
  // 팝업은 방문자가 화면을 처음 만진 뒤에 불러온다(이유는 @/lib/firstInteraction).
  // 한 번 켜지면 다른 페이지로 옮겨 가도 그대로다 — 이 컴포넌트는 레이아웃에 있어 페이지를 옮겨도 남는다.
  const [interacted, setInteracted] = useState(false);
  useEffect(() => onFirstInteraction(() => setInteracted(true)), []);

  return (
    <>
      <ScrollProgress />
      <FloatingCTA />
      <BackToTop />
      {interacted && <PopupManager />}
    </>
  );
}

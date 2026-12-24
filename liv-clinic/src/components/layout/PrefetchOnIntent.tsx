'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PrefetchKind } from 'next/dist/client/components/router-reducer/router-reducer-types';
import { prefetchTarget } from '@/lib/prefetchIntent';

/** 마우스가 이만큼 머물러야 누를 생각이 있다고 본다(ms) — 메뉴나 카드 위를 지나가기만 할 때는 받지 않는다 */
const DWELL_MS = 120;

/**
 * 마우스를 올려 둔 링크 하나만 미리 받는다(PC).
 *
 * 화면에 보이는 링크를 모두 미리 받던 것은 껐다(@/i18n/routing 의 Link, 2026-12-24) — /ko 한 번에 요청이 97건이었다.
 * 대신 누르기 직전의 링크만 받아 메뉴가 늦게 열리는 느낌을 없앤다.
 *
 *  - 통째로(FULL) 받는다. 기본값은 조각 6건으로 나눠 받고도 누른 뒤 다시 한 번 받는다.
 *    2026-12-24 실측(이 PC): 안 받음 407ms · 기본값 328ms(요청 6건) · 통째로 39ms(요청 2건, 누른 뒤 추가 없음).
 *  - 휴대폰은 뺐다. 손가락이 닿고 0.1초 안에 눌려 빨라지지 않고(503 → 504ms) 요청만 는다.
 *  - 데이터 절약 모드에서는 받지 않는다.
 */
export default function PrefetchOnIntent() {
  const router = useRouter();

  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: HTMLAnchorElement | null = null;

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (a === current) return;
      clearTimeout(timer);
      current = a;
      if (!a) return;
      timer = setTimeout(() => {
        const link = { href: a.href, target: a.target, download: a.hasAttribute('download') };
        const path = prefetchTarget(link, window.location.href);
        if (path) router.prefetch(path, { kind: PrefetchKind.FULL });
      }, DWELL_MS);
    };

    document.addEventListener('pointerover', onOver, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerover', onOver);
    };
  }, [router]);

  return null;
}

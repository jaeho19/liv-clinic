'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { usePopups } from '@/hooks/usePopups';
import { dismissToday, markHomeNoticesSeen } from '@/lib/popups';
import { trackPromoClick } from '@/lib/analytics-events';

const PopupModal = dynamic(() => import('@/components/layout/PopupModal'), { ssr: false });

/** 홈 띠 오른쪽의 "공지 4건" 버튼. 누르면 지금의 팝업 카드가 열린다. 보여 줄 공지가 없으면 그리지 않는다. */
export default function HomeNoticeButton() {
  const t = useTranslations('firstVisit');
  const popups = usePopups(true);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const count = popups.length;

  useEffect(() => {
    if (count > 0) markHomeNoticesSeen();
  }, [count]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (count === 0) return null;

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          trackPromoClick('home_notices', 'home_slim_banner_notices');
          setOpen(true);
        }}
        className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-secondary/30 px-3.5 text-sm font-medium text-secondary transition-colors hover:border-secondary hover:bg-white/60 md:px-4 md:text-base"
      >
        {t('slimBanner.notices', { count })}
      </button>
      {/* main 안에 그리면 main 의 쌓임 순서에 갇혀 헤더 밑에 깔린다 → 문서 맨 바깥(body)에 그린다 */}
      {open &&
        createPortal(
          <PopupModal
            popups={popups}
            onClose={close}
            onDismissToday={() => {
              popups.forEach((popup) => dismissToday(popup.id));
              close();
            }}
          />,
          document.body,
        )}
    </>
  );
}

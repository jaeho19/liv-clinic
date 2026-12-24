'use client';

import { useState } from 'react';
import { usePathname } from '@/i18n/routing';
import { usePopups } from '@/hooks/usePopups';
import { dismissToday, hasSeenHomeNotices, isDismissedToday, shouldAutoShowPopup } from '@/lib/popups';
import PopupModal from './PopupModal';

/** 저절로 뜨는 팝업. 홈에서는 뜨지 않고 맨 위 띠의 공지 버튼(HomeNoticeButton)이 대신한다. */
export default function PopupManager() {
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  const autoShow = !closed && shouldAutoShowPopup(pathname, hasSeenHomeNotices());
  const popups = usePopups(autoShow).filter((popup) => !isDismissedToday(popup.id));

  if (popups.length === 0) return null;

  const handleDismissToday = () => {
    popups.forEach((popup) => dismissToday(popup.id));
    setClosed(true);
  };

  return <PopupModal popups={popups} onClose={() => setClosed(true)} onDismissToday={handleDismissToday} />;
}

import type { PopupRow } from '@/types/admin';
import type { Locale } from '@/i18n/routing';
import { pickLocalizedStrict } from './i18nFallback';
import { isPopupHiddenPath } from './popupRoutes';

/**
 * 팝업 행 → 언어별 이미지 소스 맵.
 * 노출 여부 판정과 PopupModal의 렌더가 같은 소스를 보도록 한 곳에 둔다.
 */
export function popupImageSources(popup: PopupRow) {
  return {
    ko: popup.image_url,
    en: popup.image_url_en,
    ja: popup.image_url_ja,
    zh: popup.image_url_zh,
  };
}

/**
 * 이 방문자에게 보여 줄 팝업만 남긴다.
 *
 * 외국어 화면에 한국어 그림이 그대로 뜨면 사이트 전체가 한국어로 읽힌다. pickLocalizedStrict는
 * ko로 되돌아가지 않으므로, ko가 아닌 언어에서는 그 언어(없으면 en) 그림이 있는 팝업만 통과한다.
 * 관리자 화면에서 언어별 그림을 올리면 그 언어에서 바로 보인다.
 */
export function visiblePopups(
  popups: readonly PopupRow[],
  { locale, isMobile }: { locale: Locale; isMobile: boolean },
): PopupRow[] {
  return popups.filter(
    (popup) =>
      (!isMobile || popup.show_on_mobile) &&
      (locale === 'ko' || pickLocalizedStrict(popupImageSources(popup), locale) !== null),
  );
}

/**
 * 이 페이지에서 팝업을 저절로 띄울지 판정한다. 언어가 빠진 경로를 받는다(홈은 `/`).
 *
 * 홈에서는 맨 위 띠의 공지 버튼이 팝업을 대신한다(2026-12-24 결정). 홈에서 그 버튼을 본 방문자에게는
 * 다른 페이지에서도 띄우지 않는다. 그러지 않으면 팝업이 다음 페이지로 미뤄질 뿐이다.
 */
export function shouldAutoShowPopup(pathname: string, seenHomeNotices: boolean): boolean {
  return pathname !== '/' && !seenHomeNotices && !isPopupHiddenPath(pathname);
}

const HOME_NOTICES_SEEN_KEY = 'liv_home_notices_seen';

/** 홈에서 공지 버튼을 보여 준 뒤 부른다. 브라우저 창을 닫으면 지워진다. */
export function markHomeNoticesSeen(): void {
  try {
    sessionStorage.setItem(HOME_NOTICES_SEEN_KEY, '1');
  } catch {
    // 저장소를 막아 둔 브라우저 — 다른 페이지에서 팝업이 한 번 더 뜰 뿐이다
  }
}

export function hasSeenHomeNotices(): boolean {
  try {
    return sessionStorage.getItem(HOME_NOTICES_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function dismissKey(popupId: string): string {
  return `popup_dismissed_${popupId}_${new Date().toISOString().split('T')[0]}`;
}

export function isDismissedToday(popupId: string): boolean {
  try {
    return localStorage.getItem(dismissKey(popupId)) === '1';
  } catch {
    return false;
  }
}

export function dismissToday(popupId: string): void {
  try {
    localStorage.setItem(dismissKey(popupId), '1');
  } catch {
    // localStorage not available
  }
}

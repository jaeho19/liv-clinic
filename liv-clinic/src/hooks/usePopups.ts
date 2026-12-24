'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocale } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { createClient } from '@/lib/supabase-browser';
import { visiblePopups } from '@/lib/popups';
import type { PopupRow } from '@/types/admin';

function subscribeViewport(onChange: () => void) {
  const query = window.matchMedia('(max-width: 767px)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const getMobileSnapshot = () => window.innerWidth < 768;
const getServerMobileSnapshot = () => false;

/** 지금 노출 기간인 팝업을 읽는다. Supabase가 없거나 실패하면 빈 배열. */
async function loadActivePopups(): Promise<PopupRow[]> {
  try {
    const now = new Date().toISOString();
    const { data } = await createClient()
      .from('popups')
      .select('*')
      .eq('is_active', true)
      .lte('display_start', now)
      .gte('display_end', now)
      .order('sort_order', { ascending: true });
    return (data as PopupRow[] | null) ?? [];
  } catch {
    return [];
  }
}

/**
 * 이 방문자에게 보여 줄 팝업. 저절로 뜨는 팝업(PopupManager)과 홈의 공지 버튼(HomeNoticeButton)이 함께 쓴다.
 * `enabled`가 false면 읽지 않는다 — 홈에서 두 곳이 같은 요청을 두 번 보내지 않게 한다.
 */
export function usePopups(enabled: boolean): PopupRow[] {
  const locale = useLocale() as Locale;
  const [popups, setPopups] = useState<PopupRow[]>([]);
  const isMobile = useSyncExternalStore(subscribeViewport, getMobileSnapshot, getServerMobileSnapshot);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    loadActivePopups().then((rows) => {
      if (active) setPopups(rows);
    });
    return () => {
      active = false;
    };
  }, [enabled]);

  return enabled ? visiblePopups(popups, { locale, isMobile }) : [];
}

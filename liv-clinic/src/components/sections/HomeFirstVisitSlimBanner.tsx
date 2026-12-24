'use client';

// 홈 맨 위 한 줄 띠. 왼쪽은 문구, 오른쪽은 공지 버튼(예전에 저절로 뜨던 팝업을 대신한다).
// 맨 위에 있을 때 헤더(fixed)의 높이는 휴대폰에서도 80px + 노치 여백이다. 그 자리를 이 띠가 비워 둔다.
// 왼쪽 문구: ko — 7일 안에 휴진일이 있으면 휴진 안내, 없으면 첫방문 안내(/events/first-visit)
//           채팅 지원 언어(CHAT_VISITOR_LOCALES, ko 제외 10개) — 라이브챗 직접예약 5%(누르면 채팅이 열림)

import { useSyncExternalStore, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { CHAT_VISITOR_LOCALES, openLivChat } from '@/lib/chat/chatApi';
import { trackPromoClick } from '@/lib/analytics-events';
import { closureText, closuresWithin, kstDateKey } from '@/lib/closureNotice';
import HomeNoticeButton from './HomeNoticeButton';

export type HomeFirstVisitSlimBannerProps = {
  /** CHAT_CLOSED_DATES 에 등록된 휴진일('YYYY-MM-DD') */
  closedDates: string[];
  /** 서버가 이 페이지를 만든 한국 날짜 */
  today: string;
};

const LEFT_CLASS =
  'group flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:gap-3';

const noSubscription = () => () => {};

/** compact: 휴대폰에서는 cta 글자를 빼고 화살표만 둔다. 공지 버튼과 나란히 두면 할인 문구가 잘리는 언어가 많다 */
function LeftText({ text, textShort, cta, compact = false }: { text: string; textShort: string; cta: string; compact?: boolean }) {
  return (
    <>
      <span className="hidden truncate text-base font-medium text-secondary sm:inline md:text-lg">{text}</span>
      <span className="truncate text-base font-medium text-secondary sm:hidden">{textShort}</span>
      <span
        className={`whitespace-nowrap text-base font-semibold text-secondary underline underline-offset-4 md:text-lg ${compact ? 'hidden sm:inline' : ''}`}
      >
        {cta}
      </span>
      <span
        aria-hidden="true"
        className="shrink-0 text-secondary transition-transform duration-200 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 7l5 5-5 5M5 12h13" />
        </svg>
      </span>
    </>
  );
}

export default function HomeFirstVisitSlimBanner({ closedDates, today }: HomeFirstVisitSlimBannerProps) {
  const t = useTranslations('firstVisit');
  const locale = useLocale();
  // 페이지는 한 시간마다 새로 만들어져 자정 직후에는 어제 날짜일 수 있다. 화면이 뜬 뒤 오늘 날짜로 다시 센다.
  const currentDay = useSyncExternalStore(noSubscription, () => kstDateKey(new Date()), () => today);

  let left: ReactNode;
  if ((CHAT_VISITOR_LOCALES as readonly string[]).includes(locale)) {
    left = (
      <button
        type="button"
        onClick={() => {
          trackPromoClick('chat_direct_booking', 'home_slim_banner_click');
          openLivChat();
        }}
        aria-label={`${t('slimBanner.chatText')} – ${t('slimBanner.chatCta')}`}
        className={LEFT_CLASS}
      >
        <LeftText text={t('slimBanner.chatText')} textShort={t('slimBanner.chatTextShort')} cta={t('slimBanner.chatCta')} compact />
      </button>
    );
  } else {
    const closure = closureText(closuresWithin(closedDates, currentDay));
    left = closure ? (
      <p className="flex min-h-11 min-w-0 items-center text-base font-medium text-secondary md:text-lg">{closure}</p>
    ) : (
      <Link
        href="/events/first-visit"
        aria-label={`${t('slimBanner.text')} – ${t('slimBanner.cta')}`}
        className={LEFT_CLASS}
      >
        <LeftText text={t('slimBanner.text')} textShort={t('slimBanner.textShort')} cta={t('slimBanner.cta')} />
      </Link>
    );
  }

  return (
    <div className="pt-[calc(5rem+env(safe-area-inset-top,0px))]">
      <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5">
        <div className="container-custom flex items-center justify-between gap-3 py-1.5 md:py-2.5">
          {left}
          <HomeNoticeButton />
        </div>
      </div>
    </div>
  );
}

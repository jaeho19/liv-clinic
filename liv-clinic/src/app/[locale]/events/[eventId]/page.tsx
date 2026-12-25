import { Metadata } from 'next';
import { BASE_URL, buildHreflangMap, getSiteName } from '@/lib/seo';
import { pickLocalized } from '@/lib/i18nFallback';
import { buildEventMetaDescription, eventsMetaFor } from '@/lib/eventsMeta';
import { getPublishedEventRow, getPublishedEventRows } from '@/lib/eventsServer';
import { eventRowToEventItem } from '@/lib/eventApi';
import { koreaToday } from '@/lib/eventDates';
import { relatedEventsOf } from '@/lib/events/relatedEvents';
import type { Locale } from '@/i18n/routing';
import EventDetailClient from './EventDetailClient';

// 이벤트 상세 메타데이터는 자주 갱신되도록 짧은 ISR 적용
// (관리자에서 이벤트 정보 수정 시 탭 제목/OG 정보가 빠르게 반영되어야 함)
export const revalidate = 60;

// 빈 배열이라도 있어야 첫 방문 때 만든 페이지를 저장해 둔다. 없으면 revalidate 와 관계없이 방문마다 서버 함수가 돈다.
// 관리자가 저장하면 /api/admin/events/revalidate 가 저장본을 바로 비운다.
export function generateStaticParams() {
  return [];
}

// Server-side: Supabase에서 이벤트 데이터 가져오기 (포스터 전용 페이지와 공유 — 슬러그 디코드 포함)
const getEvent = getPublishedEventRow;

// OG 메타데이터 생성 (카카오톡, SNS 공유 시 썸네일 표시)
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; eventId: string }>;
}): Promise<Metadata> {
  const { locale, eventId } = await params;
  const event = await getEvent(eventId);

  if (!event) {
    // 사용자에게 "찾을 수 없음" 같은 부정 문구가 탭/주소창에 노출되지 않도록
    // 중립적인 이벤트 허브 제목을 fallback으로 사용(11개 로케일 공통 메타).
    return {
      title: eventsMetaFor(locale).title,
      robots: { index: false, follow: true },
    };
  }

  // 언어별 제목 — zh-TW·vi 등 컬럼이 없는 로케일은 본문(EventDetailClient)과 같은 폴백 순서를 따른다
  // (예전 맵 방식은 zh-TW를 한국어로 떨어뜨려 meta description이 한국어로 나갔다).
  const title =
    pickLocalized(
      { ko: event.title_ko, en: event.title_en, ja: event.title_ja, zh: event.title_zh },
      locale as Locale,
    ) || event.title_ko;
  // 설명 — 해당 언어 원문이 없으면 한국어 대신 로케일 공통 설명, 60자 미만이면 공통 설명을 덧붙인다
  // (Bing "description too short" 98페이지의 대부분이 이벤트 상세였다. 2026-09-06)
  const description = buildEventMetaDescription(locale, {
    ko: event.description_ko,
    en: event.description_en,
    ja: event.description_ja,
    zh: event.description_zh,
  });

  // 포스터 이미지 URL (언어별 포스터 우선, 전체 경로로 변환)
  const posterImage = pickLocalized({
    ko: event.poster_image,
    en: event.poster_image_en,
    ja: event.poster_image_ja,
    zh: event.poster_image_zh,
  }, locale as Locale) || '/images/placeholder-event.jpg';
  const imageUrl = posterImage.startsWith('http') ? posterImage : `${BASE_URL}${posterImage}`;

  // 병원명은 로케일별 정본(getSiteName) — 외국어 페이지 제목에 한국어 병원명이 새지 않게
  const siteName = getSiteName(locale);
  const fullTitle = `${title} | ${siteName}`;
  const pageUrl = `${BASE_URL}/${locale}/events/${eventId}`;

  return {
    title: fullTitle,
    description,
    openGraph: {
      title: fullTitle,
      description,
      url: pageUrl,
      siteName,
      type: 'article',
      images: [
        {
          url: imageUrl,
          width: 800,
          height: 1200,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [imageUrl],
    },
    alternates: {
      canonical: pageUrl,
      // 11개 로케일 + x-default, BCP-47 — 사이트 공통 hreflang 맵과 동일한 신호
      languages: buildHreflangMap(`/events/${eventId}`),
    },
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ locale: string; eventId: string }>;
}) {
  const { eventId } = await params;
  const [row, rows] = await Promise.all([
    getEvent(eventId),
    // 「다른 이벤트」는 곁들이는 내용이라 읽지 못해도 이벤트는 보여 준다
    getPublishedEventRows().catch((error) => {
      console.error('related events fetch error:', error);
      return [];
    }),
  ]);
  const event = row && eventRowToEventItem(row);

  return (
    <EventDetailClient
      event={event}
      relatedEvents={event ? relatedEventsOf(event, rows.map(eventRowToEventItem)) : []}
      today={koreaToday()}
    />
  );
}

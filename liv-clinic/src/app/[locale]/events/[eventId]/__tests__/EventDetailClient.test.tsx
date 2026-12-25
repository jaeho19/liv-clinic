/**
 * 이벤트 상세는 서버가 보낸 첫 화면에 제목·기간·포스터가 이미 들어 있어야 한다.
 * 예전에는 브라우저가 이벤트와 전체 목록을 차례로 받은 뒤에야 그려서 휴대폰에서 5초쯤 회색 화면이었다(2026-12-25 운영 측정).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import type { EventItem } from '@/lib/constants';
import ko from '@/messages/ko.json';
import EventDetailClient from '../EventDetailClient';

const text = (value: string) => ({ ko: value, en: value, ja: value, zh: value });
const promo: EventItem = {
  id: '2026-12-promotion',
  sortOrder: 1,
  title: text('12월 프로모션'),
  description: text('이달의 구성'),
  posterImage: '/images/event/poster.webp',
  galleryImages: ['/images/event/detail-1.webp', '/images/event/detail-2.webp'],
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  category: 'all',
  featured: false,
  relatedTreatments: [],
};
const other: EventItem = { ...promo, id: 'other', title: text('다른 구성'), galleryImages: [] };

const render = (event: EventItem | null, related: EventItem[] = [], today = '2026-12-25') =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="ko" messages={ko}>
      <EventDetailClient event={event} relatedEvents={related} today={today} />
    </NextIntlClientProvider>,
  );

describe('이벤트 상세의 첫 화면', () => {
  afterEach(() => vi.useRealTimers());

  it('제목·기간·설명·포스터·상세 그림·다른 이벤트가 처음부터 들어 있다', () => {
    const html = render(promo, [other]);
    expect(html).toMatch(/<h1[^>]*>12월 프로모션<\/h1>/);
    expect(html).toContain('2026년 12월 1일');
    expect(html).toContain('2026년 12월 31일');
    expect(html).toContain('이달의 구성');
    expect(html).toContain('poster.webp');
    expect(html).toContain('detail-1.webp');
    expect(html).toContain('다른 구성');
    expect(html).not.toContain('animate-pulse');
  });

  it('포스터부터 상세 그림까지 투명한 상태로 시작하지 않는다', () => {
    const html = render(promo);
    const until = html.indexOf('궁금한 점이');
    expect(until).toBeGreaterThan(html.indexOf('detail-2.webp'));
    // 맨 아래 문의 영역은 스크롤하면 나타나는 효과라 제외한다
    const main = html.slice(0, html.lastIndexOf('<section', until));
    expect(main).toContain('detail-2.webp');
    expect(main).not.toMatch(/opacity:\s*0/);
  });

  it('첫 화면은 서버가 준 날짜로 진행 여부를 정한다(저장해 둔 화면과 어긋나지 않게)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T00:05:00+09:00'));
    expect(render(promo, [other], '2026-12-31')).not.toContain(ko.events.status.ended);
    expect(render(promo, [], '2027-01-01')).toContain(ko.events.status.ended);
  });

  it('없는 이벤트는 안내와 목록 버튼을 보여 준다', () => {
    const html = render(null);
    expect(html).toContain('이벤트를 찾을 수 없습니다');
    expect(html).toContain('href="/ko/events"');
  });
});

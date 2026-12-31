/**
 * 이벤트 목록의 첫 화면 카드는 서버가 보내는 HTML 에서 숨겨지지 않고, 그림도 미루지 않는다(2026-12-31).
 *
 * 예전에는 모든 카드가 투명(opacity 0)하게 내려가고 그림은 늦게 받게 되어 있어,
 * 그 화면에서 가장 큰 요소인 첫 카드 포스터가 느린 4G 기준 5.0초에 보였다.
 * 진짜 framer-motion 으로 그려 본다. 숨김 스타일은 framer-motion 이 넣기 때문이다.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps } from 'react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'ko',
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, loading, preload }: { src: string; alt: string; loading?: 'eager' | 'lazy'; preload?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element -- 테스트 목: next/image 를 평범한 img 로 대체
    <img src={src} alt={alt} loading={loading} data-preload={String(Boolean(preload))} />
  ),
}));

vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children }: { href: string; children?: React.ReactNode }) => <a href={`/ko${href}`}>{children}</a>,
}));

import EventCard from '../EventCard';

const event = {
  id: '2026-12-promotion',
  title: { ko: '12월 프로모션', en: 'December promotion' },
  description: { ko: '12월 안내', en: 'December' },
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  posterImage: 'https://example.supabase.co/storage/v1/object/public/events/dec/poster.webp',
} as unknown as ComponentProps<typeof EventCard>['event'];

const render = (props: Partial<ComponentProps<typeof EventCard>> = {}) =>
  renderToStaticMarkup(<EventCard event={event} today="2026-12-31" {...props} />);

const HIDDEN = /opacity:\s*0(?![.\d])/;

describe('EventCard 첫 화면 카드', () => {
  it('eager 카드는 숨기지 않고 그림을 바로 받는다', () => {
    const html = render({ eager: true, index: 1 });
    expect(html).toContain('12월 프로모션');
    expect(html).not.toMatch(HIDDEN);
    expect(html).toContain('loading="eager"');
    expect(html).toContain('data-preload="false"');
  });

  it('맨 앞 카드의 그림만 미리 받기를 건다', () => {
    expect(render({ eager: true, index: 0 })).toContain('data-preload="true"');
  });

  it('eager 를 주지 않은 카드는 전과 같다(등장 효과, 늦게 받기)', () => {
    const html = render({ index: 0 });
    expect(html).toMatch(HIDDEN);
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('data-preload="false"');
  });
});

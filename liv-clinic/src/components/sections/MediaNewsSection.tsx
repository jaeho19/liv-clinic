'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { AnimateOnScroll, Button, ScrollLink } from '@/components/ui';
import { featuredMediaNews } from '@/lib/data/mediaNewsData';
import { trackContentClick, trackCTAClick } from '@/lib/analytics-events';
import MediaNewsCard from './MediaNewsCard';

/** 휴대폰에서 처음 보이는 건수. 나머지는 HTML에 그대로 두고(검색용) 버튼을 누르면 펼친다. */
const MOBILE_VISIBLE = 3;

export default function MediaNewsSection() {
  const t = useTranslations('mediaNews');
  const sectionRef = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const hiddenCount = featuredMediaNews.length - MOBILE_VISIBLE;

  const showMore = () => {
    setExpanded(true);
    // 버튼이 사라지므로 새로 나온 첫 카드로 초점을 옮긴다
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLAnchorElement>(`#media-news-cards > :nth-child(${MOBILE_VISIBLE + 1}) a`)
        ?.focus({ preventScroll: true });
    });
  };

  // 다른 페이지에서 `/{locale}#media-news`로 진입한 경우, 이 섹션(동적 임포트)이
  // 마운트되는 시점에 직접 스크롤한다. Next.js 기본 해시 스크롤은 해당 청크가
  // 늦게 로드되면 대상 요소를 찾지 못해 동작하지 않을 수 있기 때문이다.
  useEffect(() => {
    if (window.location.hash !== '#media-news') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      sectionRef.current?.scrollIntoView({
        behavior: prefersReduced ? 'auto' : 'smooth',
        block: 'start',
      });
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section ref={sectionRef} id="media-news" className="section-gap bg-white scroll-mt-24">
      <div className="container-custom">
        {/* Header */}
        <AnimateOnScroll>
          <div className="mx-auto mb-6 max-w-3xl text-center md:mb-12">
            <p className="mb-3 font-serif text-lg text-primary-ink md:text-h3">{t('label')}</p>
            <h2 className="font-heading mb-3 text-2xl text-secondary md:mb-6 md:text-h1">{t('title')}</h2>
            <p className="text-body leading-relaxed text-mono-light">{t('description')}</p>
            <p className="mt-3 hidden text-body leading-relaxed text-mono-light md:block">{t('description2')}</p>
          </div>
        </AnimateOnScroll>

        {/* Featured cards — 카드 클릭 계측(blog_content_click 대응: content_click/media) */}
        <div
          id="media-news-cards"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3"
          onClickCapture={(e) => {
            const card = (e.target as HTMLElement).closest('[data-media-id]');
            if (card) trackContentClick('media', card.getAttribute('data-media-id') ?? undefined);
          }}
        >
          {featuredMediaNews.map((card, index) => (
            <div
              key={card.id}
              data-media-id={card.id}
              className={`h-full ${index >= MOBILE_VISIBLE && !expanded ? 'max-sm:hidden' : ''}`}
            >
              <MediaNewsCard item={card} index={index} compactOnMobile />
            </div>
          ))}
        </div>

        {!expanded && hiddenCount > 0 && (
          <button
            type="button"
            aria-controls="media-news-cards"
            onClick={showMore}
            className="mt-3 min-h-12 w-full rounded-xl border border-border text-base font-medium text-secondary sm:hidden"
          >
            {t('showMore', { count: hiddenCount })}
          </button>
        )}

        {/* CTA */}
        <AnimateOnScroll>
          <div className="mt-6 flex flex-wrap justify-center gap-3 md:mt-12 md:gap-4">
            <Link href="/media" onClick={() => trackContentClick('media', 'view_all')}>
              <Button variant="primary" size="lg">
                {t('viewAll')}
              </Button>
            </Link>
            <ScrollLink href="/contact" onClick={() => trackCTAClick('treatment_cta', 'media_news_reservation')}>
              <Button variant="outline" size="lg">
                {t('reservation')}
              </Button>
            </ScrollLink>
          </div>
        </AnimateOnScroll>
      </div>
    </section>
  );
}

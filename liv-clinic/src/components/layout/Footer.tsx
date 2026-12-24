'use client';

import { useTranslations, useLocale } from 'next-intl';
import Image from 'next/image';
import { Link, usePathname } from '@/i18n/routing';
import { LOCALE_META, LOCALE_ORDER } from '@/i18n/locales-meta';
import { SITE_INFO, BUSINESS_HOURS, SOCIAL_LINKS } from '@/lib/constants';
import { trackCTAClick } from '@/lib/analytics-events';
// 가이드 링크: 본문이 든 @/lib/guides가 아니라 작은 색인(publicIndex)만 클라이언트로 보낸다
import { isArticleLocale } from '@/lib/guides/types';
import { publishedGuideCount, isGuidePublished } from '@/lib/guides/publicIndex';
import { GUIDE_UI } from '@/lib/guides/ui';
import { localeOnlyPage } from '@/lib/localeOnlyPages';

/**
 * 언어 버전 링크를 낼지 — 글(/guides…)은 한국어 칼럼과 en·ja·zh·zh-TW 가이드뿐이고, 상세는 게시된 언어에만 있다.
 * 없는 페이지로 가는 <a>는 크롤러에 404 링크가 되므로 현재 로케일과 실제 존재하는 언어만 남긴다.
 */
function languageLinkExists(code: string, pathname: string, current: string): boolean {
  // 한 언어에만 있는 페이지(예: 한국어 병원 기본 정보)는 그 언어 링크만 남긴다
  const only = localeOnlyPage(pathname);
  if (only) return code === only.locale;
  if (!pathname.startsWith('/guides')) return true;
  if (code === current) return true;
  const slug = pathname.split('/')[2];
  return slug ? isGuidePublished(code, slug) : publishedGuideCount(code) > 0;
}

export default function Footer() {
  const locale = useLocale();
  const isKorean = locale === 'ko';
  const t = useTranslations('footer');
  const tNav = useTranslations('nav');
  const tCommon = useTranslations('common');
  const tIntl = useTranslations('international');
  const tReviews = useTranslations('reviews');
  // 로케일 접두사를 뺀 현재 경로 — 언어 링크가 같은 페이지의 다른 언어판을 가리키게 한다
  const pathname = usePathname();

  return (
    <footer className="bg-secondary text-white pb-24 sm:pb-20 md:pb-16">
      {/* Main Footer */}
      <div className="container-custom py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div>
            <Link href="/" className="inline-block mb-6">
              <Image
                src="/images/logo.png"
                alt="LIV Plastic Surgery"
                width={206}
                height={48}
                className="h-10 w-auto object-contain brightness-0 invert"
              />
            </Link>
            <p className="text-sm text-white/70 leading-relaxed">
              {tCommon('slogan')}
              <br />
              {t('slogan')}
            </p>
          </div>

          {/* Business Hours */}
          <div>
            <h4 className="text-lg font-medium mb-5">{t('businessHours')}</h4>
            <ul className="space-y-2 text-sm text-white/70">
              <li className="flex justify-between">
                <span>{t('weekday')}</span>
                <span>
                  {BUSINESS_HOURS.weekday.open} - {BUSINESS_HOURS.weekday.close}
                </span>
              </li>
              <li className="flex justify-between">
                <span>{t('saturday')}</span>
                <span>
                  {BUSINESS_HOURS.saturday.open} - {BUSINESS_HOURS.saturday.close}
                </span>
              </li>
              <li className="font-medium text-white">{t('sunday')}</li>
            </ul>
          </div>

          {/* Location */}
          <div>
            <h4 className="text-lg font-medium mb-5">{t('address')}</h4>
            {/* 국문 주소는 ko에서만. 외국어 로케일에서는 영문 주소가 대표 줄이 된다. */}
            <address className="not-italic text-sm text-white/70 space-y-2">
              {isKorean && <p>{SITE_INFO.address.ko}</p>}
              <p className={isKorean ? 'text-white/80' : undefined}>{SITE_INFO.address.en}</p>
            </address>
            <div className="mt-4 space-y-2">
              <a
                href={`tel:${SITE_INFO.phone}`}
                className="flex items-center gap-2 text-sm text-white/70 hover:text-white transition-colors min-h-[44px] py-2"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                  />
                </svg>
                <span>{SITE_INFO.phone}</span>
              </a>
            </div>
          </div>

          {/* Quick Links & SNS */}
          <div>
            <h4 className="text-lg font-medium mb-5">{t('quickLinks')}</h4>
            <ul className="space-y-1 text-sm">
              <li>
                <Link
                  href="/about"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tNav('about')}
                </Link>
              </li>
              <li>
                <Link
                  href="/lifting"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tNav('lifting')}
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tNav('pricing')}
                </Link>
              </li>
              <li>
                <Link
                  href="/medical"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tNav('medical')}
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  onClick={() => trackCTAClick('footer_cta', 'contact')}
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tNav('contact')}
                </Link>
              </li>
              <li>
                <Link
                  href="/international"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tIntl('footerLabel')}
                </Link>
              </li>
              {/* 글 허브 — 게시본이 있는 언어에서만(한국어는 「칼럼」, 외국어는 외국인 가이드) */}
              {isArticleLocale(locale) && publishedGuideCount(locale) > 0 && (
                <li>
                  <Link
                    href="/guides"
                    className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                  >
                    {GUIDE_UI[locale].guides}
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/reviews"
                  className="text-white/70 hover:text-white transition-colors inline-flex items-center min-h-[44px] py-2"
                >
                  {tReviews('footerLabel')}
                </Link>
              </li>
            </ul>

            {/* Social Links */}
            <div className="mt-6">
              <p className="text-sm text-white/80 mb-3">{t('followUs')}</p>
              <div className="flex gap-3">
                {/* TODO: 인스타그램 연동 구현 후 다시 활성화 */}
                {/* <a
                  href={SOCIAL_LINKS.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                  aria-label="Instagram"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a> */}
                <a
                  href={SOCIAL_LINKS.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                  aria-label="YouTube"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                  </svg>
                </a>
                <a
                  href={SOCIAL_LINKS.naver}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                  aria-label="Naver Blog"
                >
                  <span className="text-sm font-bold">N</span>
                </a>
                <a
                  href={SOCIAL_LINKS.kakao}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                  aria-label="KakaoTalk"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 3c-5.514 0-10 3.476-10 7.75 0 2.783 1.896 5.223 4.748 6.587-.164.609-.533 2.209-.61 2.552-.096.424.157.418.33.303.136-.09 2.168-1.472 3.05-2.07.791.115 1.614.175 2.482.175 5.514 0 10-3.476 10-7.75S17.514 3 12 3z" />
                  </svg>
                </a>
                <a
                  href={SOCIAL_LINKS.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                  aria-label="WhatsApp"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* 언어 버전 링크 — hreflang 대체 페이지를 크롤러가 따라갈 수 있는 실제 <a>
            (헤더 언어 전환기는 JS 이동이라 링크로 인식되지 않는다). */}
        <nav aria-label="Languages" className="mt-10 border-t border-white/10 pt-6">
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
            {LOCALE_ORDER.filter((code) => languageLinkExists(code, pathname, locale)).map((code) => {
              const meta = LOCALE_META[code];
              const href = `/${code}${pathname === '/' ? '' : pathname}`;
              const isCurrent = code === locale;
              return (
                <li key={code}>
                  <a
                    href={href}
                    hrefLang={meta.htmlLang}
                    lang={meta.htmlLang}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={isCurrent ? 'text-white' : 'text-white/80 hover:text-white transition-colors'}
                  >
                    {meta.name}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Bottom Bar */}
      <div className="border-t border-white/10">
        <div className="container-custom py-4 md:py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-white/80">
            {/* 연도는 렌더할 때 정한다. 해가 바뀐 직후 미리 만든 HTML과 어긋나도 경고 없이 넘어가게 한다. */}
            <p className="text-center md:text-left" suppressHydrationWarning>
              {t('copyright', { year: String(new Date().getFullYear()) })}
            </p>
            <div className="flex gap-4 sm:gap-6">
              <Link href="/inquiry" className="hover:text-white transition-colors min-h-[44px] flex items-center py-2">
                {t('inquiry')}
              </Link>
              <Link href="/privacy" className="hover:text-white transition-colors min-h-[44px] flex items-center py-2">
                {t('privacy')}
              </Link>
              <Link href="/terms" className="hover:text-white transition-colors min-h-[44px] flex items-center py-2">
                {t('terms')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

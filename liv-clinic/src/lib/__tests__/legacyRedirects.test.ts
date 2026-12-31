import { describe, it, expect } from 'vitest';
import { legacyLangToLocale, resolveLegacyRequest } from '@/lib/legacyRedirects';

const redirect = (path: string, query: 'strip-lang' | 'utm-only' = 'strip-lang') => ({
  kind: 'redirect',
  path,
  query,
});

describe('legacyLangToLocale', () => {
  it('maps the WPML codes the old site used, case-insensitively', () => {
    expect(legacyLangToLocale('en')).toBe('en');
    expect(legacyLangToLocale('EN')).toBe('en');
    expect(legacyLangToLocale('ja')).toBe('ja');
    expect(legacyLangToLocale('zh')).toBe('zh');
    expect(legacyLangToLocale('zh-tw')).toBe('zh-TW');
    expect(legacyLangToLocale('zh-hant')).toBe('zh-TW');
  });

  it('maps the aliases that were falling through to the cookie locale (GSC 404 166건)', () => {
    expect(legacyLangToLocale('cn')).toBe('zh');
    expect(legacyLangToLocale('tw')).toBe('zh-TW');
    expect(legacyLangToLocale('jp')).toBe('ja');
    expect(legacyLangToLocale('kr')).toBe('ko');
    expect(legacyLangToLocale('vn')).toBe('vi');
    expect(legacyLangToLocale('ru')).toBe('ru');
    expect(legacyLangToLocale('zh-hk')).toBe('zh-TW');
  });

  it('returns null for unknown or empty values', () => {
    expect(legacyLangToLocale('xx')).toBeNull();
    expect(legacyLangToLocale('')).toBeNull();
    expect(legacyLangToLocale(null)).toBeNull();
    expect(legacyLangToLocale(undefined)).toBeNull();
  });
});

describe('resolveLegacyRequest — ?lang= on normal paths', () => {
  it('sends the WordPress root to the locale home', () => {
    expect(resolveLegacyRequest('/', 'lang=en')).toEqual(redirect('/en'));
    expect(resolveLegacyRequest('/', 'lang=cn')).toEqual(redirect('/zh'));
    expect(resolveLegacyRequest('/', 'lang=tw')).toEqual(redirect('/zh-TW'));
    expect(resolveLegacyRequest('/', 'lang=jp')).toEqual(redirect('/ja'));
    expect(resolveLegacyRequest('/', 'lang=kr')).toEqual(redirect('/ko'));
    expect(resolveLegacyRequest('/', 'lang=vn')).toEqual(redirect('/vi'));
  });

  it('replaces an existing locale prefix (the URL our old 307 produced)', () => {
    expect(resolveLegacyRequest('/ko', 'lang=en')).toEqual(redirect('/en'));
    expect(resolveLegacyRequest('/ko/about', 'lang=zh-TW')).toEqual(redirect('/zh-TW/about'));
    expect(resolveLegacyRequest('/ko/about/', 'lang=ja')).toEqual(redirect('/ja/about'));
    expect(resolveLegacyRequest('/zh-TW/lifting', 'lang=ja')).toEqual(redirect('/ja/lifting'));
  });

  it('prefixes a plain path and keeps the rest of the query (strip-lang mode)', () => {
    expect(resolveLegacyRequest('/lifting/ulthera', 'lang=en')).toEqual(redirect('/en/lifting/ulthera'));
    expect(resolveLegacyRequest('/lifting/thermage', 'lang=jp&utm_source=x')).toEqual(
      redirect('/ja/lifting/thermage'),
    );
  });

  it('falls back to ko (or the existing prefix) instead of the cookie when the value is unknown', () => {
    expect(resolveLegacyRequest('/', 'lang=xx')).toEqual(redirect('/ko'));
    expect(resolveLegacyRequest('/', 'lang=')).toEqual(redirect('/ko'));
    expect(resolveLegacyRequest('/ja/about', 'lang=xx')).toEqual(redirect('/ja/about'));
  });

  it('leaves requests without ?lang= and without a legacy path to normal routing', () => {
    expect(resolveLegacyRequest('/', '')).toBeNull();
    expect(resolveLegacyRequest('/ko/about', 'utm_source=x')).toBeNull();
    expect(resolveLegacyRequest('/lifting/ulthera', '')).toBeNull();
    // 로케일 중복 URL은 리다이렉트하지 않는다 (링크 생성 코드를 고친다 — 사용자 지시)
    expect(resolveLegacyRequest('/ko/ko/media', '')).toBeNull();
  });
});

describe('resolveLegacyRequest — legacy WordPress paths', () => {
  it('maps the old kboard notice board (168건) to /media, resolving lang first', () => {
    expect(resolveLegacyRequest('/notice', 'pageid=1&mod=document&uid=22&lang=cn')).toEqual(
      redirect('/zh/media', 'utm-only'),
    );
    expect(resolveLegacyRequest('/notice', 'mod=document&uid=22&lang=ja')).toEqual(
      redirect('/ja/media', 'utm-only'),
    );
    expect(resolveLegacyRequest('/notice', 'pageid=1&mod=list')).toEqual(redirect('/ko/media', 'utm-only'));
    expect(resolveLegacyRequest('/notice/', '')).toEqual(redirect('/ko/media', 'utm-only'));
    expect(resolveLegacyRequest('/notice/123', '')).toEqual(redirect('/ko/media', 'utm-only'));
  });

  it('keeps the locale prefix our earlier 301 added (/ja/notice → /ja/media)', () => {
    expect(resolveLegacyRequest('/ja/notice', 'mod=document&uid=22')).toEqual(redirect('/ja/media', 'utm-only'));
    expect(resolveLegacyRequest('/ko/staff', '')).toEqual(redirect('/ko/about/staff', 'utm-only'));
    expect(resolveLegacyRequest('/ko/equipment', '')).toEqual(redirect('/ko/about/equipment', 'utm-only'));
  });

  it('sends the old PHP entry point to the locale home without reaching next-intl (500 before)', () => {
    expect(resolveLegacyRequest('/index.php', '')).toEqual(redirect('/ko', 'utm-only'));
    expect(resolveLegacyRequest('/index.php', 'lang=en&p=12')).toEqual(redirect('/en', 'utm-only'));
    expect(resolveLegacyRequest('/INDEX.PHP', 'lang=cn')).toEqual(redirect('/zh', 'utm-only'));
  });

  it('maps the remaining old pages', () => {
    expect(resolveLegacyRequest('/staff', '')).toEqual(redirect('/ko/about/staff', 'utm-only'));
    expect(resolveLegacyRequest('/equipment', '')).toEqual(redirect('/ko/about/equipment', 'utm-only'));
    expect(resolveLegacyRequest('/location', '')).toEqual(redirect('/ko/about/location', 'utm-only'));
    expect(resolveLegacyRequest('/review', 'lang=en')).toEqual(redirect('/en/reviews', 'utm-only'));
    expect(resolveLegacyRequest('/review/12', '')).toEqual(redirect('/ko/reviews', 'utm-only'));
    expect(resolveLegacyRequest('/promotion', '')).toEqual(redirect('/ko/events', 'utm-only'));
    expect(resolveLegacyRequest('/ko/promotion', '')).toEqual(redirect('/ko/events', 'utm-only'));
    expect(resolveLegacyRequest('/layer_popup/abc', '')).toEqual(redirect('/ko/events', 'utm-only'));
  });

  it('sends the retired tattoo-removal page (2026-10-20) to the laser center in the same locale', () => {
    expect(resolveLegacyRequest('/laser/tattoo', '')).toEqual(redirect('/ko/laser', 'utm-only'));
    expect(resolveLegacyRequest('/ko/laser/tattoo', '')).toEqual(redirect('/ko/laser', 'utm-only'));
    expect(resolveLegacyRequest('/en/laser/tattoo/', '')).toEqual(redirect('/en/laser', 'utm-only'));
    expect(resolveLegacyRequest('/zh-TW/laser/tattoo', 'utm_source=gsc')).toEqual(redirect('/zh-TW/laser', 'utm-only'));
    expect(resolveLegacyRequest('/ja/laser/pigmentation', '')).toBeNull();
  });

  it('sends the retired InMode page (2026-11-25) to the lifting center, and the renamed comparison guide to its new slug', () => {
    expect(resolveLegacyRequest('/lifting/inmode', '')).toEqual(redirect('/ko/lifting', 'utm-only'));
    expect(resolveLegacyRequest('/en/lifting/inmode/', '')).toEqual(redirect('/en/lifting', 'utm-only'));
    expect(resolveLegacyRequest('/ja/lifting/inmode', 'utm_source=gsc')).toEqual(redirect('/ja/lifting', 'utm-only'));
    expect(resolveLegacyRequest('/en/guides/density-onda-inmode-lifting-seoul', '')).toEqual(
      redirect('/en/guides/density-vs-onda-lifting-seoul', 'utm-only')
    );
    expect(resolveLegacyRequest('/zh-TW/guides/density-onda-inmode-lifting-seoul', '')).toEqual(
      redirect('/zh-TW/guides/density-vs-onda-lifting-seoul', 'utm-only')
    );
    expect(resolveLegacyRequest('/en/lifting/density', '')).toBeNull();
    expect(resolveLegacyRequest('/en/guides/density-vs-onda-lifting-seoul', '')).toBeNull();
  });

  it('sends the Russian laser card address that used a translated id (GSC 404, 2026-12) to the vascular page', () => {
    const encoded = '/ru/laser/%D1%81%D0%BE%D1%81%D1%83%D0%B4%D0%B8%D1%81%D1%82%D1%8B%D0%B9';
    expect(resolveLegacyRequest(encoded, '')).toEqual(redirect('/ru/laser/vascular', 'utm-only'));
    expect(resolveLegacyRequest('/ru/laser/сосудистый', '')).toEqual(redirect('/ru/laser/vascular', 'utm-only'));
    expect(resolveLegacyRequest('/ru/laser/сосудистый/', '')).toEqual(redirect('/ru/laser/vascular', 'utm-only'));
    expect(resolveLegacyRequest('/ru/laser/vascular', '')).toBeNull();
  });

  // vi·th·ru 레이저 센터 카드는 `/laser/${번역된 id}` 로 주소를 만들었다. 다섯째(문신 제거)는 2026-10-20 에 없앤 카드.
  it.each([
    ['vi', 'sắc tố', '/laser/pigmentation'],
    ['vi', 'mạch máu', '/laser/vascular'],
    ['vi', 'màu da', '/laser/skintone'],
    ['vi', 'tẩy lông', '/laser/hair-removal'],
    ['vi', 'hình xăm', '/laser'],
    ['th', 'ผิวคล้ำ', '/laser/pigmentation'],
    ['th', 'เกี่ยวกับหลอดเลือด', '/laser/vascular'],
    ['th', 'สกินโทน', '/laser/skintone'],
    ['th', 'กำจัดขน', '/laser/hair-removal'],
    ['th', 'สัก', '/laser'],
    ['ru', 'пигментация', '/laser/pigmentation'],
    ['ru', 'сосудистый', '/laser/vascular'],
    ['ru', 'оттенок кожи', '/laser/skintone'],
    ['ru', 'эпиляция', '/laser/hair-removal'],
    ['ru', 'татуировка', '/laser'],
  ])('/%s/laser/%s → %s (translated card id, plain and percent-encoded)', (locale, id, to) => {
    expect(resolveLegacyRequest(`/${locale}/laser/${id}`, '')).toEqual(redirect(`/${locale}${to}`, 'utm-only'));
    expect(resolveLegacyRequest(`/${locale}/laser/${encodeURIComponent(id)}`, '')).toEqual(
      redirect(`/${locale}${to}`, 'utm-only')
    );
  });

  it('leaves the real laser pages alone', () => {
    for (const slug of ['pigmentation', 'vascular', 'skintone', 'hair-removal']) {
      expect(resolveLegacyRequest(`/vi/laser/${slug}`, '')).toBeNull();
    }
    expect(resolveLegacyRequest('/th/laser', '')).toBeNull();
  });

  it('sends the removed tattoo-removal guide (2026-10-20, no replacement) to the guide list in the same locale', () => {
    expect(resolveLegacyRequest('/zh-TW/guides/tattoo-removal-pico-seoul', '')).toEqual(
      redirect('/zh-TW/guides', 'utm-only')
    );
    expect(resolveLegacyRequest('/en/guides/tattoo-removal-pico-seoul', '')).toEqual(redirect('/en/guides', 'utm-only'));
    expect(resolveLegacyRequest('/ja/guides/tattoo-removal-pico-seoul/', 'utm_source=gsc')).toEqual(
      redirect('/ja/guides', 'utm-only')
    );
    expect(resolveLegacyRequest('/en/guides', '')).toBeNull();
    expect(resolveLegacyRequest('/en/guides/pigmentation-laser-seoul-guide', '')).toBeNull();
  });

  it('handles the Korean event slugs whether the path arrives decoded or percent-encoded', () => {
    expect(resolveLegacyRequest('/덴서티-이벤트', '')).toEqual(redirect('/ko/events', 'utm-only'));
    expect(resolveLegacyRequest(encodeURI('/직원픽-이벤트'), 'lang=jp')).toEqual(redirect('/ja/events', 'utm-only'));
  });

  it('does not touch real routes that merely look similar', () => {
    expect(resolveLegacyRequest('/reviews', '')).toBeNull();
    expect(resolveLegacyRequest('/ko/reviews', '')).toBeNull();
    expect(resolveLegacyRequest('/ko/about/staff', '')).toBeNull();
    expect(resolveLegacyRequest('/ko/events', '')).toBeNull();
    expect(resolveLegacyRequest('/ko/media', '')).toBeNull();
  });
});

describe('resolveLegacyRequest — WordPress remnants are gone (410)', () => {
  it.each([
    '/archive',
    '/archive/2021/05',
    '/feed',
    '/feed/',
    '/sample-page',
    '/wp-admin',
    '/wp-admin/admin-ajax.php',
    '/wp-content/uploads/2020/01/a.jpg',
    '/wp-includes/js/jquery.js',
    '/wp-json/wp/v2/posts',
    '/wp-login.php',
    '/wp-cron.php',
    '/xmlrpc.php',
    '/ko/feed',
    '/en/sample-page',
  ])('%s → gone', (path) => {
    expect(resolveLegacyRequest(path, '')).toEqual({ kind: 'gone' });
  });

  it('treats the kboard redirect parameter as gone regardless of path', () => {
    expect(resolveLegacyRequest('/', 'kboard_content_redirect=5')).toEqual({ kind: 'gone' });
    expect(resolveLegacyRequest('/ko', 'kboard_content_redirect=5&lang=en')).toEqual({ kind: 'gone' });
  });

  // 옛 게시판 주소에서 `?` 자리에 `&` 가 들어간 형태 — 쿼리가 통째로 경로에 붙어 온다(GSC 404, 2026-12).
  // 그대로 두면 next-intl 이 /ko/notice&uid=… 로 307 보낸 뒤 404 가 난다.
  it.each([
    '/notice&uid=53&mod=document&pageid=1&lang=cn',
    '/notice&mod=document&uid=22',
    '/ko/notice&uid=53&mod=document&pageid=1&lang=cn',
    '/NOTICE&uid=1',
  ])('%s → gone (query glued onto the path with "&")', (path) => {
    expect(resolveLegacyRequest(path, '')).toEqual({ kind: 'gone' });
  });

  // React 가 페이지마다 넣는 인라인 스크립트의 문자열 "/$"·"/&" 를 구글이 주소로 읽었다(GSC 404, 2026-12).
  // 실제 링크가 아니므로 next-intl 의 307 → 404 대신 바로 410 을 준다.
  it.each(['/&', '/$', '/%26', '/%24', '/ko/&', '/ko/$', '/en/$'])('%s → gone (not a real address)', (path) => {
    expect(resolveLegacyRequest(path, '')).toEqual({ kind: 'gone' });
  });

  it('keeps sending the well-formed notice board address to /media', () => {
    expect(resolveLegacyRequest('/notice', 'uid=53&mod=document&pageid=1&lang=cn')).toEqual(
      redirect('/zh/media', 'utm-only')
    );
  });

  it('does not mark unrelated paths as gone', () => {
    expect(resolveLegacyRequest('/ko/about', '')).toBeNull();
    expect(resolveLegacyRequest('/archives-of-something', '')).toBeNull();
    expect(resolveLegacyRequest('/notices', '')).toBeNull();
  });
});

describe('resolveLegacyRequest — 한 언어에만 있는 페이지', () => {
  it('병원 기본 정보(한국어 전용)를 다른 언어 주소로 찾아오면 그 언어의 병원 소개로 보낸다(서치 콘솔 404, 2026-12)', () => {
    for (const locale of ['en', 'ja', 'zh', 'th', 'fr', 'mn']) {
      expect(resolveLegacyRequest(`/${locale}/about/facts`), locale).toEqual(redirect(`/${locale}/about`, 'utm-only'));
    }
    expect(resolveLegacyRequest('/en/about/facts/')).toEqual(redirect('/en/about', 'utm-only'));
  });

  it('한국어 주소는 그대로 둔다', () => {
    expect(resolveLegacyRequest('/ko/about/facts')).toBeNull();
  });

  it('다른 병원 소개 페이지는 건드리지 않는다', () => {
    expect(resolveLegacyRequest('/en/about')).toBeNull();
    expect(resolveLegacyRequest('/en/about/staff')).toBeNull();
  });
});

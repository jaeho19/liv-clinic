import { TREATMENTS } from '@/lib/constants';
import { guideStore, type GuideStore } from '@/lib/guides';

export type SitemapPath = {
  /** 로케일 접두사 뒤 경로. 홈은 ''. */
  path: string;
  priority: number;
  changeFrequency: 'weekly' | 'monthly' | 'yearly';
  /** 지정하면 해당 로케일에만 존재하는 페이지(다른 로케일은 리다이렉트된다). */
  locales?: readonly string[];
  /**
   * 언어별 마지막 수정일(YYYY-MM-DD). 원고에 날짜가 적힌 글(칼럼·가이드)에만 넣는다.
   * 날짜를 알 수 없는 페이지에 빌드 시각을 넣으면 매번 바뀌어 검색엔진이 수정일을 믿지 않게 된다.
   */
  lastModified?: Readonly<Record<string, string>>;
};

const STATIC_PATHS: SitemapPath[] = [
  { path: '', priority: 1.0, changeFrequency: 'weekly' },
  { path: '/about', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/about/staff', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/about/equipment', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/about/location', priority: 0.7, changeFrequency: 'monthly' },
  // 병원 기본 정보는 한국어 전용 페이지 — 다른 로케일은 404
  { path: '/about/facts', priority: 0.7, changeFrequency: 'monthly', locales: ['ko'] },
  { path: '/contact', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/international', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/lifting', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/antiaging', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/laser', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/medical', priority: 0.8, changeFrequency: 'weekly' },
  { path: '/signature', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/before-after', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/media', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/pricing', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/events', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/events/first-visit', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/antiaging/hilowave', priority: 0.7, changeFrequency: 'monthly' },
  // /antiaging/hilowave-v2(글자판)는 본 페이지가 대표 주소라 넣지 않는다
  { path: '/consult-prep', priority: 0.5, changeFrequency: 'monthly' },
  // /wechat은 zh 전용 — 다른 로케일은 미들웨어가 /zh/wechat으로 보낸다
  { path: '/wechat', priority: 0.5, changeFrequency: 'yearly', locales: ['zh'] },
  { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' },
  { path: '/terms', priority: 0.3, changeFrequency: 'yearly' },
];

// 레이저 카테고리 페이지 (다국어 검색 최적화)
const LASER_CATEGORIES = ['pigmentation', 'vascular', 'skintone', 'hair-removal'];

/** 사이트맵에 넣을 모든 경로(정적 + 시술 상세 + 레이저 카테고리). 이벤트 상세는 DB에서 따로 붙인다. */
export function buildSitemapPaths(
  reviewLocales: readonly string[] = ['ko'],
  guideSource: GuideStore = guideStore,
): SitemapPath[] {
  const treatments: SitemapPath[] = [
    ...Object.keys(TREATMENTS.lifting).map((id) => `/lifting/${id}`),
    ...Object.keys(TREATMENTS.antiaging).map((id) => `/antiaging/${id}`),
    ...LASER_CATEGORIES.map((id) => `/laser/${id}`),
  ].map((path) => ({ path, priority: 0.8, changeFrequency: 'monthly' as const }));

  // 가이드·한국어 칼럼: 게시본이 있는 언어에만. 허브는 게시본이 1편 이상인 언어만.
  // 초안(draft)은 noindex라 사이트맵에 넣지 않는다.
  // 수정일은 원고 머리말의 updated 를 그대로 쓴다. 허브는 그 언어에서 가장 최근에 고친 글의 날짜.
  const hubLocales = guideSource.hubLocales();
  const guides: SitemapPath[] = [
    ...(hubLocales.length > 0
      ? [
          {
            path: '/guides',
            priority: 0.8,
            changeFrequency: 'weekly' as const,
            locales: hubLocales,
            lastModified: Object.fromEntries(
              hubLocales.map((locale) => [
                locale,
                guideSource
                  .listGuides(locale)
                  .map((g) => g.updated)
                  .sort()
                  .at(-1)!,
              ]),
            ),
          },
        ]
      : []),
    ...guideSource.publishedGuideSlugs().map((slug) => {
      const locales = guideSource.guideLocalesFor(slug);
      return {
        path: `/guides/${slug}`,
        priority: 0.8,
        changeFrequency: 'monthly' as const,
        locales,
        lastModified: Object.fromEntries(locales.map((locale) => [locale, guideSource.getGuide(locale, slug)!.updated])),
      };
    }),
  ];

  // 정적 항목이 우선 — 같은 경로가 TREATMENTS에도 있으면 뒤 항목을 버린다
  const seen = new Set<string>();
  const reviews: SitemapPath = { path: '/reviews', priority: 0.8, changeFrequency: 'weekly', locales: reviewLocales };
  return [...STATIC_PATHS, reviews, ...treatments, ...guides].filter((p) => {
    if (seen.has(p.path)) return false;
    seen.add(p.path);
    return true;
  });
}

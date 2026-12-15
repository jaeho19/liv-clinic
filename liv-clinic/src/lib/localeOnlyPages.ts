// 한 언어에만 있는 정적 페이지(로케일 접두 없는 경로). 다른 언어판이 없으므로
// - 맨 아래 언어 링크는 그 언어 하나만 남기고(없는 주소로 가는 <a>는 크롤러에 404 링크가 된다)
// - 언어 전환기는 다른 언어를 고르면 fallback 으로 보낸다.
// 글(/guides…)은 언어별 공개 상태가 달라 src/lib/guides/publicIndex.ts 가 따로 다룬다.
// /wechat(zh 전용)은 미들웨어가 /zh/wechat 으로 리다이렉트하므로 여기에 넣지 않는다.
export type LocaleOnlyPage = { locale: string; fallback: string };

const LOCALE_ONLY_PAGES: Record<string, LocaleOnlyPage> = {
  '/about/facts': { locale: 'ko', fallback: '/about' },
};

export function localeOnlyPage(pathname: string): LocaleOnlyPage | undefined {
  return LOCALE_ONLY_PAGES[pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname];
}

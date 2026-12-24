/** 링크 태그에서 필요한 것만 */
export interface LinkLike {
  /** 브라우저가 풀어 준 전체 주소(HTMLAnchorElement.href) */
  href: string;
  target: string;
  download: boolean;
}

/** 마우스를 올려 둔 링크에서 미리 받을 주소(경로 + 검색어). 받지 말아야 할 링크면 null (순수). */
export function prefetchTarget(link: LinkLike, currentUrl: string): string | null {
  if (link.download || (link.target && link.target !== '_self')) return null;
  let to: URL;
  const here = new URL(currentUrl);
  try {
    to = new URL(link.href);
  } catch {
    return null;
  }
  if (to.origin !== here.origin) return null; // tel: · mailto: 는 origin 이 'null' 이라 여기서 빠진다
  if (/^\/(admin|api)(\/|$)/.test(to.pathname) || /\.[^/]+$/.test(to.pathname)) return null;
  const path = to.pathname + to.search;
  return path === here.pathname + here.search ? null : path;
}

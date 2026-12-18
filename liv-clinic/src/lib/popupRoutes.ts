/**
 * 팝업을 띄우지 않는 페이지인지 판정한다. 로케일이 빠진 경로(`/events/x`)를 받는다.
 *
 * 팝업을 누르면 이벤트 페이지로 가는데, 거기서 같은 팝업이 다시 떠서 이벤트 내용을 가렸다.
 * 이벤트 목록 · 상세 · 첫 방문 안내를 모두 제외한다.
 *
 * 칼럼·가이드(`/guides`)도 제외한다. 검색과 AI 검색에서 바로 들어오는 읽을거리인데 팝업이 제목과
 * 대표 사진을 덮었고, 구글이 팝업 그림을 글의 썸네일로 쓴 적이 있다(2026-12-18).
 */
const POPUP_HIDDEN_SECTIONS = ['/events', '/guides'];

export function isPopupHiddenPath(pathname: string): boolean {
  return POPUP_HIDDEN_SECTIONS.some((section) => pathname === section || pathname.startsWith(`${section}/`));
}

/**
 * 관리자 로그인 화면으로 간다. 헤더와 모바일 메뉴의 사람 모양 단추가 쓴다.
 *
 * 공개 화면에는 이 주소로 가는 링크(<a href>)를 두지 않는다. 검색 로봇이 링크를 따라가
 * robots.txt 로 막힌 주소를 크롤링했다(GSC "Blocked by robots.txt", 2026-12).
 * 단추의 onClick 으로만 옮기고, 주소도 조각으로 적어 스크립트 안에서 경로처럼 읽히지 않게 한다.
 */
const ADMIN_LOGIN_SEGMENTS = 'admin login';

export function adminLoginPath(): string {
  return ADMIN_LOGIN_SEGMENTS.split(' ').reduce((path, segment) => `${path}/${segment}`, '');
}

export function openAdminLogin(): void {
  window.location.assign(adminLoginPath());
}

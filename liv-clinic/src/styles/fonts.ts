import localFont from 'next/font/local';
import { preload } from 'react-dom';

// Pretendard Variable - 본문용 (한글/영문/키릴/라틴 diacritics)
// display: 'swap'으로 FOUT 방지 (Vercel Best Practice)
// Pretendard Variable(2MB) — globals.css에서 아랍어 페이지 폴백(html[lang="ar"] body)에만 쓰인다.
// preload를 켜면 모든 로케일이 2MB를 내려받으므로 끈다(브라우저가 필요할 때만 가져온다). 2026-09-05
export const pretendard = localFont({
  src: '../../public/fonts/PretendardVariable.woff2',
  variable: '--font-pretendard',
  weight: '300 700',
  display: 'swap',
  preload: false,
});

// Cormorant Garamond 와 Noto Sans Arabic 은 styles/webfonts.css 에 있다.
// 첫 화면 영문 제목 글꼴만 미리 받는다. 아랍어 글꼴(162KB)까지 미리 받으면 모든 언어의 첫 화면이 늦어진다.
export function preloadHeadingFont() {
  preload('/fonts/cormorant-garamond-latin.woff2', { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
}

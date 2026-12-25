/** 후기 날짜. 서버(UTC)와 방문자 브라우저의 시간대가 달라도 같은 글자가 나오게 한국 날짜로 고정한다. */
export function formatReviewDate(createdAt: string, locale: string): string {
  const date = new Date(createdAt);
  const options = { timeZone: 'Asia/Seoul' } as const;
  // 크롬에는 몽골어 날짜 자료가 없어 브라우저 언어로 바꿔 적는다. 몽골어 표기(2026.09.25)를 직접 만든다.
  if (locale === 'mn') return date.toLocaleDateString('sv', options).replaceAll('-', '.');
  try {
    return date.toLocaleDateString(locale, options);
  } catch {
    return date.toLocaleDateString('en', options);
  }
}

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

/**
 * 후기 본문에 달 lang 값. 저장된 locale 은 글을 쓴 페이지의 언어라 본문과 다를 수 있어 글자로 가린다.
 * 줄바꿈 규칙(globals.css)과 화면 낭독기가 이 값을 쓴다.
 */
export function reviewLang(content: string, locale: string): string {
  const hangul = count(content, /[가-힣]/g);
  const kana = count(content, /[\u3041-\u30ff]/g);
  if (hangul > 0 || kana > 0) return hangul >= kana ? 'ko' : 'ja';
  if (/[\u3400-\u9fff]/.test(content)) return locale.startsWith('zh') ? locale : 'zh';
  return /^(ko|ja|zh)/.test(locale) ? 'en' : locale;
}

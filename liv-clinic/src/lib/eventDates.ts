/**
 * 이벤트 날짜는 시각이 없는 'YYYY-MM-DD' 다. 방문자 시간대로 읽으면 미국에서 하루 이르게 나오고
 * 하루 일찍 끝난 것이 된다. 그래서 적힌 날짜 그대로 보여 주고, 끝났는지는 한국 날짜로 가른다.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 오늘 날짜(한국), 'YYYY-MM-DD' */
export function koreaToday(now: Date = new Date()): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

const DATE_LOCALES: Record<string, string> = { ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN' };

export function formatEventDate(
  day: string,
  locale: string,
  options: Pick<Intl.DateTimeFormatOptions, 'year' | 'month' | 'day'>,
): string {
  return new Date(day).toLocaleDateString(DATE_LOCALES[locale] ?? 'en-US', { ...options, timeZone: 'UTC' });
}

/** 기한 없이 하는 이벤트는 끝나는 날을 2099년으로 적는다. */
export function isOpenEnded(endDate: string): boolean {
  return endDate >= '2099';
}

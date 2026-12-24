/**
 * 홈 맨 위 띠에 쓰는 휴진 안내(한국어 화면 전용).
 * 날짜는 채팅이 쓰는 CHAT_CLOSED_DATES('YYYY-MM-DD', 한국 날짜)를 page.tsx가 읽어 넘긴다.
 */

const DAY_MS = 86_400_000;
const NOTICE_DAYS = 7;

export function kstDateKey(now: Date): string {
  return new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** 오늘부터 7일 뒤까지의 휴진일. 날짜순, 겹친 값 없이. */
export function closuresWithin(dates: readonly string[], today: string): string[] {
  const last = new Date(Date.parse(`${today}T00:00:00Z`) + NOTICE_DAYS * DAY_MS).toISOString().slice(0, 10);
  return [...new Set(dates)].filter((date) => date >= today && date <= last).sort();
}

export function closureText(dates: readonly string[]): string | null {
  if (dates.length === 0) return null;
  const label = (date: string, previous?: string) => {
    const [, month, day] = date.split('-').map(Number);
    return previous?.slice(0, 7) === date.slice(0, 7) ? `${day}일` : `${month}월 ${day}일`;
  };
  const first = dates[0];
  const last = dates[dates.length - 1];
  const consecutive = Date.parse(last) - Date.parse(first) === (dates.length - 1) * DAY_MS;
  if (dates.length >= 3 && consecutive) return `${label(first)}부터 ${label(last, first)}까지 쉽니다`;
  return `${dates.map((date, i) => label(date, dates[i - 1])).join(', ')}은 쉽니다`;
}

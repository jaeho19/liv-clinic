import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENTS, getEventStatus } from '../constants';
import { formatEventDate, koreaToday } from '../eventDates';

const ZONES = ['Asia/Seoul', 'UTC', 'America/Los_Angeles', 'Pacific/Auckland'];
const originalZone = process.env.TZ;
afterEach(() => {
  vi.useRealTimers();
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe('formatEventDate', () => {
  const numeric = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  const long = { year: 'numeric', month: 'long', day: 'numeric' } as const;

  it.each(ZONES)('%s 에서 보아도 적힌 날짜 그대로 나온다', (zone) => {
    process.env.TZ = zone;
    expect(formatEventDate('2026-07-01', 'en', numeric)).toBe('07/01/2026');
    expect(formatEventDate('2026-07-31', 'en', numeric)).toBe('07/31/2026');
    expect(formatEventDate('2026-12-01', 'ko', long)).toBe('2026년 12월 1일');
    expect(formatEventDate('2026-12-31', 'ja', long)).toBe('2026年12月31日');
  });
});

describe('getEventStatus — 한국 날짜로 끝난다', () => {
  const event = { ...EVENTS[0], startDate: '2026-12-01', endDate: '2026-12-31' };

  it.each(ZONES)('%s 에서도 마지막 날까지 진행 중이고 다음 날 끝난다', (zone) => {
    process.env.TZ = zone;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T23:59:00+09:00'));
    expect(koreaToday()).toBe('2026-12-31');
    expect(getEventStatus(event)).toBe('active');
    vi.setSystemTime(new Date('2027-01-01T00:01:00+09:00'));
    expect(koreaToday()).toBe('2027-01-01');
    expect(getEventStatus(event)).toBe('ended');
  });
});

describe('이벤트 화면', () => {
  // 방문자 시간대로 읽으면 미국에서 하루 이르게 나온다
  it('날짜를 직접 계산하지 않고 eventDates 를 쓴다', () => {
    const files = [
      'src/components/sections/EventCard.tsx',
      ...readdirSync(join(process.cwd(), 'src/app/[locale]/events'), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => `src/app/[locale]/events/${file}`),
    ];
    expect(files.length).toBeGreaterThan(4);
    for (const file of files) {
      const source = readFileSync(join(process.cwd(), file), 'utf8');
      expect(source, file).not.toMatch(/toLocaleDateString|setHours|new Date\(\w+\.(start|end)Date\)/);
    }
  });
});

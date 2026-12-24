import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator } from 'next-intl';
import ko from '@/messages/ko.json';
import ru from '@/messages/ru.json';

const state = vi.hoisted(() => ({ locale: 'ko', popups: [] as { id: string }[] }));

vi.mock('next-intl', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next-intl')>();
  const messages: Record<string, unknown> = {
    ko: (await import('@/messages/ko.json')).default,
    en: (await import('@/messages/en.json')).default,
  };
  return {
    ...actual,
    useLocale: () => state.locale,
    useTranslations: (namespace: string) =>
      actual.createTranslator({ locale: state.locale, messages: messages[state.locale] as never, namespace: namespace as never }),
  };
});
vi.mock('@/i18n/routing', () => ({
  Link: ({ children, ...rest }: Record<string, unknown>) => createElement('a', rest, children as never),
}));
vi.mock('@/hooks/usePopups', () => ({ usePopups: () => state.popups }));

import HomeFirstVisitSlimBanner from '../HomeFirstVisitSlimBanner';

const render = (closedDates: string[] = [], today = '2026-12-24') =>
  renderToStaticMarkup(createElement(HomeFirstVisitSlimBanner, { closedDates, today }));

describe('홈 띠', () => {
  beforeEach(() => {
    state.locale = 'ko';
    state.popups = [];
  });

  it('휴진일이 없으면 첫방문 안내로 간다', () => {
    const html = render();
    expect(html).toContain('href="/events/first-visit"');
    expect(html).toContain(ko.firstVisit.slimBanner.text);
    expect(html).not.toContain('쉽니다');
  });
  it('7일 안에 휴진일이 있으면 휴진 안내로 바뀐다', () => {
    const html = render(['2026-12-24', '2026-12-25', '2027-01-01']);
    expect(html).toContain('12월 24일, 25일은 쉽니다');
    expect(html).not.toContain('/events/first-visit');
  });
  it('외국어 화면은 휴진일이 있어도 채팅 안내를 그대로 둔다', () => {
    state.locale = 'en';
    const html = render(['2026-12-24']);
    expect(html).toContain('Live Chat Direct Booking');
    expect(html).not.toContain('쉽니다');
  });
  it('공지가 있으면 건수를 보이고 없으면 버튼을 그리지 않는다', () => {
    expect(render()).not.toContain('aria-haspopup');
    state.popups = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    expect(render()).toContain('공지 4건');
  });
});

describe('건수 표현', () => {
  it('러시아어는 수에 따라 꼴이 바뀐다', () => {
    const t = createTranslator({ locale: 'ru', messages: ru, namespace: 'firstVisit' });
    expect([1, 3, 5].map((count) => t('slimBanner.notices', { count }))).toEqual(['1 объявление', '3 объявления', '5 объявлений']);
  });
});

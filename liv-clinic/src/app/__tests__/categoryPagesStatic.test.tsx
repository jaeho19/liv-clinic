/**
 * 리프팅·안티에이징 첫 페이지가 정적으로 만들어지는 조건.
 *
 * params 는 Promise 다. 기다리지 않고 locale 을 꺼내면 undefined 가 되고, setRequestLocale(undefined) 가
 * 레이아웃이 정해 둔 언어를 지운다. 그러면 next-intl 이 요청 머리말에서 언어를 읽느라 페이지가 동적으로 바뀌어
 * 방문마다 서버 함수가 돈다(2026-12-24 확인).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prerender } from 'react-dom/static';
import { NextIntlClientProvider } from 'next-intl';
import en from '@/messages/en.json';
import ko from '@/messages/ko.json';

const { setRequestLocale } = vi.hoisted(() => ({ setRequestLocale: vi.fn() }));
vi.mock('next-intl/server', () => ({ setRequestLocale, getTranslations: vi.fn() }));

import AntiagingPage from '../[locale]/antiaging/page';
import LiftingPage from '../[locale]/lifting/page';

const MESSAGES = { ko, en } as const;

async function render(Page: typeof LiftingPage, locale: keyof typeof MESSAGES) {
  const { prelude } = await prerender(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="Asia/Seoul">
      <Page params={Promise.resolve({ locale })} />
    </NextIntlClientProvider>,
  );
  return new Response(prelude).text();
}

describe.each([
  ['lifting', LiftingPage],
  ['antiaging', AntiagingPage],
] as const)('/%s', (_name, Page) => {
  beforeEach(() => setRequestLocale.mockClear());

  it.each(['ko', 'en'] as const)('%s 주소의 언어를 next-intl 에 넘긴다', async (locale) => {
    const html = await render(Page, locale);
    expect(html).toContain('<h1');
    expect(setRequestLocale).toHaveBeenCalled();
    for (const [given] of setRequestLocale.mock.calls) expect(given).toBe(locale);
  });
});

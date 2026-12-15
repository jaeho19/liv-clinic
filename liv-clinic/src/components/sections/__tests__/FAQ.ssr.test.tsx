import { describe, it, expect, vi } from 'vitest';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ko from '@/messages/ko.json';

vi.mock('next-intl', async () => {
  const { default: messages } = await import('@/messages/ko.json');
  const lookup = (path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], messages);
  return { useTranslations: (ns: string) => (key: string) => String(lookup(`${ns}.${key}`)), useLocale: () => 'ko' };
});
vi.mock('framer-motion', () => {
  const strip = ({ initial, animate, exit, transition, whileInView, viewport, variants, ...rest }: Record<string, unknown>) => rest;
  const motion = new Proxy({}, { get: (_t, tag: string) => (props: Record<string, unknown>) => createElement(tag, strip(props)) });
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children) };
});
vi.mock('@/components/ui', () => ({ AnimateOnScroll: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));

import FAQ from '../FAQ';

const items = (ko as unknown as { faq: { items: Record<string, string> } }).faq.items;

describe('FAQ — 접힌 답도 서버 HTML 에 들어간다', () => {
  const html = renderToStaticMarkup(createElement(FAQ));
  it('주차 답(a5)이 처음 마크업에 있다', () => {
    expect(html).toContain(items.a5.slice(0, 15));
  });
  it('답 8개가 모두 있다', () => {
    for (let i = 1; i <= 8; i++) expect(html).toContain(items[`a${i}`].slice(0, 15));
  });
  it('닫힌 답은 보조 기술에서 숨는다', () => {
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(7);
  });
  it('질문 단추가 자기 답을 가리킨다', () => {
    const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1]);
    expect(controls).toHaveLength(8);
    expect(new Set(controls).size).toBe(8);
    for (const id of controls) expect(html).toContain(`id="${id}"`);
  });
});

describe('주차 안내 문구(D8)', () => {
  const parking = [items.a5, (ko as unknown as { contact: Record<string, string> }).contact.parkingInfo, (ko as unknown as { contact: Record<string, string> }).contact.freeParking].join(' ');
  it('받은 문안의 낱말이 들어 있다', () => {
    for (const w of ['지하 시설물', '1층 주차장', '전기차', 'SUV']) expect(parking).toContain(w);
  });
  it('「2시간 무료」는 어느 언어에도 남지 않는다', async () => {
    for (const locale of ['ko', 'en', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'ru', 'fr', 'mn', 'ar']) {
      const { default: m } = await import(`@/messages/${locale}.json`);
      const hit = JSON.stringify(m).match(/2시간 무료|2 hours free|2-hour free|free 2-hour|2 hours of free|2時間無料|2小时免费|2小時免費/i);
      expect(hit?.[0] ?? null, locale).toBeNull();
    }
  });
});

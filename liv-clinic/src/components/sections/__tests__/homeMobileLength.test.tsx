/** 휴대폰 홈 길이 — 화면에서만 줄이고 서버가 보내는 HTML에는 내용을 모두 남긴다(검색과 AI 검색용). */
import { describe, expect, it, vi } from 'vitest';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ko from '@/messages/ko.json';
import { featuredMediaNews } from '@/lib/data/mediaNewsData';

vi.mock('next-intl', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next-intl')>();
  const messages = (await import('@/messages/ko.json')).default;
  return {
    ...actual,
    useLocale: () => 'ko',
    useTranslations: (namespace: string) => actual.createTranslator({ locale: 'ko', messages, namespace: namespace as never }),
  };
});
vi.mock('framer-motion', () => {
  const strip = ({ initial, animate, exit, transition, whileInView, whileHover, viewport, variants, ...rest }: Record<string, unknown>) => rest;
  const motion = new Proxy({}, { get: (_t, tag: string) => (props: Record<string, unknown>) => createElement(tag, strip(props)) });
  return { motion, useInView: () => false, useReducedMotion: () => false };
});
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => createElement('img', { src, alt }) }));
vi.mock('@/i18n/routing', () => ({ Link: ({ children }: { children: ReactNode }) => createElement('a', null, children) }));
vi.mock('@/components/ui', () => {
  const Pass = ({ children }: { children: ReactNode }) => createElement(Fragment, null, children);
  return { AnimateOnScroll: Pass, StaggerChildren: Pass, StaggerItem: Pass, Button: Pass, ScrollLink: Pass };
});

import CoreValues from '../CoreValues';
import MediaNewsSection from '../MediaNewsSection';

describe('언론과 소식', () => {
  const html = renderToStaticMarkup(createElement(MediaNewsSection));

  it('6건이 모두 HTML에 있고 네 번째부터만 휴대폰에서 감춘다', () => {
    expect(featuredMediaNews.length).toBe(6);
    for (const card of featuredMediaNews) expect(html).toContain(card.title);
    const hidden = [...html.matchAll(/data-media-id="([^"]+)" class="([^"]*)"/g)].filter(([, , cls]) => cls.includes('max-sm:hidden'));
    expect(hidden.map(([, id]) => id)).toEqual(featuredMediaNews.slice(3).map((card) => card.id));
  });
  it('남은 건수를 버튼에 적는다', () => {
    expect(html).toContain('소식 3건 더 보기');
  });
});

describe('핵심 가치', () => {
  const html = renderToStaticMarkup(createElement(CoreValues));

  it('네 가지 설명이 모두 있고 사진은 한 자리에 겹쳐 휴대폰 길이를 늘리지 않는다', () => {
    const values = ko.sections.values;
    for (const { subtitle, description } of [values.natural, values.expertise, values.safety, values.tailored]) {
      expect(html).toContain(subtitle);
      expect(html).toContain(description);
    }
    expect(html.match(/aspect-\[5\/4\]/g)).toHaveLength(1);
    expect(html.match(/class="absolute inset-0 transition-opacity[^"]*"/g)).toHaveLength(4);
  });
});

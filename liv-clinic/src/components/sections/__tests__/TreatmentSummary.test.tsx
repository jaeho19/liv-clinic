import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';

let locale = 'ko';
vi.mock('next-intl', async () => {
  const { default: ko } = await import('@/messages/ko.json');
  const lookup = (path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], ko);
  return { useLocale: () => locale, useTranslations: (ns: string) => (key: string) => String(lookup(`${ns}.${key}`)) };
});

import TreatmentSummary from '../TreatmentSummary';

const props = {
  name: '울쎄라피 프라임',
  intro: '초음파로 피부 깊은 층을 자극하는 리프팅입니다.',
  facts: [
    { label: '시술 시간', value: '60-90분' },
    { label: '마취', value: '마취 크림 (30분)' },
  ],
  priceFrom: '780,000',
};

describe('TreatmentSummary', () => {
  it('한국어에서 문장으로 나온다', () => {
    locale = 'ko';
    const html = renderToStaticMarkup(createElement(TreatmentSummary, props));
    expect(html).toContain('data-ai-summary');
    expect(html).toContain('한눈에 보기');
    expect(html).toContain('울쎄라피 프라임: 초음파로 피부 깊은 층을 자극하는 리프팅입니다.');
    expect(html).toContain('시술 시간은 60-90분');
    expect(html).toContain('780,000원부터');
    expect(html).toContain('1회 기준, 부가세 별도');
  });

  it('받침에 따라 조사를 고른다', () => {
    locale = 'ko';
    const html = renderToStaticMarkup(createElement(TreatmentSummary, props));
    expect(html).toContain('마취는 마취 크림 (30분)');
    expect(html).not.toContain('마취은');
  });

  it('소개 문장의 태그를 걷어 내고 마침표로 끝낸다', () => {
    locale = 'ko';
    const html = renderToStaticMarkup(
      createElement(TreatmentSummary, { ...props, intro: '덴서티는 <strong>고주파(RF)</strong> 에너지로<br/>진피층을 자극하는 장비', facts: [], priceFrom: undefined }),
    );
    expect(html).toContain('울쎄라피 프라임: 덴서티는 고주파(RF) 에너지로 진피층을 자극하는 장비.');
    expect(html).not.toContain('&lt;strong');
    expect(html).not.toContain('원부터');
  });

  it('priceId 를 주면 가격표의 가장 낮은 줄을 이름과 함께 쓴다', () => {
    locale = 'ko';
    const html = renderToStaticMarkup(createElement(TreatmentSummary, { ...props, priceFrom: undefined, priceId: 'shurink' }));
    // 가장 낮은 금액이 어느 줄의 것인지 가격표의 이름 그대로 같이 적는다
    expect(html).toContain('가격은 200,000원부터입니다(슈링크 레이저 300샷, 1회 기준, 부가세 별도).');
  });

  it('priceRow 를 주면 가장 낮은 줄 대신 그 줄을 쓴다', () => {
    locale = 'ko';
    // 색소 치료 가격표의 가장 낮은 줄은 점 제거(개당)다 — 대표 가격으로는 1회 시술 줄을 짚는다
    const html = renderToStaticMarkup(
      createElement(TreatmentSummary, { ...props, priceFrom: undefined, priceId: 'pigmentation', priceRow: 'dualToning.single' }),
    );
    expect(html).toContain('가격은 150,000원부터입니다(');
    expect(html).not.toContain('10,000원부터');
  });

  it('문단은 한 덩어리 글자로 나간다(서버 HTML 에서 끊기지 않음)', () => {
    locale = 'ko';
    const html = renderToString(createElement(TreatmentSummary, props));
    expect(html).toContain('시술 시간은 60-90분, 마취는 마취 크림 (30분)입니다. 가격은 780,000원부터입니다(1회 기준, 부가세 별도).');
  });

  it('다른 언어에서는 아무것도 내지 않는다', () => {
    locale = 'en';
    expect(renderToStaticMarkup(createElement(TreatmentSummary, props))).toBe('');
  });
});

/**
 * 리브 CRM 이 승인해 올린 금액이 화면에 그대로 나오는지 — 시술 페이지 가격표, /pricing, 첫방문 체험가.
 * 환경은 node 라 react-dom/server 로 정적 마크업을 만들어 본다. next-intl 은 실제 ko 메시지를 읽는 얇은 목.
 * 금액이 없으면(052 적용 전 · CRM 이 올리지 않음) 지금 화면과 글자 하나까지 같아야 한다.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { PriceAmountsProvider } from '../PriceAmountsProvider';
import PriceTable from '@/components/ui/PriceTable';
import PricingGuide from '@/components/sections/PricingGuide';
import FirstVisitTrialSection from '@/components/sections/FirstVisitTrialSection';
import type { PriceAmounts } from '@/lib/prices/amounts';

vi.mock('next-intl', async () => {
  const { default: ko } = await import('@/messages/ko.json');
  const lookup = (obj: unknown, path: string): string => {
    const value = path.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), obj);
    if (typeof value !== 'string') throw new Error(`missing message: ${path}`);
    return value;
  };
  return {
    useTranslations: (namespace: string) => (key: string) => lookup(ko, `${namespace}.${key}`),
    useLocale: () => 'ko',
  };
});

vi.mock('@/components/ui/AnimateOnScroll', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/ui', () => ({
  AnimateOnScroll: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Breadcrumb: () => null,
  Button: ({ children }: { children: ReactNode }) => <button type="button">{children}</button>,
  ScrollLink: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock('@/i18n/routing', () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock('@/components/sections/InternationalPricingNote', () => ({ default: () => null }));

const render = (node: ReactNode, amounts: PriceAmounts = {}) =>
  renderToStaticMarkup(<PriceAmountsProvider amounts={amounts}>{node}</PriceAmountsProvider>);

describe('시술 페이지 가격표', () => {
  it('CRM 금액이 없으면 코드 금액, 있으면 그 줄만 CRM 금액', () => {
    const plain = render(<PriceTable treatmentId="shurink" />);
    expect(plain).toContain('300,000원 ~');
    const crm = render(<PriceTable treatmentId="shurink" />, { 'shurink.shurinkLaser.shot600': 350000 });
    expect(crm).toContain('350,000원 ~');
    expect(crm).not.toContain('300,000원 ~');
    expect(crm).toContain('200,000원 ~'); // 300샷은 그대로
    expect(crm.replace('350,000원 ~', '300,000원 ~')).toBe(plain);
  });
});

describe('/pricing 가격 안내', () => {
  it('CRM 금액이 없으면 번역 문자열 그대로, 있으면 그 줄만 같은 꼴로', () => {
    const plain = render(<PricingGuide />);
    expect(plain).toContain('>55만원~<');
    const crm = render(<PricingGuide />, { 'guide.filler.imported': 600000, 'ulthera.name.fullFace': 1600000 });
    expect(crm).toContain('>60만원~<');
    expect(crm).toContain('>160만원~<');
    expect(crm).not.toContain('>55만원~<');
    expect(crm).not.toContain('>156만원~<');
    expect(crm.replace('>60만원~<', '>55만원~<').replace('>160만원~<', '>156만원~<')).toBe(plain);
  });
});

describe('첫방문 체험가', () => {
  it('바뀐 체험가는 새 금액으로 보이고 그 줄의 할인율 배지는 숨긴다', () => {
    const plain = render(<FirstVisitTrialSection />);
    expect(plain).toContain('990,000');
    expect(plain).toContain('-33%');
    const crm = render(<FirstVisitTrialSection />, { 'trial.ulthera300': 1000000 });
    expect(crm).toContain('1,000,000');
    expect(crm).not.toContain('990,000');
    expect(crm).not.toContain('-33%');
    expect(crm).toContain('-47%'); // 다른 줄의 배지는 그대로
    expect(crm).toContain('1,470,000'); // 정가는 그대로
  });
});

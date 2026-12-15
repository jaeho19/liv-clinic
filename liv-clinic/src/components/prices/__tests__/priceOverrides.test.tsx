/**
 * 리브 CRM 이 승인해 올린 금액이 화면에 그대로 나오는지 — 시술 페이지 가격표, /pricing, 첫방문 체험가.
 * 환경은 node 라 react-dom/server 로 정적 마크업을 만들어 본다. next-intl 은 실제 ko 메시지를 읽는 얇은 목.
 * 금액이 없으면(052 적용 전 · CRM 이 올리지 않음) 지금 화면과 글자 하나까지 같아야 한다.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { PriceAmountsProvider } from '../PriceAmountsProvider';
import PriceTable from '@/components/ui/PriceTable';
import PricingGuide from '@/components/sections/PricingGuide';
import FirstVisitTrialSection from '@/components/sections/FirstVisitTrialSection';
import { GuidePriceSection } from '@/components/sections/GuidePriceTable';
import type { PriceAmounts } from '@/lib/prices/amounts';
import { PRICING, PRICING_ORDER } from '@/lib/pricing';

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
    const crm = render(<PricingGuide />, { 'guide.filler.imported': 600000, 'ulthera.name.shot600': 2600000 });
    expect(crm).toContain('>60만원~<');
    expect(crm).toContain('>260만원~<');
    expect(crm).not.toContain('>55만원~<');
    expect(crm).not.toContain('>250만원~<');
    // 같은 금액 키가 아래 전체 가격표(시술 페이지와 같은 표)에도 걸린다
    expect(crm).toContain('>2,600,000원 ~<');
    expect(crm.replace('>60만원~<', '>55만원~<').replace('>260만원~<', '>250만원~<').replace('>2,600,000원 ~<', '>2,500,000원 ~<')).toBe(plain);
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

describe('/pricing 전체 가격표 (시술 페이지의 가격을 한곳에)', () => {
  const priced = Object.values(PRICING).flatMap((t) => t.groups.flatMap((g) => g.rows)).filter((r) => r.price);

  it('가격 안내에 12개 시술의 가격이 모두 나온다', () => {
    // 금액이 있는 줄 수 — 슈링크 표의 '울쎄라 레이저' 두 줄을 뺀 뒤 48줄, 같은 날 울쎄라 3줄 · 제모 4줄로 바꿔 50줄(2026-12-15)
    const html = render(<PricingGuide fx={null} />);
    expect(priced).toHaveLength(50);
    for (const r of priced) expect(html).toContain(`${r.price}원 ~`);
    expect(html.match(/\d{1,3}(?:,\d{3})+원 ~/g)?.length).toBe(50);
    expect(html).toMatch(/2026년 12월 기준/);
    expect(html).toContain('부가세 별도');
  });

  it('기준일은 한 덩어리 글자로 나간다(서버 HTML 에서 끊기지 않음)', () => {
    const html = renderToString(<PriceAmountsProvider amounts={{}}><PricingGuide fx={null} /></PriceAmountsProvider>);
    expect(html).toContain('2026년 12월 기준 · 1회 기준 · 부가세 별도');
  });

  it('표에 올리는 시술 순서가 가격 데이터와 어긋나지 않는다', () => {
    expect([...PRICING_ORDER].sort()).toEqual(Object.keys(PRICING).sort());
  });

  it('CRM 금액은 전체 가격표의 그 줄에도 반영된다', () => {
    const plain = render(<PricingGuide fx={null} />);
    const crm = render(<PricingGuide fx={null} />, { 'shurink.shurinkLaser.shot600': 350000 });
    expect(plain).not.toContain('>350,000원 ~<');
    expect(crm).toContain('>350,000원 ~<');
    expect(crm.replace('>350,000원 ~<', '>300,000원 ~<')).toBe(plain);
  });
});

describe('필러 · 샤넬주사 가격표 (2026-12-15 병원 확인)', () => {
  it('샤넬주사는 스킨부스터 표에 있고 필러 표에는 금액 줄이 없다', () => {
    const skinbooster = render(<PriceTable treatmentId="skinbooster" />);
    expect(skinbooster).toContain('샤넬주사');
    expect(skinbooster).toContain('>3cc<');
    expect(PRICING.filler.groups.flatMap((g) => g.rows).filter((r) => r.price)).toHaveLength(0);
  });
  it('필러 페이지는 가격 안내의 필러 줄(국산 · 국산 프리미엄 · 수입)을 그대로 보여 준다', () => {
    const html = render(<GuidePriceSection categoryId="filler" />);
    for (const s of ['국산', '국산 프리미엄', '수입', '>20만원~<', '>30만원~<', '>55만원~<']) expect(html).toContain(s);
    expect(html).not.toContain('샤넬주사');
    const crm = render(<GuidePriceSection categoryId="filler" />, { 'guide.filler.imported': 600000 });
    expect(crm).toContain('>60만원~<');
  });
});

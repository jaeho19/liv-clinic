import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { LOCALES } from '@/i18n/routing';
import { CHECKIN_COPY, CHECKIN_LANGUAGE_NAMES } from '@/lib/crm/checkinCopy';
import { intakeChoicesFor } from '@/lib/crm/intakeChoices';
import CheckinForm from './CheckinForm';

/**
 * /{locale}/checkin — 접수 양식(리브 CRM 7번 묶음, 리브 CRM 저장소 docs/HANDOFF.md §7.31).
 *
 * 새 환자가 접수대의 QR(자기 휴대폰)이나 태블릿(?desk=1: 다 쓰면 처음 화면으로 돌아감)으로 연다. 짧은 주소 /checkin 은
 * 미들웨어가 기기 언어의 /{locale}/checkin 으로 보낸다. 적은 것은 리브 CRM 전달함에만 넣는다(src/app/api/checkin).
 * (viewer) 루트 레이아웃 아래라 헤더 · 푸터 · 팝업 · 채팅 위젯 · 분석 스크립트가 없다. 검색에 잡히지 않게 noindex, 사이트맵에도 넣지 않는다.
 * 문구는 lib/crm/checkinCopy.ts(11개 언어, 초안).
 */

type Params = Promise<{ locale: string }>;

const CHECKIN_PAGE_CSS = 'body{background-color:color-mix(in srgb,var(--color-primary) 12%,#fff)!important;color:var(--color-mono)!important}';

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#f6f3f1',
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  const copy = CHECKIN_COPY[locale] ?? CHECKIN_COPY.en;
  return { title: copy.metaTitle, description: copy.intro, robots: { index: false, follow: false } };
}

export default async function CheckinPage({ params }: { params: Params }) {
  const { locale } = await params;
  const copy = CHECKIN_COPY[locale];
  if (!copy) notFound();
  setRequestLocale(locale);
  const languages = LOCALES.map((code) => ({ locale: code, name: CHECKIN_LANGUAGE_NAMES[code] ?? code }));
  return (
    <>
      <style>{CHECKIN_PAGE_CSS}</style>
      <CheckinForm locale={locale} copy={copy} choices={[...intakeChoicesFor(locale)]} languages={languages} />
    </>
  );
}

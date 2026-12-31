import { getTranslations } from 'next-intl/server';
import { buildLocalizedMetadata } from '@/lib/pageMeta';
import { generateWebPageSchema, safeJsonLd } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'contact', '/contact');
}

export default async function ContactLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [tMeta, tCommon, tNav] = await Promise.all([
    getTranslations({ locale, namespace: 'metaSeo' }),
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'nav' }),
  ]);
  // 상담 예약 페이지라는 것과 사이트 안의 자리(홈 > 상담 예약)를 검색엔진과 AI 검색에 알린다.
  // 병원 연락처·주소·진료시간은 모든 페이지에 실리는 MedicalClinic 항목에 이미 있다.
  const pageSchema = generateWebPageSchema({
    path: '/contact',
    title: tMeta('contact.title'),
    description: tMeta('contact.description'),
    locale,
    type: 'ContactPage',
    breadcrumbs: [
      { name: tCommon('home'), url: '/' },
      { name: tNav('contact'), url: '/contact' },
    ],
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(pageSchema) }} />
      {children}
    </>
  );
}

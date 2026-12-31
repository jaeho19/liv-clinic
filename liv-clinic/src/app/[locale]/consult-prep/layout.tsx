import { getTranslations } from 'next-intl/server';
import { generatePageMetadata, generateWebPageSchema, getSiteName, safeJsonLd } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'consultPrep' });
  return generatePageMetadata({
    locale,
    path: '/consult-prep',
    title: `${t('title')} | ${getSiteName(locale)}`,
    description: t('disclaimer'),
  });
}

export default async function ConsultPrepLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [t, tCommon] = await Promise.all([
    getTranslations({ locale, namespace: 'consultPrep' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  const pageSchema = generateWebPageSchema({
    path: '/consult-prep',
    title: `${t('title')} | ${getSiteName(locale)}`,
    description: t('disclaimer'),
    locale,
    breadcrumbs: [
      { name: tCommon('home'), url: '/' },
      { name: t('title'), url: '/consult-prep' },
    ],
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(pageSchema) }} />
      {children}
    </>
  );
}

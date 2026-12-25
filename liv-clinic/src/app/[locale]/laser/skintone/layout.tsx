import { buildLaserLeafSchemas } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

export default async function SkintoneLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const schemas = await buildLaserLeafSchemas({ locale, id: 'skintone' });

  return (
    <>
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      {children}
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'laserSkintone', '/laser/skintone');
}

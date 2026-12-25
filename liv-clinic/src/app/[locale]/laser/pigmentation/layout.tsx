import { buildLaserLeafSchemas } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

export default async function PigmentationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const schemas = await buildLaserLeafSchemas({ locale, id: 'pigmentation' });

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
  return buildLocalizedMetadata(locale, 'laserPigmentation', '/laser/pigmentation');
}

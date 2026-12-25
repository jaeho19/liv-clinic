import { buildLaserLeafSchemas } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

export default async function VascularLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const schemas = await buildLaserLeafSchemas({ locale, id: 'vascular' });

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

// 메타데이터 — 다른 레이저 페이지처럼 metaSeo.laserVascular(11개 로케일) 기준.
// 기존 방식은 시술 본문 설명(zh 21자·ja 31자)을 그대로 meta description으로 써 Bing에 "짧은 설명"으로 잡혔다.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'laserVascular', '/laser/vascular');
}

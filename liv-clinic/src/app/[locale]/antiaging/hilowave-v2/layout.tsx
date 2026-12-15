// Design Ref: §2 — 비교용 풀 컴포넌트 버전 SEO
import { localizedWebPageSchema } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';

const PATH = '/antiaging/hilowave-v2';
// 글자판은 본 페이지(/antiaging/hilowave)의 다른 모양이다. 검색에는 본 페이지 하나만 대표로 알린다.
const CANONICAL_PATH = '/antiaging/hilowave';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const meta = await buildLocalizedMetadata(locale, 'hilowaveV2', PATH);
  // 내용이 본 페이지와 겹친다 — 대표 주소(canonical)와 언어별 주소를 본 페이지로 돌린다.
  const main = await buildLocalizedMetadata(locale, 'hilowave', CANONICAL_PATH);
  return { ...meta, alternates: main.alternates };
}

export default async function HiloWaveV2Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const pageSchema = await localizedWebPageSchema({
    locale,
    metaKey: 'hilowaveV2',
    path: PATH,
    type: 'MedicalWebPage',
    breadcrumbs: [
      { home: true },
      { navKey: 'antiaging', url: '/antiaging' },
      { navKey: 'hilowaveV2', url: PATH },
    ],
  });
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema) }}
      />
      {children}
    </>
  );
}

import { getTranslations } from 'next-intl/server';
import { generatePhysicianSchema, BASE_URL } from '@/lib/seo';
import { localizedWebPageSchema } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';
import { KIM_JOURNAL_PUBLICATIONS, KIM_THESIS } from '@/lib/doctors/kimAcademic';

// 의료진 데이터 (서버 컴포넌트에서 스키마 생성용)
// 번역이 필요 없는 값만 둔다. 이름·직함·약력·자격은 화면과 같은 메시지(sections.doctors.*)에서 읽는다.
const doctorsSchemaData = {
  kim: {
    id: 'dr-kim',
    nameEn: 'Sooyoung Kim, M.D.',
    image: '/images/doctor/doctor-main.jpg',
  },
};

type DoctorKey = keyof typeof doctorsSchemaData;

/**
 * 로케일별 의료진 스키마 데이터 — 화면에 보이는 약력을 그대로 쓴다.
 *
 * 학력은 화면에 「고려대학교 의과대학 졸업」 등 문장 꼴로 나간다(2026-12-15 병원 확인: 고려대학교).
 * 구조화 데이터의 alumniOf 는 기관 이름을 받는 칸이라 문장 꼴 학력은 넣지 않는다.
 */
async function localizedDoctorData(locale: string, key: DoctorKey) {
  const base = doctorsSchemaData[key];

  const t = await getTranslations({ locale });
  return {
    ...base,
    name: t(`sections.doctors.${key}.name`),
    title: t(`sections.doctors.${key}.title`),
    specialty: t(`sections.doctors.${key}.specialty`),
    philosophy: t(`sections.doctors.${key}.philosophy`),
    education: [] as string[],
    experience: t.raw(`sections.doctors.${key}.experience`) as string[],
    certifications: t.raw(`sections.doctors.${key}.certifications`) as string[],
    specialties: t.raw(`sections.doctors.${key}.specialties`) as string[],
    // 논문 목록은 화면과 같은 원본에서(학술지 4편 + 학위논문 1편). 기관·학위 이름은 로케일별.
    publications: [
      ...KIM_JOURNAL_PUBLICATIONS,
      {
        ...KIM_THESIS,
        institution: t(`sections.doctors.${key}.academic.thesisInstitution`),
        degree: t(`sections.doctors.${key}.academic.thesisDegree`),
      },
    ],
  };
}

export default async function StaffLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // 의료진 스키마 생성 (약력·경력·소속 병원명 모두 로케일별)
  const kimData = await localizedDoctorData(locale, 'kim');
  const kimSchema = generatePhysicianSchema(kimData, { locale });

  // ProfilePage 스키마 (로케일별 title/description/breadcrumb, mainEntity로 의료진 연결)
  const pageSchema = await localizedWebPageSchema({
    locale,
    metaKey: 'staff',
    path: '/about/staff',
    type: 'ProfilePage',
    breadcrumbs: [
      { home: true },
      { navKey: 'about', url: '/about' },
      { navKey: 'aboutStaff', url: '/about/staff' },
    ],
    mainEntity: [
      { '@id': `${BASE_URL}/about/staff#dr-kim` },
    ],
  });

  return (
    <>
      {/* Physician Schema - 김수영 원장 */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(kimSchema) }}
      />
      {/* ProfilePage Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema) }}
      />
      {children}
    </>
  );
}

// 메타데이터 생성
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return buildLocalizedMetadata(locale, 'staff', '/about/staff');
}

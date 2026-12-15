import { getTranslations } from 'next-intl/server';
import { generatePhysicianSchema, BASE_URL } from '@/lib/seo';
import { localizedWebPageSchema } from '@/lib/schemaI18n';
import { buildLocalizedMetadata } from '@/lib/pageMeta';
import { KIM_JOURNAL_PUBLICATIONS, KIM_THESIS } from '@/lib/doctors/kimAcademic';

// 의료진 데이터 (서버 컴포넌트에서 스키마 생성용)
const doctorsSchemaData = {
  kim: {
    id: 'dr-kim',
    name: '김수영',
    nameEn: 'Sooyoung Kim, M.D.',
    title: '대표원장',
    specialty: '비수술 리프팅 전문',
    philosophy: '자연스러움을 추구하는 섬세한 시술로, 환자분의 본연의 아름다움을 끌어올립니다.',
    image: '/images/doctor/doctor-main.jpg',
    education: [
      '한양대학교 의과대학 졸업',
      '고려대학교 대학원 의학석사',
    ],
    experience: [
      '리브성형외과 대표원장 (現)',
      '고려대학교 안암병원 성형외과 외래교수 역임',
      '고려대학교 안암병원 성형외과 전공의',
      '고려대학교 안암병원 성형외과 임상강사',
    ],
    certifications: [
      '성형외과 전문의',
      '대한성형외과의사회 정회원',
      '대한성형외과학회 정회원',
      '대한미용성형외과학회 정회원',
      '최소침습성형외과학회 정회원',
      'APTOS International 인증의',
    ],
    specialties: ['울쎄라피 프라임 리프팅', '써마지 리프팅', '복합 리프팅 시술', '안티에이징 프로그램'],
  },
};

type DoctorKey = keyof typeof doctorsSchemaData;

/**
 * 로케일별 의료진 스키마 데이터.
 *
 * All languages reuse the visible biography. Kim's conflicting education sources
 * require owner verification; omit that claim from JSON-LD without choosing a school.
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

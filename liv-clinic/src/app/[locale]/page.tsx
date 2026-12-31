import { preload } from 'react-dom';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { Hero, HomeFirstVisitSlimBanner } from '@/components/sections';
import { getClosedDates } from '@/lib/chat/businessHours';
import { kstDateKey } from '@/lib/closureNotice';
import { FACE_ZONE_TREATMENTS } from '@/lib/data/faceZones.generated';
import { faceMapCopyFor } from '@/lib/faceMap/copy';

// 동적 임포트 - below-fold 섹션 지연 로드 (Vercel Best Practice: bundle-dynamic-imports)
// Hero + HomeFirstVisitSlimBanner만 정적 import (LCP 영역 / 헤더 직하 즉시 노출).
// 나머지는 코드 스플리팅으로 초기 번들 감소
// Design Ref: §6.1 — SlimBanner 정적(D6) 유지. HomePromo는 사용자 결정으로 미사용.
// 얼굴 지도를 쓰는 언어(FACE_MAP_LOCALES)에서만 부른다. 서버가 HTML로 그리므로 첫 화면에 바로 보인다.
const FaceMap = dynamic(() => import('@/components/sections/FaceMap/FaceMap'), { ssr: true });
const FaceStudio = dynamic(() => import('@/components/sections/FaceMap/FaceStudio'), { ssr: true });
const CoreValues = dynamic(() => import('@/components/sections/CoreValues'), { ssr: true });
const ConcernPathways = dynamic(() => import('@/components/sections/ConcernPathways'), { ssr: true });
const Signature = dynamic(() => import('@/components/sections/Signature'), { ssr: true });
const Doctor = dynamic(() => import('@/components/sections/Doctor'), { ssr: true });
const SpaceBand = dynamic(() => import('@/components/sections/SpaceBand'), { ssr: true });
const ReviewsSection = dynamic(() => import('@/components/sections/ReviewsSection'), { ssr: true });
const MediaNewsSection = dynamic(() => import('@/components/sections/MediaNewsSection'), { ssr: true });
const Equipment = dynamic(() => import('@/components/sections/Equipment'), { ssr: true });
// TODO: 인스타그램 연동 구현 후 다시 활성화
// const InstagramFeed = dynamic(() => import('@/components/sections/InstagramFeed'), { ssr: true });

// TODO: 실제 전후 사진 확보 후 다시 활성화
// const BeforeAfterShowcase = dynamic(
//   () => import('@/components/sections/BeforeAfterShowcase'),
//   { ssr: true }
// );

const Location = dynamic(() => import('@/components/sections/Location'), { ssr: true });

/**
 * 홈 정보 위계 (2026-08 IA 개선 — docs/02-design/features/marketing-attribution.design.md §6):
 * 1 핵심 메시지·CTA(배너+Hero) → 2 선택 근거(CoreValues) → 3 고민별 진입(ConcernPathways)
 * → 4 대표 프로그램(Signature) → 5 원장 전문성(Doctor) → 6 후기(Reviews)
 * → 7 의료정보·미디어(MediaNews) → 8 장비(Equipment, 하단 이동) → 9 위치·상담(Location)
 * 얼굴 지도를 쓰는 언어(2026-12): 배너 → 얼굴 지도(핵심 메시지 + 고민별 진입)와 페이스 스튜디오(프로그램 소개) → 원장 → 병원 공간 영상 → 선택 근거
 * → 국내·해외 안내 → 대표 프로그램 → 후기 → 미디어 → 장비 → 위치. 가상 인물의 분석 화면 다음에 실제 의사와 실제 공간이 나온다.
 * 장비를 히어로 직후에서 하단으로 옮겨 '장비 중심 병원' 인상 대신 고민·시술 중심으로 재배열.
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // The page can render concurrently with its layout. Reject missing asset paths
  // here as well, before client sections ask next-intl for request headers.
  if (!routing.locales.includes(locale as Locale)) notFound();
  setRequestLocale(locale);

  const faceMap = faceMapCopyFor(locale);
  const treatments = FACE_ZONE_TREATMENTS[locale as Locale];
  if (faceMap && treatments) {
    // 첫 화면 얼굴 그림. HTML 뒤쪽에 있어 그냥 두면 늦게 받기 시작한다. 조건은 FaceMap.tsx 의 WIDE 와 같다
    preload('/images/face-scan/wide-intro.webp', { as: 'image', fetchPriority: 'high', media: '(min-width: 821px) and (min-height: 560px)' });
    preload('/images/face-scan/compact-intro.webp', { as: 'image', fetchPriority: 'high', media: 'not all and (min-width: 821px) and (min-height: 560px)' });
  }

  return (
    <>
      <HomeFirstVisitSlimBanner closedDates={[...getClosedDates()]} today={kstDateKey(new Date())} />
      {faceMap && treatments ? (
        <>
          <FaceMap
            copy={faceMap}
            treatments={treatments}
            heading={(await getTranslations('heroSeo'))('h1')}
            studio={faceMap.studio && <FaceStudio copy={faceMap.studio} />}
          />
          <Doctor />
          <SpaceBand />
          <CoreValues />
          <ConcernPathways pathsOnly />
          <Signature />
        </>
      ) : (
        <>
          <Hero />
          <CoreValues />
          <ConcernPathways />
          <Signature />
          <Doctor />
        </>
      )}
      <ReviewsSection />
      <MediaNewsSection />
      {/* TODO: 인스타그램 연동 구현 후 다시 활성화 */}
      {/* <InstagramFeed /> */}
      {/* TODO: 실제 전후 사진 확보 후 다시 활성화 */}
      {/* <BeforeAfterShowcase /> */}
      <Equipment />
      <Location />
    </>
  );
}

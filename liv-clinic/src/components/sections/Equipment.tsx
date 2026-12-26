'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { AnimateOnScroll } from '@/components/ui';
import { Link } from '@/i18n/routing';
import { trackEquipmentView } from '@/lib/analytics-events';
import { optimizedImageUrl } from '@/lib/optimizedImageUrl';
import WavelengthPanel from '@/components/treatment/WavelengthPanel';

// Lazy Loading을 위한 Intersection Observer 훅 (성능 최적화)
function useImageLazy(threshold = 0.1) {
  const [isInView, setIsInView] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const imgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInView(true);
            observer.disconnect();
          }
        });
      },
      { threshold, rootMargin: '100px' }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, [threshold]);

  const handleLoad = useCallback(() => setIsLoaded(true), []);

  return { imgRef, isInView, isLoaded, handleLoad };
}

interface DeviceItem {
  id: string;
  title: string;
  subTitle: string;
  desc: string;
  /** 없으면 사진 자리에 파장을 적는다 */
  image?: string;
  nanometers?: readonly number[];
  link: string;
  learnMore: string;
  translationKey: string;
}

// 10개 장비 목록 설정 (번역 키와 함께)
const devicesConfig = [
  { id: '01', title: 'Ultherapy Prime', translationKey: 'ultherapy', image: '/images/equipment/ultherapy.png', link: '/lifting/ulthera' },
  { id: '02', title: 'Thermage FLX', translationKey: 'thermage', image: '/images/equipment/thermage-flx.png', link: '/lifting/thermage' },
  { id: '03', title: 'Onda', translationKey: 'onda', image: '/images/equipment/onda.png', link: '/lifting/onda' },
  { id: '04', title: 'Density', translationKey: 'density', image: '/images/equipment/density.png', link: '/lifting/density' },
  { id: '05', title: 'Shurink', translationKey: 'shurink', image: '/images/equipment/shurink.png', link: '/lifting/shurink' },
  { id: '06', title: 'Potenza', translationKey: 'potenza', image: '/images/equipment/potenza.png', link: '/laser' },
  { id: '07', title: 'Clarity II', translationKey: 'clarity', image: '/images/equipment/clarity-ii.png', link: '/laser' },
  { id: '08', title: 'PicoLO', translationKey: 'lucas', nanometers: [532, 1064], link: '/laser' },
  { id: '09', title: 'CO2 Laser', translationKey: 'co2', image: '/images/equipment/processed/equipment_co2.png', link: '/laser' },
  { id: '10', title: 'Ulblanc', translationKey: 'ulblanc', image: '/images/equipment/ulblanc.png', link: '/antiaging/skincare' },
];

export default function Equipment() {
  const t = useTranslations('sections.equipment');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // 번역된 장비 데이터 생성
  const devices: DeviceItem[] = devicesConfig.map(config => ({
    ...config,
    subTitle: t(`devices.${config.translationKey}.subTitle`),
    desc: t(`devices.${config.translationKey}.desc`),
    learnMore: t('learnMore'),
  }));

  // ============================================
  // 애니메이션 일시정지/자동재생 상태 관리
  // ============================================
  const [isPaused, setIsPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const resumeTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ============================================
  // 클릭 시 일시정지 → 3초 후 자동 재생
  // ============================================
  const handleTrackClick = () => {
    // 기존 타이머가 있으면 취소
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
    }

    // 일시정지
    setIsPaused(true);

    // 3초 후 자동으로 다시 재생
    resumeTimerRef.current = setTimeout(() => {
      setIsPaused(false);
    }, 3000);
  };

  // ============================================
  // 애니메이션 상태 변경 시 style 업데이트
  // ============================================
  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.style.animationPlayState = isPaused ? 'paused' : 'running';
    }
  }, [isPaused]);

  // 컴포넌트 언마운트 시 타이머 정리
  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  return (
    <section
      className="relative overflow-hidden py-20 md:py-32"
      style={{
        background: 'linear-gradient(180deg, #f6f6f6 0%, #faf8f7 50%, #f5f0ed 100%)',
      }}
    >
      {/* ============================================ */}
      {/* CSS @keyframes 정의 - 무한 스크롤 애니메이션 */}
      {/* 30초 동안 오른쪽에서 왼쪽으로 이동 후 반복 */}
      {/* ============================================ */}
      <style jsx>{`
        @keyframes scrollLeft {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }

        .infinite-scroll-track {
          display: flex;
          width: fit-content;
          /* 30초 동안 부드럽게 이동, 무한 반복 */
          animation: scrollLeft 30s linear infinite;
          cursor: pointer;
          /* GPU 가속으로 애니메이션 성능 최적화 (Vercel Best Practice) */
          will-change: transform;
        }

        /* Reduced motion 지원 - 접근성 향상 */
        @media (prefers-reduced-motion: reduce) {
          .infinite-scroll-track {
            animation: none;
          }
        }
      `}</style>

      {/* 배경 장식 요소 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-20 left-10 w-64 h-64 rounded-full opacity-30"
          style={{
            background: 'radial-gradient(circle, rgba(180,152,141,0.3) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute bottom-20 right-10 w-96 h-96 rounded-full opacity-20"
          style={{
            background: 'radial-gradient(circle, rgba(180,152,141,0.4) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Section Header */}
      <div className="container-custom mb-12 md:mb-16 relative z-10">
        <AnimateOnScroll animation="fadeInUpSmooth">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <motion.p
                className="font-serif text-h3 text-primary-ink mb-2"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, ease: [0.33, 1, 0.68, 1] }}
              >
                {t('title')}
              </motion.p>
              <motion.h2
                className="font-heading text-h1 text-secondary"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: 0.1, ease: [0.33, 1, 0.68, 1] }}
              >
                {t('subtitle')}
              </motion.h2>
            </div>
            <motion.div
              className="max-w-md"
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.2, ease: [0.33, 1, 0.68, 1] }}
            >
              <p className="text-body text-mono-light">{t('description')}</p>
              {/* 홈 IA 개선: 대표 노출은 마퀴로, 전체 목록은 상세 페이지로 연결 */}
              <Link
                href="/about/equipment"
                onClick={() => trackEquipmentView('view_all')}
                className="inline-flex items-center gap-2 mt-3 text-sm font-medium text-primary-ink hover:gap-3 transition-all"
              >
                {t('viewAll')}
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </motion.div>
          </div>
        </AnimateOnScroll>
      </div>

      {/* ============================================ */}
      {/* 무한 스크롤 갤러리 컨테이너 */}
      {/* ============================================ */}
      <div className="relative overflow-hidden">
        {/* ============================================ */}
        {/* 스크롤 트랙 - 클릭 시 일시정지, 3초 후 자동 재생 */}
        {/* ============================================ */}
        <div
          ref={trackRef}
          className="infinite-scroll-track gap-6 md:gap-8 py-4"
          onClick={handleTrackClick}
        >
          {/* 첫 번째 세트 - 원본 장비 목록 */}
          {devices.map((device, index) => (
            <DeviceCard
              key={`first-${device.id}`}
              device={device}
              index={index}
              activeIndex={activeIndex}
              setActiveIndex={setActiveIndex}
            />
          ))}
          {/* 두 번째 세트 - 무한 루프를 위한 복제본 */}
          {devices.map((device, index) => (
            <DeviceCard
              key={`second-${device.id}`}
              device={device}
              index={index + devices.length}
              activeIndex={activeIndex}
              setActiveIndex={setActiveIndex}
            />
          ))}
        </div>
      </div>

      {/* 모바일 스와이프 힌트 */}
      <div className="md:hidden text-center mt-4 text-mono-light text-sm">
        {t('ui.swipeHint')}
      </div>

      {/* 상태 표시 바 */}
      <div className="container-custom mt-6 md:mt-14 relative z-10">
        <div className="flex justify-between items-center text-xs font-mono text-mono-light">
          <span>{t('autoScrolling')}</span>
          <span className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full transition-colors duration-300 ${isPaused ? 'bg-yellow-500' : 'bg-green-500'}`}
              style={{ animation: isPaused ? 'none' : 'pulse 2s infinite' }}
            />
            {t('premiumDevices')}
          </span>
        </div>
      </div>
    </section>
  );
}

// ============================================
// 장비 카드 컴포넌트
// ============================================
interface DeviceCardProps {
  device: DeviceItem;
  index: number;
  activeIndex: number | null;
  setActiveIndex: (index: number | null) => void;
}

function DeviceCard({ device, index, activeIndex, setActiveIndex }: DeviceCardProps) {
  const isActive = activeIndex === index;
  const { imgRef, isInView, isLoaded, handleLoad } = useImageLazy(0.1);
  const hasImage = Boolean(device.image);
  const imageUrl = optimizedImageUrl(device.image ?? '', 640); // 카드 폭 약 300px

  // 이미지 프리로드 (isInView가 true일 때만)
  useEffect(() => {
    if (hasImage && isInView && !isLoaded) {
      const img = new Image();
      img.onload = handleLoad;
      img.src = imageUrl;
    }
  }, [hasImage, isInView, isLoaded, imageUrl, handleLoad]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay: Math.min(index, 5) * 0.1, duration: 0.6 }}
      className="flex-shrink-0 first:ml-6 md:first:ml-[max(24px,calc((100vw-1280px)/2+24px))]"
      onMouseEnter={() => setActiveIndex(index)}
      onMouseLeave={() => setActiveIndex(null)}
    >
      {/* Card Container */}
      <div
        className={`
          relative w-[260px] md:w-[300px] rounded-2xl overflow-hidden
          transition-all duration-500 ease-out
          ${isActive ? 'shadow-2xl scale-105' : 'shadow-lg hover:shadow-xl'}
        `}
        style={{
          background: 'linear-gradient(145deg, #ffffff 0%, #faf8f7 100%)',
          border: '1px solid rgba(180,152,141,0.15)',
        }}
      >
        {/* Device Image - Lazy Loading 적용 */}
        <div ref={imgRef} className="relative aspect-[4/5] overflow-hidden bg-gradient-to-b from-white to-gray-50">
          {/* Placeholder skeleton (이미지 로드 전) */}
          {device.nanometers && <WavelengthPanel nanometers={device.nanometers} className="absolute inset-0" />}
          {hasImage && !isLoaded && (
            <div
              className="absolute inset-0 animate-pulse"
              style={{
                background: 'linear-gradient(90deg, #f0f0f0 25%, #e8e8e8 50%, #f0f0f0 75%)',
                backgroundSize: '200% 100%',
              }}
            />
          )}
          {/* 실제 이미지 (Lazy Loading) */}
          {hasImage && (
            <div
              className={`
                absolute inset-0 bg-contain bg-center bg-no-repeat
                transition-all duration-700 ease-out
                ${isActive ? 'scale-110' : 'scale-100'}
                ${isLoaded ? 'opacity-100' : 'opacity-0'}
              `}
              style={{
                backgroundImage: isInView ? `url(${imageUrl})` : 'none',
                filter: isActive ? 'none' : 'saturate(0.9)',
              }}
            />
          )}

          {/* 번호 뱃지 */}
          <div
            className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono"
            style={{
              background: isActive
                ? 'linear-gradient(135deg, #b4988d 0%, #6d4e42 100%)'
                : 'rgba(180,152,141,0.2)',
              color: isActive ? 'white' : '#6d4e42',
            }}
          >
            {device.id}
          </div>
        </div>

        {/* Content */}
        <div className="p-5">
          <h3
            className={`
              font-serif text-xl font-medium mb-1 transition-colors duration-300
              ${isActive ? 'text-primary-ink' : 'text-secondary'}
            `}
          >
            {device.title}
          </h3>
          <p className="text-sm text-mono-light mb-2">{device.subTitle}</p>
          {/* 설명: 1줄이든 2줄이든 항상 2줄 높이를 점유하도록 고정 */}
          {/* → 로케일/장비별 문구 길이가 달라도 카드 높이가 동일하게 유지된다 */}
          {/* 2줄 = 14px * 1.625 * 2 = 45.5px, 아랍어 글리프가 라인박스를 넘어 잘리지 않도록 48px 확보 */}
          <p
            className={`
              text-sm text-mono leading-relaxed transition-all duration-500
              line-clamp-2 min-h-[48px]
              ${isActive ? 'opacity-100' : 'opacity-90'}
            `}
          >
            {device.desc}
          </p>

          {/* Learn More Link */}
          <Link
            href={device.link}
            className={`
              inline-flex items-center gap-2 text-primary-ink text-sm mt-3
              transition-all duration-300 hover:gap-3
              ${isActive ? 'opacity-100' : 'opacity-0'}
            `}
            onClick={(e) => {
              e.stopPropagation();
              trackEquipmentView(device.title);
            }}
          >
            <span className="sr-only">{device.title} — </span>
            {device.learnMore}
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

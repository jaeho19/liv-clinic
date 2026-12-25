'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { trackCTAClick } from '@/lib/analytics-events';

// 병원 4K 홍보 영상에서 로비·대기실·복도·VIP 케어룸을 이은 8초. 끝이 처음으로 겹쳐 넘어가 이음매가 없다.
// AV1 은 1920×1080 490KB. 못 읽는 기기(예전 아이폰 등)는 아래 두 영상(1280×720)으로 넘어간다.
const HERO_VIDEO_AV1 = '/videos/hero-space-av1.webm';
const HERO_VIDEO_WEBM = '/videos/hero-space.webm';
const HERO_VIDEO = '/videos/hero-space.mp4';
const HERO_POSTER = '/images/hero/hero-space.jpg'; // 영상의 첫 장면. 비디오 로드 전 표시할 포스터 이미지 (LCP candidate)

const slides = [
  { id: 1, titleKey: 'hero.slide1.title', subtitleKey: 'hero.slide1.subtitle' },
  { id: 2, titleKey: 'hero.slide2.title', subtitleKey: 'hero.slide2.subtitle' },
  { id: 3, titleKey: 'hero.slide3.title', subtitleKey: 'hero.slide3.subtitle' },
];

/** 이어 쓰거나 위아래에 부호가 붙는 글자(아랍·타이·데바나가리 등)는 한 글자씩 떼면 모양이 깨진다 */
const JOINED_SCRIPT = /[\u0590-\u08FF\u0900-\u0EFF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

function AnimatedTitle({ text, delay = 0 }: { text: string; delay?: number }) {
  const byWord = JOINED_SCRIPT.test(text);
  const pieces = byWord ? text.split(/(\s+)/) : text.split('');
  return (
    <span className="inline-block">
      {pieces.map((piece, i) => (
        <motion.span key={i} className="inline-block"
          initial={{ opacity: 0, y: 50, rotateX: -90 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.5, delay: delay + i * (byWord ? 0.12 : 0.03), ease: [0.215, 0.61, 0.355, 1] }}>
          {piece.trim() ? piece : '\u00A0'}
        </motion.span>
      ))}
    </span>
  );
}

export default function Hero() {
  const t = useTranslations();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  }, []);

  // SSR 마크업의 <video>는 하이드레이션 전에 이미 로드를 시작한다. React는 미디어 이벤트 리스너를
  // 하이드레이션 시점에야 요소에 붙이므로, 캐시된 영상·빠른 회선·느린 기기에서는 loadeddata 가
  // 그 전에 발화해 onLoadedData 가 영영 호출되지 않고 영상이 opacity-0 로 남는다(재생은 되는데 안 보임).
  // 콜백 ref 는 리스너가 붙은 뒤 커밋 시점에 실제 노드로 호출되므로, 그때 첫 프레임이 이미
  // 준비돼 있으면(readyState >= HAVE_CURRENT_DATA) 즉시 노출해 이 경합을 보정한다.
  const videoRef = useCallback((video: HTMLVideoElement | null) => {
    if (video && video.readyState >= video.HAVE_CURRENT_DATA) setIsVideoLoaded(true);
  }, []);

  return (
    <section className="relative h-[100vh] h-[100dvh] sm:h-[85vh] sm:h-[85dvh] min-h-[500px] w-full overflow-hidden">
      <div className="absolute inset-0 bg-walnut">
        {/* Keep the existing poster visible even while the video is transparent,
            delayed or unable to play. A separate optimized image avoids downloading
            both the original video poster and a responsive replacement. */}
        <Image
          src={HERO_POSTER}
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover"
        />
        <video
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          onLoadedData={() => setIsVideoLoaded(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${isVideoLoaded ? 'opacity-100' : 'opacity-0'}`}
        >
          <source src={HERO_VIDEO_AV1} type='video/webm; codecs="av01.0.08M.08"' />
          <source src={HERO_VIDEO_WEBM} type="video/webm" />
          <source src={HERO_VIDEO} type="video/mp4" />
        </video>
        <div className="absolute inset-0 hero-shade" />
      </div>

      <div className="absolute top-0 left-0 w-24 sm:w-32 h-24 sm:h-32 pointer-events-none">
        <motion.svg viewBox="0 0 100 100" className="w-full h-full" initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} transition={{ delay: 1 }}>
          <motion.path d="M0 50 L0 0 L50 0" fill="none" stroke="white" strokeWidth="0.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.5, duration: 1.5 }} />
        </motion.svg>
      </div>
      <div className="absolute bottom-0 right-0 w-24 sm:w-32 h-24 sm:h-32 pointer-events-none">
        <motion.svg viewBox="0 0 100 100" className="w-full h-full" initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} transition={{ delay: 1 }}>
          <motion.path d="M100 50 L100 100 L50 100" fill="none" stroke="white" strokeWidth="0.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.5, duration: 1.5 }} />
        </motion.svg>
      </div>

      <div className="relative z-10 h-full flex flex-col items-center justify-center text-center text-white container-custom">
        {/* SEO H1 — 정적·SSR 노출(JS 없이도 표시). 회전 슬로건과 독립적으로 키워드 제공.
            tracking/uppercase는 아랍어 연결서체·CJK를 깨뜨리므로 사용하지 않음. */}
        <h1 className="text-small sm:text-base font-light text-white/95 mb-5 sm:mb-6 max-w-3xl text-shadow">
          {t('heroSeo.h1')}
        </h1>
        <AnimatePresence mode="wait">
          <motion.div key={currentSlide} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} className="max-w-4xl">
            {/* 회전 슬로건 — 디자인 동일하게 유지, H1 시맨틱만 위 정적 요소로 이동 */}
            <motion.div aria-live="polite" className="font-serif text-display mb-6 text-shadow-strong">
              <AnimatedTitle text={t(slides[currentSlide].titleKey)} delay={0.2} />
            </motion.div>
            <motion.p className="text-h4 md:text-h3 opacity-90 mb-10 font-light text-shadow"
              initial={{ opacity: 0, y: 30, filter: 'blur(10px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.8, duration: 0.8 }}>
              {t(slides[currentSlide].subtitleKey)}
            </motion.p>
            <motion.div className="w-24 h-px bg-white/50 mx-auto" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.2, duration: 0.8 }} />
          </motion.div>
        </AnimatePresence>

        {/* Primary CTA — 서버 렌더 텍스트(JS 없이도 노출), 슬라이드 애니메이션과 독립 */}
        <Link
          href="/contact"
          onClick={() => trackCTAClick('hero_cta')}
          className="mt-8 sm:mt-10 inline-flex items-center justify-center gap-2 rounded-full bg-cta px-8 py-4 text-base font-medium text-white shadow-lg transition-all duration-300 hover:bg-white hover:text-secondary focus:outline-none focus:ring-2 focus:ring-white/60 min-h-[52px]"
        >
          {t('common.consultation')}
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </Link>
      </div>

      <motion.div className="absolute start-8 top-1/2 -translate-y-1/2 hidden xl:block" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 0.3, x: 0 }} transition={{ delay: 2 }}>
        <p className="text-white text-xs tracking-[0.5em] uppercase" style={{ writingMode: 'vertical-rl' }}>{t('hero.sideText.left')}</p>
      </motion.div>
      <motion.div className="absolute end-8 top-1/2 -translate-y-1/2 hidden xl:block" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 0.3, x: 0 }} transition={{ delay: 2.2 }}>
        <p className="text-white text-xs tracking-[0.5em] uppercase" style={{ writingMode: 'vertical-rl' }}>{t('hero.sideText.right')}</p>
      </motion.div>
    </section>
  );
}

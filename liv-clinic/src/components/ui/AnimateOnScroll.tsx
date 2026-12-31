'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, type Variants } from 'framer-motion';
import {
  fadeInUp,
  fadeInLeft,
  fadeInRight,
  scaleIn,
  staggerContainer,
  fadeInUpSmooth,
  fadeInUpLarge,
  fadeInDownSmooth,
  fadeInScale,
  fadeInBlur,
  slideInLeft,
  slideInRight,
  flipInX,
  flipInY,
  zoomInUp,
  bounceIn,
  textReveal,
} from '@/lib/animations';

type AnimationType =
  | 'fadeInUp'
  | 'fadeInLeft'
  | 'fadeInRight'
  | 'scaleIn'
  | 'stagger'
  | 'fadeInUpSmooth'
  | 'fadeInUpLarge'
  | 'fadeInDownSmooth'
  | 'fadeInScale'
  | 'fadeInBlur'
  | 'slideInLeft'
  | 'slideInRight'
  | 'flipInX'
  | 'flipInY'
  | 'zoomInUp'
  | 'bounceIn'
  | 'textReveal';

interface AnimateOnScrollProps {
  children: ReactNode;
  animation?: AnimationType;
  delay?: number;
  duration?: number;
  className?: string;
  once?: boolean;
  margin?: string;
  /** Viewport amount (0-1) that needs to be visible to trigger animation */
  amount?: number;
}

const animationVariants: Record<AnimationType, Variants> = {
  fadeInUp,
  fadeInLeft,
  fadeInRight,
  scaleIn,
  stagger: staggerContainer,
  fadeInUpSmooth,
  fadeInUpLarge,
  fadeInDownSmooth,
  fadeInScale,
  fadeInBlur,
  slideInLeft,
  slideInRight,
  flipInX,
  flipInY,
  zoomInUp,
  bounceIn,
  textReveal,
};

type RevealPhase = 'shown' | 'hidden' | 'visible';

/**
 * 스크롤 등장 효과를 언제 걸지 정한다.
 *
 * 서버가 보내는 HTML 에서는 아무것도 숨기지 않는다. 예전에는 처음부터 투명(opacity 0)으로 내려보내고 브라우저가
 * 스크립트를 다 받은 뒤에야 보이게 했는데, 느린 회선에서는 첫 화면의 제목과 글이 몇 초 동안 비어 있었다
 * (느린 4G 기준 가격 안내의 첫 화면 글이 6.9초에 보였다, 2026-12-31 측정). 같은 구조를 쓰는 페이지가 한국어만 12종이었다.
 *
 * 페이지가 준비됐을 때 이미 화면 안이나 위에 있는 것은 그대로 둔다(등장 효과 없음).
 * 화면 아래에 있는 것만 그때 숨겼다가, 스크롤로 화면에 들어올 때 전과 같이 등장시킨다.
 * 숨기는 순간에는 화면 밖에 있으므로 깜빡임이 보이지 않는다.
 */
function useScrollReveal({ once, margin, amount }: { once: boolean; margin: string; amount: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<RevealPhase>('shown');

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    // 지켜보기 시작하면 브라우저가 지금 상태를 한 번 알려 준다. 화면 밖이면 그때 숨기고, 들어오면 등장시킨다.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPhase('visible');
          if (once) observer.disconnect();
        } else {
          setPhase('hidden');
        }
      },
      { rootMargin: margin, threshold: amount },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [once, margin, amount]);

  return { ref, phase };
}

/** 숨길 때는 바로 숨긴다(화면 밖이라 보이지 않는다). 천천히 숨기면 빠르게 스크롤했을 때 숨는 중인 모습이 보인다. */
const INSTANT = { duration: 0 } as const;

export default function AnimateOnScroll({
  children,
  animation = 'fadeInUp',
  delay = 0,
  duration,
  className,
  once = true,
  margin = '-100px',
  amount = 0.1,
}: AnimateOnScrollProps) {
  const variants = animationVariants[animation];
  const { ref, phase } = useScrollReveal({ once, margin, amount });

  // Add delay and custom duration to the visible transition
  const customVariants: Variants = {
    ...variants,
    hidden: { ...(variants.hidden as object), transition: INSTANT },
    visible: {
      ...(variants.visible as object),
      transition: {
        ...(typeof variants.visible === 'object' && 'transition' in variants.visible
          ? variants.visible.transition
          : {}),
        delay,
        ...(duration && { duration }),
      },
    },
  };

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={phase === 'shown' ? undefined : phase}
      variants={customVariants}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Stagger children wrapper
interface StaggerChildrenProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
}

export function StaggerChildren({
  children,
  className,
  staggerDelay = 0.1,
}: StaggerChildrenProps) {
  const { ref, phase } = useScrollReveal({ once: true, margin: '-50px', amount: 0 });
  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={phase === 'shown' ? undefined : phase}
      variants={{
        hidden: { transition: INSTANT },
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Stagger item wrapper
interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'scale' | 'smooth';
}

export function StaggerItem({ children, className, variant = 'default' }: StaggerItemProps) {
  // Enhanced easing for smoother animations
  const easeOutCubic = [0.33, 1, 0.68, 1] as const;
  const easeOutQuart = [0.25, 1, 0.5, 1] as const;

  const variants = {
    default: {
      initial: { opacity: 0, y: 20 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.6, ease: easeOutCubic },
    },
    scale: {
      initial: { opacity: 0, scale: 0.9, y: 20 },
      animate: { opacity: 1, scale: 1, y: 0 },
      transition: { duration: 0.5, ease: easeOutQuart },
    },
    smooth: {
      initial: { opacity: 0, y: 30 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.6, ease: easeOutCubic },
    },
  };

  const selectedVariant = variants[variant];
  const { ref, phase } = useScrollReveal({ once: true, margin: '0px', amount: 0.1 });

  return (
    <motion.div
      ref={ref}
      initial={false}
      animate={
        phase === 'shown'
          ? undefined
          : phase === 'hidden'
            ? { ...selectedVariant.initial, transition: INSTANT }
            : { ...selectedVariant.animate, transition: selectedVariant.transition }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

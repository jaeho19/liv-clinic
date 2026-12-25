'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useInView, useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import { CORE_VALUES } from '@/lib/constants';

/** 저절로 넘어갈 때 한 장이 머무는 시간 */
const DWELL_MS = 5000;

/** 화면 비율이 바뀌어도 얼굴과 장비가 잘리지 않게 사진마다 기준점을 둔다 */
const FOCUS: Record<(typeof CORE_VALUES)[number]['id'], string> = {
  natural: 'object-[40%_25%]',
  expertise: 'object-[45%_30%]',
  safety: 'object-[50%_55%]',
  tailored: 'object-[60%_35%]',
};

/**
 * 4대 핵심 가치 — 큰 사진 한 장과 네 항목. 항목을 가리키거나 누르면 그 사진으로 바뀐다.
 * 화면에 들어오면 한 바퀴만 저절로 넘기고 첫 장에서 멈춘다. 손을 대거나 움직임 줄이기 설정이면 넘기지 않는다.
 */
export default function CoreValues() {
  const t = useTranslations('sections.values');
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.4 });
  // 뒤의 세 장은 이 구역에 가까워진 뒤에 받는다 — 첫 화면이 뜨는 동안 회선을 나눠 쓰지 않게
  const near = useInView(sectionRef, { once: true, margin: '200px 0px' });
  const calm = useReducedMotion();
  const [active, setActive] = useState(0);
  const [touring, setTouring] = useState(true);
  const playing = touring && inView && !calm;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      const next = (active + 1) % CORE_VALUES.length;
      setActive(next);
      if (next === 0) setTouring(false);
    }, DWELL_MS);
    return () => clearTimeout(timer);
  }, [playing, active]);

  const pick = (index: number) => {
    setTouring(false);
    setActive(index);
  };

  return (
    <section ref={sectionRef} className="bg-walnut text-linen">
      <div className="grid lg:min-h-[680px] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="relative aspect-[5/4] overflow-hidden sm:aspect-[16/10] lg:order-2 lg:aspect-auto">
          {CORE_VALUES.map((value, index) => (
            // 투명도는 상자에 준다 — globals.css 의 img { opacity: 1 } 이 사진에 준 투명도를 이긴다
            <div
              key={value.id}
              aria-hidden={index !== active}
              className={`absolute inset-0 transition-opacity duration-[900ms] ease-out motion-reduce:transition-none ${index === active ? 'opacity-100' : 'opacity-0'}`}
            >
              {(index === 0 || near) && (
                <Image
                  src={value.image}
                  alt={t(`${value.id}.subtitle`)}
                  fill
                  sizes="(min-width: 1024px) 58vw, 100vw"
                  className={`object-cover ${FOCUS[value.id]} motion-reduce:transition-none ${
                    index === active
                      ? 'scale-105 transition-transform duration-[7000ms] ease-out motion-reduce:scale-100'
                      : 'scale-100 transition-transform delay-[900ms] duration-0'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-center px-[var(--container-padding)] py-12 lg:py-20 lg:pe-14 lg:ps-[max(var(--container-padding),calc((100vw_-_var(--container-max))/2_+_var(--container-padding)))]">
          <h2 className="font-heading text-h1 mb-8 lg:mb-12">{t('subtitle')}</h2>
          <ul>
            {CORE_VALUES.map((value, index) => {
              const on = index === active;
              const name = t(`${value.id}.subtitle`);
              const label = t(`${value.id}.title`);
              return (
                <li
                  key={value.id}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && pick(index)}
                  className="relative border-t border-linen/20 py-4 last:border-b md:py-5"
                >
                  {/* 지금 사진의 항목 위에 켜지는 선. 저절로 넘어가는 동안에는 남은 시간만큼 차오른다 */}
                  {on && (
                    <span
                      key={playing ? 'play' : 'hold'}
                      aria-hidden="true"
                      className={`absolute inset-x-0 -top-px h-0.5 origin-left bg-lamp rtl:origin-right ${playing ? 'value-progress' : ''}`}
                    />
                  )}
                  <h3 className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pick(index)}
                      className={`text-start text-lg font-bold transition-colors duration-300 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-lamp md:text-xl ${on ? 'text-white' : 'text-linen/75'}`}
                    >
                      {name}
                    </button>
                    {label.toLowerCase() !== name.toLowerCase() && (
                      <span className={`font-serif text-base transition-colors duration-300 ${on ? 'text-lamp' : 'text-linen/60'}`}>{label}</span>
                    )}
                  </h3>
                  <p className={`mt-1 text-body transition-colors duration-300 ${on ? 'text-linen' : 'text-linen/70'}`}>
                    {t(`${value.id}.description`)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

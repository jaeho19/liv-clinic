import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import css from './figure.module.css';
import type { FigureTour } from './useFigureTour';

/** 그림을 담는 칸. 목록을 내려 읽는 동안 따라오고(follow), 오른쪽 아래에 멈춤 단추가 있다. */
export default function FigureStage({ tour, note, follow = true, className = '', children }: { tour: FigureTour; note: ReactNode; follow?: boolean; className?: string; children: ReactNode }) {
  const t = useTranslations('common');
  const { attach, motion, mode, toggle } = tour;
  const still = mode === 'still';
  return (
    <figure
      ref={attach}
      data-motion={motion}
      className={`${css.figure} device-stage-plain relative rounded-2xl px-1.5 pb-3 pt-2 sm:px-3 sm:pb-5 sm:pt-4 ${follow ? 'top-[4.25rem] z-10 mb-6 shadow-[0_8px_24px_rgba(46,26,19,0.12)] lg:top-24 lg:mb-0 lg:shadow-none [@media(min-height:600px)]:sticky' : ''} ${className}`}
    >
      {children}
      <figcaption className="text-balance px-11 text-center text-xs text-mono sm:mt-2 sm:text-small">{note}</figcaption>
      <button
        type="button"
        onClick={toggle}
        aria-label={t(still ? 'playMotion' : 'pauseMotion')}
        className="absolute bottom-0.5 end-0.5 flex h-11 w-11 items-center justify-center rounded-full text-primary-ink transition-colors hover:text-walnut sm:bottom-2 sm:end-2 motion-reduce:hidden"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6">
          <circle cx="12" cy="12" r="10.2" fill="#fff" stroke="currentColor" strokeWidth="1.4" />
          {still ? <path d="M9.8 7.8v8.4l6.8-4.2z" fill="currentColor" /> : <path d="M9 8h2.1v8H9zM12.9 8H15v8h-2.1z" fill="currentColor" />}
        </svg>
      </button>
    </figure>
  );
}

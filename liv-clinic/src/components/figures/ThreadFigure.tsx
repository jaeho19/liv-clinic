import type { CSSProperties } from 'react';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { PARKED } from './generated/stage';
import { COLLAGEN, MODEL, THREADS } from './generated/thread';
import type { FigureTour } from './useFigureTour';

/**
 * 장면 — 줄은 실리프팅의 장점 네 가지(즉각적 효과, 콜라겐 촉진, 자연스러운 결과, 복합 효과)다.
 * 첫 줄에서는 세 가닥을 차례로 넣은 다음 당겨 올린다.
 */
const SCENES = [
  { row: 0, insert: 0 },
  { row: 0, insert: 1 },
  { row: 0, insert: 2 },
  { row: 0, pull: true },
  { row: 1, thread: 0.6, melting: true, collagen: true },
  { row: 2, thread: 0.14, melting: true, collagen: true },
  { row: 3, thread: 0.75, pull: true, collagen: true },
] as { row: number; insert?: number; pull?: boolean; thread?: number; melting?: boolean; collagen?: boolean }[];
export const THREAD_ROWS = SCENES.map((scene) => scene.row);
export const THREAD_DWELL = [3500, 3500, 3700, 4200, 5800, 5000, 6000];
/** 움직이지 않을 때 보여 줄 장면 — 세 가닥이 걸려 당기는 모습 */
export const THREAD_REST = 3;

const standAt = (frame: number) => { const { insert } = SCENES[frame]; return insert === undefined ? PARKED : THREADS[insert].x; };

/** 실 한 가닥. entering 이면 관이 먼저 들어갔다 빠지고, pull 이면 돌기가 걸려 위로 당긴다. */
export const Strand = ({ item, entering = false, pull = false, thread = 1, melting = false }: { item: { path: string; cogs: string }; entering?: boolean; pull?: boolean; thread?: number; melting?: boolean }) => (
  <>
    <g className={pull ? css.pull : undefined}>
      <path d={item.path} pathLength={1} stroke="#8f4f10" strokeWidth="1.6" className={css.strand} style={{ opacity: thread, strokeDasharray: melting ? '0.035 0.02' : undefined }} />
      <path d={item.cogs} stroke="#8f4f10" strokeWidth="1.05" className={css.cogs} style={{ opacity: melting ? thread * 0.6 : thread }} />
    </g>
    {entering && (
      <>
        <path d={item.path} pathLength={1} stroke="#6b4a3f" strokeWidth="3" className={css.cannula} />
        <path d={item.path} pathLength={1} stroke="#f3eeeb" strokeWidth="2" className={css.cannula} />
      </>
    )}
    <circle r="2.3" fill="#f3b562" stroke="#8f4f10" strokeWidth="0.7" />
    {pull && <path d="M0 -5.5V-15M-3 -12L0 -15.4L3 -12" stroke="#8f4f10" strokeWidth="1.15" className={css.arrow} />}
  </>
);

/** 실 — 관이 들어갔다 빠지면 실이 남고, 돌기가 걸려 위로 당긴다. 실이 녹는 동안 둘레에 콜라겐이 자란다. */
export default function ThreadFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const { insert, pull = false, thread = 1, melting = false, collagen = false } = SCENES[tour.frame];
  const x = standAt(tour.frame);

  return (
    <SkinModel model={MODEL} tour={tour} at={x} raised={x === PARKED} wasRaised={standAt(tour.previous) === PARKED} layers={layers} shifts={['calc(-75% + 0.25em)', '-50%', '-50%', '-50%']}>
      {THREADS.map((item, i) => {
        if (insert !== undefined && i > insert) return null;
        const entering = i === insert;
        return (
          <g key={entering ? `in${tour.turn}` : i} transform={`translate(${item.x} 0)`} fill="none" className={entering ? css.insert : undefined}>
            {collagen && (
              <g key={`c${tour.turn}`} stroke="#e08a1e" strokeWidth="1.3">
                {COLLAGEN.map((fiber, n) => (
                  <path key={n} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} pathLength={1} className={css.grow} style={{ '--late': `${(0.2 + i * 0.12 + n * 0.1).toFixed(2)}s` } as CSSProperties} />
                ))}
              </g>
            )}
            <Strand item={item} entering={entering} pull={pull} thread={thread} melting={melting} />
          </g>
        );
      })}
    </SkinModel>
  );
}

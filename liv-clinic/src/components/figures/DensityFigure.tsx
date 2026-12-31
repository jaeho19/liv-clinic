import type { CSSProperties } from 'react';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { DERMIS, FIBERS, MODEL, NEW_FIBERS, SPOTS, STOPS } from './generated/density';
import { PARKED } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/**
 * 장면 — 첫 줄(고주파 에너지)은 진피를 데워 콜라겐이 짧아진 다음 새로 자라는 모습,
 * 둘째 줄(정밀한 에너지 분포)은 자리를 옮겨도 같은 간격과 같은 크기로 닿는 모습이다.
 */
const SCENES: readonly { row: 0 | 1; x: number; warm?: number; tight?: boolean; grown?: boolean; spots?: number }[] = [
  { row: 0, x: STOPS[0], warm: 1 },
  { row: 0, x: STOPS[1], warm: 2 },
  { row: 0, x: STOPS[2], warm: 3, tight: true },
  { row: 0, x: PARKED, tight: true, grown: true },
  { row: 1, x: STOPS[0], spots: 1 },
  { row: 1, x: STOPS[1], spots: 2 },
  { row: 1, x: STOPS[2], spots: 3 },
];
export const DENSITY_ROWS = SCENES.map((scene) => scene.row);
export const DENSITY_DWELL = [2600, 2600, 5200, 6000, 3000, 3000, 4600];
/** 움직이지 않을 때 보여 줄 장면 — 진피 전체에 고르게 닿은 모습 */
export const DENSITY_REST = 6;

/** 덴서티 — 고주파가 진피를 고르게 데운다 */
export default function DensityFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const { x, warm = 0, tight = false, grown = false, spots = 0 } = SCENES[tour.frame];
  const raised = x === PARKED;

  return (
    <SkinModel model={MODEL} tour={tour} at={x} raised={raised} wasRaised={SCENES[tour.previous].x === PARKED} layers={layers} shifts={['-50%', '-50%', 'calc(-75% + 0.25em)', '-50%']}>
      <defs>
        <radialGradient id="density-heat">
          <stop offset="0" stopColor="#f3a24a" stopOpacity="0.8" />
          <stop offset="0.6" stopColor="#f3b562" stopOpacity="0.5" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </radialGradient>
        <clipPath id="density-dermis"><path d={DERMIS.clip} /></clipPath>
      </defs>

      <g clipPath="url(#density-dermis)">
        {STOPS.map((stop, i) => (
          <g key={stop} className={css.heat} style={{ opacity: i < warm ? 1 : 0 }}>
            <ellipse cx={stop} cy={(DERMIS.top + DERMIS.low) / 2} rx="30" ry="23" fill="url(#density-heat)" className={css.heatPulse} />
          </g>
        ))}
      </g>

      <g fill="none" strokeWidth="0.95">
        {FIBERS.map((fiber, i) => (
          <g key={i} transform={`translate(${fiber.x} ${fiber.d})`}>
            <g className={tight && !grown ? css.tighten : undefined} style={{ '--late': `${(i % 4) * 0.06}s` } as CSSProperties}>
              <path d={fiber.path} stroke={tight ? (grown ? '#d2a988' : '#a8641c') : '#c08a5e'} className={css.fiber} style={{ transform: `scale(${tight ? (grown ? '0.84, 1.1' : '0.78, 1.2') : '1, 1'})` }} />
            </g>
          </g>
        ))}
      </g>
      {grown && (
        <g key={tour.turn} fill="none" stroke="#e08a1e" strokeWidth="1.35">
          {NEW_FIBERS.map((fiber, i) => (
            <path key={i} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} pathLength={1} className={css.grow} style={{ '--late': `${(0.3 + ((i * 5) % 7) * 0.12).toFixed(2)}s` } as CSSProperties} />
          ))}
        </g>
      )}

      {/* 같은 간격, 같은 크기 */}
      {SPOTS.slice(0, spots).map((group, i) => {
        const now = i === spots - 1;
        return (
          <g key={now ? `now${tour.turn}` : i}>
            {group.map(([cx, cy]) => (
              <g key={`${cx} ${cy}`} transform={`translate(${cx} ${cy})`} className={now ? css.fresh : undefined} style={{ animationDelay: 'calc(var(--arrive) + 0.3s)' }}>
                <circle r="6.2" fill="url(#density-heat)" className={now ? css.heatPulse : undefined} />
                <circle r="4.4" fill="none" stroke="#a8641c" strokeWidth="0.7" />
              </g>
            ))}
          </g>
        );
      })}

      {!raised && (
        <g key={`rf${tour.turn}`} transform={`translate(${x} 0)`} fill="none" stroke="#8f4f10" strokeWidth="1.1">
          {[0, 0.2, 0.4].map((late) => <path key={late} d="M-13 0H13" className={css.sheet} style={{ '--late': `${late}s` } as CSSProperties} />)}
        </g>
      )}
    </SkinModel>
  );
}

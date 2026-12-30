import type { CSSProperties } from 'react';
import SkinModel, { slide } from './SkinModel';
import css from './figure.module.css';
import { MELANIN, MODEL, NEW_FIBERS, PORES, STOPS } from './generated/skintone';
import { PARKED } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/**
 * 장면 — 줄은 레이저 토닝의 세 가지 효과(멜라닌 분해, 콜라겐 생성, 모공 축소)다.
 * 첫 줄은 같은 자리를 되풀이해 지나가며, 지나갈 때마다(pass) 멜라닌이 조금씩 잘게 나뉜다.
 */
const SCENES = [
  { row: 0, x: STOPS[0], pass: 0, glide: undefined },
  { row: 0, x: STOPS[2], pass: 1, glide: 2.4 },
  { row: 0, x: STOPS[0], pass: 2, glide: 2.4 },
  { row: 0, x: STOPS[2], pass: 3, glide: 2.4 },
  { row: 1, x: STOPS[1], pass: 3, glide: undefined },
  { row: 2, x: PARKED, pass: 3, glide: undefined },
] as const;
export const TONING_ROWS = SCENES.map((scene) => scene.row);
export const TONING_DWELL = [2000, 2700, 2700, 3000, 6200, 5600];
/** 움직이지 않을 때 보여 줄 장면 — 멜라닌이 조금씩 나뉘는 중간 */
export const TONING_REST = 2;

/** 지나간 횟수마다 알갱이가 벌어지는 정도와 크기, 짙기 */
const SPLIT = [
  { spread: 0.8, size: 1, ink: 1 },
  { spread: 1.35, size: 0.8, ink: 0.9 },
  { spread: 1.9, size: 0.6, ink: 0.75 },
  { spread: 2.4, size: 0.44, ink: 0.55 },
] as const;
const HALF = 14;

/** 레이저 토닝 — 낮은 에너지를 넓고 고르게, 되풀이해 비춘다 */
export default function ToningFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const { row, x, pass, glide } = SCENES[tour.frame];
  const raised = x === PARKED;
  const { spread, size, ink } = SPLIT[pass];
  // 처음으로 돌아가면 새로 그린다 — 나뉜 알갱이가 다시 뭉치는 것처럼 보이면 안 된다
  const cycle = tour.turn - tour.frame;
  const from = SCENES[tour.previous].x;

  return (
    <SkinModel model={MODEL} tour={tour} at={x} raised={raised} wasRaised={SCENES[tour.previous].x === PARKED} glide={glide} tempo={row === 0 ? { arrive: glide ? 0 : 0.95, beat: 0.8 } : undefined} layers={layers}>
      <defs>
        <linearGradient id="toning-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="84">
          <stop offset="0" stopColor="#f3b562" stopOpacity="0.6" />
          <stop offset="0.7" stopColor="#f3b562" stopOpacity="0.3" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 모공과 피지선 */}
      {PORES.xs.map((px, i) => (
        <g key={px} transform={`translate(${px} 0)`}>
          <g className={`${css.pore} ${row === 2 ? css.narrow : ''}`} style={{ transform: `scaleX(${row === 2 ? 0.6 : 1})`, '--late': `${i * 0.18}s` } as CSSProperties}>
            <path d={PORES.gland} fill="#f7e3cd" stroke="#a88467" strokeWidth="0.7" />
            <path d={PORES.duct} fill="#fffaf5" stroke="#8a6656" strokeWidth="0.8" />
          </g>
        </g>
      ))}

      {row === 1 && (
        <g key={`fiber${tour.turn}`} fill="none" stroke="#d9822b" strokeWidth="1.2">
          {NEW_FIBERS.map((fiber, i) => (
            <path key={i} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} pathLength={1} className={css.grow} style={{ '--late': `${(0.9 + ((i * 5) % 9) * 0.11).toFixed(2)}s` } as CSSProperties} />
          ))}
        </g>
      )}

      {/* 넓고 옅은 빛 — 기구와 함께 움직인다 */}
      {!raised && (
        <g className={css.follow} style={{ transform: `translateX(${x}px)`, ...slide(glide) }}>
          <g key={glide ? 'pass' : `hop${tour.turn}`} className={glide ? undefined : css.waves}>
            <rect x={-HALF} width={HALF * 2} height="84" fill="url(#toning-fade)" className={css.soft} />
            <g stroke="#a8641c" strokeWidth="0.6" strokeDasharray="4 14">
              {[-11, -5.5, 0, 5.5, 11].map((dx, i) => <path key={dx} d={`M${dx} 0V74`} className={css.ray} style={{ '--late': `${i * -0.13}s` } as CSSProperties} />)}
            </g>
          </g>
        </g>
      )}

      <g key={cycle} fill="#7d4a28" className={css.fresh}>
        {MELANIN.map((spot, i) => {
          // 기구가 그 자리를 지날 때 나뉜다
          const late = glide ? Math.min(1, Math.max(0, (spot.x - from) / (x - from))) * glide : 0;
          return (
            <g key={i} transform={`translate(${spot.x} ${spot.d})`} style={{ opacity: ink }} className={css.fade}>
              {spot.bits.map(([bx, by, r], n) => (
                <circle key={n} r={r} className={css.bit} style={{ transform: `translate(${(bx * spread).toFixed(2)}px, ${(by * spread).toFixed(2)}px) scale(${size})`, '--late': `${late.toFixed(2)}s` } as CSSProperties} />
              ))}
            </g>
          );
        })}
      </g>
    </SkinModel>
  );
}

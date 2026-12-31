import type { CSSProperties, ReactNode } from 'react';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { CELLS, ENERGY, FAT, FIBERS, MODEL, NEW_FIBERS, STOPS } from './generated/onda';
import { PARKED } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/** 장면 — 줄은 작용 원리의 네 단계(조사, 지방세포막 손상, 대식세포에 의한 제거, 콜라겐 재생)다 */
const SCENES = [
  { row: 0, x: STOPS[0] },
  { row: 0, x: STOPS[1] },
  { row: 0, x: STOPS[2] },
  { row: 1, x: STOPS[1] },
  { row: 2, x: PARKED },
  { row: 3, x: PARKED },
] as const;
export const ONDA_ROWS = SCENES.map((scene) => scene.row);
export const ONDA_DWELL = [3000, 3000, 3000, 5000, 7200, 6200];
/** 움직이지 않을 때 보여 줄 장면 — 에너지가 두 층에 나뉘는 모습 */
export const ONDA_REST = 1;

/** 손상되는 지방세포. 모두 다치지는 않는다. */
const hurt = (i: number) => (i * 7) % 10 < 4;
/** 대식세포가 다가가는 지방세포 */
const PREY = CELLS.map((cell, i) => ({ cell, i })).filter(({ cell, i }) => hurt(i) && cell[1] > 46 && cell[1] < 74 && Math.abs(cell[0]) < 46).filter((_, n) => n % 2 === 0).slice(0, 4);

/** 물결 한 줄기. 한 파장(9)만큼 내려가면 처음과 같은 모양이라 끊김 없이 흐른다. */
export const STREAM = `M0 -9${Array.from({ length: 21 }, (_, i) => `q${i % 2 ? -2.6 : 2.6} 2.25 0 4.5`).join('')}`;
const EATER = 'M-7 -1.6C-7.4 -5.4 -3.6 -7.8 -0.4 -6.8C2.6 -8.4 7 -5.6 6.6 -2C8.6 0.8 7 5 3.8 5.4C1.6 8 -3 7.4 -4.4 4.8C-7.6 4.6 -8.6 1.2 -7 -1.6Z';

/** 마이크로웨이브 — 물결이 진피를 지나 피하지방까지 내려간다. 점 하나가 에너지의 약 10%라 진피에 둘, 피하지방에 여덟이다. */
export default function OndaFigure({ tour, layers }: { tour: FigureTour; layers: readonly ReactNode[] }) {
  const { row, x } = SCENES[tour.frame];
  const raised = x === PARKED;

  return (
    <SkinModel model={MODEL} tour={tour} at={x} raised={raised} wasRaised={SCENES[tour.previous].x === PARKED} layers={layers} shifts={['-50%', '-38%', 'calc(-35% - 0.15em)']}>
      <defs>
        <linearGradient id="onda-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={FAT.low}>
          <stop offset="0" stopColor="#8f4f10" />
          <stop offset="0.6" stopColor="#a8641c" stopOpacity="0.8" />
          <stop offset="1" stopColor="#a8641c" stopOpacity="0" />
        </linearGradient>
        <clipPath id="onda-fat"><rect x="-60" y={FAT.top + 2} width="120" height={FAT.low - FAT.top - 2} /></clipPath>
        <clipPath id="onda-skin"><rect x="-14" y="0" width="28" height={FAT.low - 1} /></clipPath>
      </defs>

      <g fill="none" strokeWidth="0.85">
        {FIBERS.map((fiber, i) => <path key={i} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} stroke="#bd8c68" />)}
      </g>
      {row === 3 && (
        <g key={tour.turn} fill="none" stroke="#e08a1e" strokeWidth="1.35">
          {NEW_FIBERS.map((fiber, i) => (
            <path key={i} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} pathLength={1} className={css.grow} style={{ '--late': `${(0.3 + ((i * 3) % 7) * 0.12).toFixed(2)}s` } as CSSProperties} />
          ))}
        </g>
      )}

      {CELLS.map(([cx, cy, r], i) => {
        const damaged = hurt(i) && row >= 1;
        const gone = hurt(i) && row >= 2;
        return (
          <g key={i} className={damaged && row === 1 ? css.wobble : undefined} style={{ '--late': `${((i * 3) % 8) * -0.19}s` } as CSSProperties}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              strokeWidth={damaged ? 0.8 : 0.5}
              strokeDasharray={damaged ? '3.4 1.5' : undefined}
              className={css.cell}
              style={{
                '--late': gone && row === 2 ? `${1.6 + ((i * 5) % 9) * 0.3}s` : '0s',
                fill: damaged ? '#f7cd8f' : '#f8ead2',
                stroke: damaged ? '#a8641c' : '#b08a68',
                transform: gone ? 'scale(0.3)' : 'scale(1)',
                opacity: gone ? 0.35 : 1,
              } as CSSProperties}
            />
          </g>
        );
      })}

      {!raised && (
        <g key={`mw${tour.turn}`} transform={`translate(${x} 0)`}>
          <g className={css.waves}>
            <g clipPath="url(#onda-skin)">
              <g className={css.stream} fill="none" stroke="url(#onda-fade)" strokeWidth="1">
                {[-8.5, 0, 8.5].map((dx) => <path key={dx} d={STREAM} transform={`translate(${dx} 0)`} />)}
              </g>
            </g>
          </g>
          {/* 접촉 냉각 — 표피를 보호한다 */}
          {[-12, -6, 0, 6, 12].map((dx, i) => <circle key={dx} cx={dx} cy="5.4" r="1.5" fill="#fff" stroke="#8a6656" strokeWidth="0.5" className={css.cold} style={{ '--late': `${i * 0.12}s` } as CSSProperties} />)}
          {[...ENERGY.dermis, ...ENERGY.fat].map(([dx, d], i) => (
            <circle key={i} cx={dx} cy={d} r="2.7" fill="#f3b562" stroke="#8f4f10" strokeWidth="0.65" className={css.energy} style={{ '--late': `${(0.05 + d * 0.009).toFixed(2)}s` } as CSSProperties} />
          ))}
        </g>
      )}

      {row === 2 && (
        <g key={`eat${tour.turn}`} clipPath="url(#onda-fat)">
          {PREY.map(({ cell: [cx, cy], i }, n) => (
            <g key={i} transform={`translate(${cx} ${cy})`}>
              <g
                className={css.eater}
                style={{ '--late': `${n * 0.5}s`, '--fx': `${n % 2 ? 16 : -16}px`, '--fy': `${n % 2 ? 10 : -8}px`, '--tx': `${n % 2 ? -13 : 14}px`, '--ty': `${n % 2 ? -7 : 9}px` } as CSSProperties}
              >
                <path d={EATER} fill="#fffdfa" stroke="#6b4a3f" strokeWidth="0.7" />
                <path d="M-3.4 -1.2C-3.4 -3.6 0.8 -4 2.6 -2.2C4.4 -0.2 2.8 2.8 1 2.6C-0.2 2.4 0.2 0.8 -1 0.6C-2.2 0.4 -3.4 0.4 -3.4 -1.2Z" fill="#a88072" />
              </g>
            </g>
          ))}
        </g>
      )}
    </SkinModel>
  );
}

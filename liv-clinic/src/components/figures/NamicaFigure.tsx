import type { CSSProperties } from 'react';
import ModelFrame, { Picture } from './ModelFrame';
import css from './figure.module.css';
import { FILES, GLASS, NAMES, PARTICLES, RISE, VIEW } from './generated/namica';
import type { FigureTour } from './useFigureTour';

/** 통에 적는 이름 — 큰 입자부터 */
const LABELS = ['MICRO', 'SUB', 'NANO'];
export const NAMICA_ROWS = [0, 1, 2];
export const NAMICA_DWELL = [6400, 6400, 7200];
/** 움직이지 않을 때 보여 줄 장면 — 큰 입자는 다 녹고, 중간 입자가 풀려나오고, 작은 입자는 남아 있다 */
export const NAMICA_REST = 1;

/** 통 입구에서 실까지 오르는 방울 [가로로 벗어난 거리, 오른 정도]. 줄지어 보이지 않게 흩어 놓는다. */
const DROPS = [-24, 8, -8, 22, -16, 14, 0, 27, -28, 3, -12, 18, -4, 10].map((dx, i) => [dx, 0.02 + i / 15] as const);
const TURNS = [0, 0.45, 0.8];

/** 나미카 — 크기가 다른 세 입자가 큰 것부터 차례로 녹아 히알루론산이 실로 올라간다 */
export default function NamicaFigure({ tour }: { tour: FigureTour }) {
  const now = tour.row;

  return (
    <ModelFrame view={VIEW}>
      <Picture src={FILES.bench} />
      <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full" strokeLinejoin="round" strokeLinecap="round">
        <defs>
          <radialGradient id="namica-ball" cx="0.36" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#fff3da" />
            <stop offset="0.45" stopColor="#f3b562" />
            <stop offset="1" stopColor="#c8822f" />
          </radialGradient>
        </defs>
        {GLASS.map(({ floor, mouth }, jar) => (
          <g key={LABELS[jar]}>
            {PARTICLES[jar].map(([cx, cy, r], i) => {
              // 풀려나오는 동안에는 셋에 둘이 녹고, 다음 단계로 넘어가면 모두 녹아 있다
              const melted = jar < now || (jar === now && i % 3 !== 0);
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="url(#namica-ball)"
                  stroke="#8f5a1c"
                  strokeWidth="0.8"
                  className={css.cell}
                  style={{ '--late': jar === now ? `${(0.3 + ((i * 7) % 11) * 0.22).toFixed(2)}s` : '0s', transform: melted ? 'scale(0.42)' : 'scale(1)', opacity: melted ? 0.32 : 1 } as CSSProperties}
                />
              );
            })}
            {jar === now && (
              <g key={tour.turn} fill="#e08a1e" stroke="#8f4f10" strokeWidth="0.5">
                {DROPS.map(([dx, t], i) => (
                  <g key={i} transform={`translate(${(mouth.cx + RISE[0] * t + dx * (1 - t * 0.35)).toFixed(1)} ${(mouth.cy + RISE[1] * t * 0.86).toFixed(1)})`}>
                    <circle r={3.3 - TURNS[jar]} className={css.rise} style={{ '--late': `${((i * 5) % 14) * 0.17}s` } as CSSProperties} />
                  </g>
                ))}
              </g>
            )}
            {/* 앞쪽 유리 */}
            <g fill="none" stroke="#a88467">
              <path d={`M${mouth.cx - mouth.rx} ${mouth.cy}V${floor.cy}A${floor.rx} ${floor.ry} 0 0 0 ${floor.cx + floor.rx} ${floor.cy}V${mouth.cy}`} />
              <path d={`M${mouth.cx - mouth.rx} ${mouth.cy}A${mouth.rx} ${mouth.ry} 0 0 0 ${mouth.cx + mouth.rx} ${mouth.cy}`} strokeWidth="1.6" />
              <path d={`M${mouth.cx - mouth.rx + 7} ${mouth.cy + 22}V${floor.cy - 6}`} stroke="#fff" strokeWidth="4" opacity="0.75" />
              <path d={`M${mouth.cx - mouth.rx + 14} ${mouth.cy + 26}V${mouth.cy + 60}`} stroke="#fff" strokeWidth="1.8" opacity="0.75" />
            </g>
          </g>
        ))}
      </svg>
      {NAMES.map(({ label: [x, y] }, i) => (
        <span key={LABELS[i]} aria-hidden="true" className={`absolute -translate-x-1/2 -translate-y-full transition-colors duration-300 ${i === now ? 'font-bold' : 'text-primary-ink'}`} style={{ left: `${x}%`, top: `${y}%` }}>
          {LABELS[i]}
        </span>
      ))}
    </ModelFrame>
  );
}

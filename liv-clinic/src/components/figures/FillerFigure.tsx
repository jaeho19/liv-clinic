import type { CSSProperties } from 'react';
import ModelFrame, { Picture } from './ModelFrame';
import css from './figure.module.css';
import { ACROSS, FILES, GELS, NAMES, VIEW } from './generated/filler';
import type { FigureTour } from './useFigureTour';

/** 같은 추를 올렸을 때 남는 높이와 옆으로 퍼지는 정도 — 순서만 뜻이 있고 잰 값이 아니다 */
export const PRESSED = [
  { tall: 0.42, wide: 1.2, bulge: 6 },
  { tall: 0.68, wide: 1.1, bulge: 3.4 },
  { tall: 0.92, wide: 1.02, bulge: 0.8 },
] as const;
const INK = [
  { light: '#fff4e0', body: '#f7dcae', edge: '#e6bd82', line: '#b98a4e' },
  { light: '#fdeacb', body: '#f0c283', edge: '#d9a058', line: '#a0702f' },
  { light: '#f9dcae', body: '#e3a85c', edge: '#bd7f33', line: '#865517' },
] as const;
export const FILLER_ROWS = [0, 1, 2];
export const FILLER_DWELL = [6600, 6600, 6600];
export const FILLER_REST = 1;

/** 필러의 경도 — 같은 무게를 올린 젤 셋. 고른 젤에서는 추를 들었다 다시 놓는다. */
export default function FillerFigure({ tour, names }: { tour: FigureTour; names: readonly string[] }) {
  return (
    <ModelFrame view={VIEW}>
      <Picture src={FILES.bench} />
      {GELS.map(({ floor, mouth }, i) => {
        const { tall, wide, bulge } = PRESSED[i];
        const height = floor.cy - mouth.cy;
        // 판 사이에 낀 젤 — 옆이 부르다
        const [left, right, waist] = [floor.cx - floor.rx, floor.cx + floor.rx, (mouth.cy + floor.cy) / 2 + 3];
        const drop = (100 * height * (1 - tall)) / VIEW.height;
        const now = i === tour.row;
        const id = `gel-${i}`;
        return (
          <div key={id} className="absolute inset-0">
            <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full" strokeLinejoin="round">
              <linearGradient id={id}>
                <stop offset="0" stopColor={INK[i].light} />
                <stop offset="0.45" stopColor={INK[i].body} />
                <stop offset="1" stopColor={INK[i].edge} />
              </linearGradient>
              <g
                key={now ? `now${tour.turn}` : 'rest'}
                className={now ? css.squash : undefined}
                style={{ '--sx': wide, '--sy': tall, transformOrigin: `${floor.cx}px ${floor.cy}px`, transform: `scale(${wide}, ${tall})` } as CSSProperties}
              >
                <path
                  d={`M${left} ${mouth.cy}Q${left - bulge * 2} ${waist} ${left} ${floor.cy}A${floor.rx} ${floor.ry} 0 0 0 ${right} ${floor.cy}Q${right + bulge * 2} ${waist} ${right} ${mouth.cy}Z`}
                  fill={`url(#${id})`}
                  stroke={INK[i].line}
                  vectorEffect="non-scaling-stroke"
                />
                <ellipse cx={mouth.cx} cy={mouth.cy} rx={mouth.rx} ry={mouth.ry} fill={INK[i].light} stroke={INK[i].line} vectorEffect="non-scaling-stroke" />
                <path d={`M${left + 8} ${mouth.cy + 26}Q${left + 8 - bulge * 1.6} ${waist + 6} ${left + 8} ${floor.cy + 2}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.65" vectorEffect="non-scaling-stroke" />
              </g>
            </svg>
            <div className="absolute inset-0" style={{ transform: `translate(${ACROSS[i][0]}%, ${ACROSS[i][1]}%)` }}>
              <div key={now ? `now${tour.turn}` : 'rest'} className={`absolute inset-0 ${now ? css.press : ''}`} style={{ '--drop': `${drop.toFixed(3)}%`, '--more': `${((100 * height * 0.035) / VIEW.height).toFixed(3)}%`, transform: `translateY(${drop.toFixed(3)}%)` } as CSSProperties}>
                <Picture src={FILES.tool} />
              </div>
            </div>
          </div>
        );
      })}
      {NAMES.map(({ label: [x, y] }, i) => (
        <span key={names[i]} aria-hidden="true" className={`absolute -translate-x-1/2 -translate-y-full whitespace-nowrap transition-colors duration-300 ${i === tour.row ? 'font-bold' : 'text-primary-ink'}`} style={{ left: `${x}%`, top: `${y}%` }}>
          {names[i]}
        </span>
      ))}
    </ModelFrame>
  );
}

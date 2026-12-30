import type { CSSProperties } from 'react';
import css from './figure.module.css';

/** 제모의 장면 — 줄마다(755nm, 1064nm) 세 자리를 차례로 비춘다 */
export const SWEEP = [0, 1].flatMap((row) => [0, 1, 2].map((stop) => ({ row, stop })));
export const SWEEP_ROWS = SWEEP.map((scene) => scene.row);
export const SWEEP_DWELL = SWEEP.map(() => 3100);
/** 움직이지 않을 때 보여 줄 장면 — 깊이 닿는 파장이 가운데를 비추는 모습 */
export const SWEEP_REST = 4;

/** 자에 적는 파장 */
export const WAVES = ['755nm', '1064nm'] as const;

/** 빛 한 줄기의 폭(반) */
const HALF = 9.6;
const RAYS = [-6.4, -2.2, 2.2, 6.4];

/** 기구 아래로 내려가는 빛. depth 까지 닿고 거기서 옅어진다. */
export default function LaserLight({ x, depth, half = HALF }: { x: number; depth: number; half?: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <defs>
        <linearGradient id="laser-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={depth}>
          <stop offset="0" stopColor="#f3b562" stopOpacity="0.8" />
          <stop offset="0.7" stopColor="#f3b562" stopOpacity="0.42" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="laser-glow">
          <stop offset="0" stopColor="#f39a2e" stopOpacity="0.95" />
          <stop offset="0.5" stopColor="#f3b562" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x={-half} width={half * 2} height={depth} fill="url(#laser-fade)" className={css.shaft} />
      <g stroke="#a8641c" strokeWidth="0.75" strokeDasharray="5 13">
        {RAYS.map((dx, i) => (
          <path key={dx} d={`M${((dx * half) / HALF).toFixed(1)} 0V${depth - 5}`} className={css.ray} style={{ '--late': `${i * -0.11}s` } as CSSProperties} />
        ))}
      </g>
    </g>
  );
}

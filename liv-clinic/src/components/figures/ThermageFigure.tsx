import type { CSSProperties } from 'react';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { PARKED } from './generated/stage';
import { DERMIS, FIBERS, MODEL, NEW_FIBERS, STOPS, TEMPERATURE } from './generated/thermage';
import type { FigureTour } from './useFigureTour';

/** 장면 — 1단계는 세 자리를 옮겨 가며 데우고, 2단계는 한자리에서 조이고, 3단계는 기구가 물러난다 */
const SCENES = [
  { row: 0, x: STOPS[0], warm: 1, heat: 0.6 },
  { row: 0, x: STOPS[1], warm: 2, heat: 0.82 },
  { row: 0, x: STOPS[2], warm: 3, heat: 1 },
  { row: 1, x: STOPS[1], warm: 3, heat: 1 },
  { row: 2, x: PARKED, warm: 0, heat: 0.24 },
] as const;
export const THERMAGE_ROWS = SCENES.map((scene) => scene.row);
export const THERMAGE_DWELL = [2500, 2500, 3000, 5800, 6200];
/** 움직이지 않을 때 보여 줄 장면 — 진피 전체가 데워진 모습 */
export const THERMAGE_REST = 2;

const WARM = [
  { fiber: '#c08a5e', scale: '1, 1' },
  { fiber: '#a8641c', scale: '0.76, 1.22' },
  { fiber: '#d2a988', scale: '0.84, 1.1' },
] as const;

const { column } = TEMPERATURE;

/** 고주파 — 넓은 면으로 들어간 열이 진피에 고르게 퍼지고, 콜라겐이 짧아진 뒤 새 결이 더해진다 */
export default function ThermageFigure({ tour, layers, temperature }: { tour: FigureTour; layers: readonly string[]; temperature: string }) {
  const scene = SCENES[tour.frame];
  const raised = scene.x === PARKED;

  return (
    <SkinModel
      model={MODEL}
      tour={tour}
      at={scene.x}
      raised={raised}
      wasRaised={SCENES[tour.previous].x === PARKED}
      layers={layers}
      shifts={['-50%', '-50%', 'calc(-75% + 0.25em)', '-50%']}
      wide={layers.some((name) => name.length > 20)}
      marks={[{ at: TEMPERATURE.label, text: temperature.length > 9 ? temperature.replace(' ', '\n') : temperature, on: !raised }]}
    >
      <defs>
        <radialGradient id="thermage-heat">
          <stop offset="0" stopColor="#f3a24a" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#f3b562" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </radialGradient>
        <clipPath id="thermage-dermis"><path d={DERMIS.clip} /></clipPath>
      </defs>

      <g clipPath="url(#thermage-dermis)">
        {STOPS.map((x, i) => (
          <g key={x} className={css.heat} style={{ opacity: i < scene.warm ? 1 : 0 }}>
            <ellipse cx={x} cy={(DERMIS.top + DERMIS.low) / 2} rx="31" ry="22" fill="url(#thermage-heat)" className={css.heatPulse} />
          </g>
        ))}
      </g>

      <g fill="none" strokeWidth="0.95">
        {FIBERS.map((fiber, i) => (
          <g key={i} transform={`translate(${fiber.x} ${fiber.d})`}>
            <g className={scene.row === 1 ? css.tighten : undefined} style={{ '--late': `${(i % 4) * 0.06}s` } as CSSProperties}>
              <path d={fiber.path} stroke={WARM[scene.row].fiber} className={css.fiber} style={{ transform: `scale(${WARM[scene.row].scale})` }} />
            </g>
          </g>
        ))}
      </g>
      {scene.row === 2 && (
        <g key={tour.turn} fill="none" stroke="#e08a1e" strokeWidth="1.35">
          {NEW_FIBERS.map((fiber, i) => (
            <path key={i} d={fiber.path} transform={`translate(${fiber.x} ${fiber.d})`} pathLength={1} className={css.grow} style={{ '--late': `${(0.3 + ((i * 5) % 7) * 0.12).toFixed(2)}s` } as CSSProperties} />
          ))}
        </g>
      )}
      {!raised && (
        <g key={`rf${tour.turn}`} transform={`translate(${scene.x} 0)`} fill="none" stroke="#8f4f10" strokeWidth="1.1">
          {[0, 0.2, 0.4].map((late) => <path key={late} d="M-15 0Q0 2.2 15 0" className={css.sheet} style={{ '--late': `${late}s` } as CSSProperties} />)}
        </g>
      )}

      {/* 온도계의 기둥 */}
      <circle cx={column.x} cy={column.bulb} r="2.5" fill="#d9822b" />
      <rect x={column.x - column.width / 2} y={column.top} width={column.width} height={column.bulb - column.top} rx="0.6" fill="#d9822b" className={css.column} style={{ transform: `scaleY(${scene.heat})` }} />
    </SkinModel>
  );
}

import type { CSSProperties } from 'react';
import LaserLight from './LaserLight';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { CELLS, CHUNKS, CLUMP, LYMPH, MODEL } from './generated/pigment';
import type { FigureTour } from './useFigureTour';

/** 나노초는 왼쪽 덩어리, 피코초는 오른쪽 덩어리 */
const X = [-34, 26] as const;
type State = 'whole' | 'split' | 'leaving';
/** 장면 — 줄마다(나노초, 피코초) 온전한 덩어리 위에 서고, 빛으로 나누고, 이어서 조각이 빠져나간다 */
const SCENES: readonly { row: 0 | 1; state: State }[] = [0, 1].flatMap((row) => (['whole', 'split', 'leaving'] as const).map((state) => ({ row: row as 0 | 1, state })));
export const PICO_ROWS = SCENES.map((scene) => scene.row);
export const PICO_DWELL = [1700, 2600, 4400, 1700, 2400, 4600];
/** 움직이지 않을 때 보여 줄 장면 — 두 덩어리가 나뉜 크기를 견줄 수 있는 모습 */
export const PICO_REST = 4;

const { half } = LYMPH;
/** 림프관 — 판막이 있는 자리마다 잘록하다 */
const WALLS = [-1, 1].map((sign) => `M-60 ${LYMPH.d + sign * half}${Array.from({ length: 6 }, () => `q10 ${-sign * -1.6} 20 0`).join('')}`);
const TUBE = `${WALLS[0]}V${LYMPH.d + half}${Array.from({ length: 6 }, () => 'q-10 1.6 -20 0').join('')}Z`;

/** 알갱이 하나가 지금 있을 자리. 나노초는 큰 조각째로 움직이고, 피코초는 하나씩 흩어져 림프관에 든다. */
function place(cell: (typeof CELLS)[number], fine: boolean, state: State) {
  if (state === 'whole') return { x: cell.x, d: cell.d, size: 1 };
  if (!fine) {
    const chunk = CHUNKS[cell.g];
    const down = state === 'leaving' ? 7 : 0;
    return { x: cell.x + chunk.x, d: cell.d + chunk.d + down, size: 1 };
  }
  return state === 'split' ? { x: cell.sx, d: cell.sd, size: 0.52 } : { x: cell.vx, d: LYMPH.d - CLUMP.d + cell.vd, size: 0.44 };
}

const Clump = ({ fine, state, live }: { fine: boolean; state: State; live: boolean }) => (
  <g fill="#7d4a28">
    {CELLS.map((cell, i) => {
      const { x, d, size } = place(cell, fine, state);
      const flowing = fine && live && state === 'leaving';
      return (
        <g key={i} className={flowing ? css.drain : undefined} style={{ '--late': `${(1.5 + (i % 9) * 0.16).toFixed(2)}s` } as CSSProperties}>
          <circle
            r={CLUMP.r}
            className={css.piece}
            style={{
              transform: `translate(${x.toFixed(2)}px, ${d.toFixed(2)}px) scale(${size})`,
              '--late': live ? (state === 'split' ? '0.4s' : `${((i % 7) * 0.08).toFixed(2)}s`) : '0s',
              '--for': state === 'leaving' ? (fine ? '1.3s' : '4s') : fine ? '0.35s' : '0.7s',
            } as CSSProperties}
          />
        </g>
      );
    })}
  </g>
);

/** 나노초와 피코초 — 같은 색소 덩어리가 크게 나뉘는 것과 미세하게 나뉘는 것. 빠르기와 조각 수는 견주기 위한 그림일 뿐이다. */
export default function PicoFigure({ tour }: { tour: FigureTour }) {
  const { row, state: now } = SCENES[tour.frame];
  const stateOf = (side: number): State => (side === row ? now : side < row ? 'leaving' : 'whole');
  // 같은 줄을 되풀이하거나 처음으로 돌아가면 덩어리를 새로 그린다
  const cycle = tour.turn - tour.frame;

  return (
    <SkinModel model={MODEL} tour={tour} at={X[row]} glide={now === 'whole' ? undefined : 0} lit={now === 'split'} tempo={now === 'split' ? { arrive: 0.1, beat: 2.6 } : undefined}>
      {/* 림프관 */}
      <path d={TUBE} fill="#fbf1de" />
      <g fill="none" stroke="#a88467" strokeWidth="0.8">
        {WALLS.map((wall) => <path key={wall} d={wall} />)}
        {[-40, -20, 0, 20, 40].map((x) => <path key={x} d={`M${x} ${LYMPH.d - half}q4 2 5 ${half - 0.6}M${x} ${LYMPH.d + half}q4 -2 5 ${-half + 0.6}`} strokeWidth="0.65" />)}
      </g>
      <path d={`M-60 ${LYMPH.d}H60`} fill="none" stroke="#dcbf92" strokeWidth="1.1" strokeDasharray="2.4 6.6" className={css.flow} />

      {now === 'split' && <LaserLight key={`light${tour.turn}`} x={X[row]} depth={CLUMP.d + 13} />}
      {X.map((x, side) => (
        <g key={`${side}-${cycle}`} transform={`translate(${x} ${CLUMP.d})`}>
          <g className={stateOf(side) === 'whole' ? css.fresh : undefined}>
            {side === row && now === 'split' && <circle key={tour.turn} r="15" fill="url(#laser-glow)" className={side ? css.snap : css.bloom} />}
            <Clump fine={side === 1} state={stateOf(side)} live={side === row} />
          </g>
        </g>
      ))}
    </SkinModel>
  );
}

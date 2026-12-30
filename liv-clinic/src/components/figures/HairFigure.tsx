import LaserLight, { SWEEP, WAVES } from './LaserLight';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { CURSOR, FOLLICLES, MODEL, REACH, STOPS } from './generated/laser';
import { DEPTH } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/** 제모 — 755nm 는 얕은 모낭까지, 1064nm 는 깊은 모낭까지 닿고, 털을 따라 털뿌리로 열이 모인다 */
export default function HairFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const { row, stop } = SWEEP[tour.frame];

  return (
    <SkinModel
      model={MODEL}
      tour={tour}
      at={STOPS[stop]}
      layers={layers}
      marks={REACH.map((reach, i) => ({ at: reach.label, text: WAVES[i], on: i === row }))}
      over={<g className={css.cursor} style={{ transform: `translateY(${((REACH[row].d - REACH[0].d) * DEPTH).toFixed(2)}px)` }} dangerouslySetInnerHTML={{ __html: CURSOR }} />}
    >
      {STOPS.map((x, i) =>
        FOLLICLES.map((hair, kind) => {
          const hit = kind === row && i === stop;
          // 이번에 지나온 모낭에는 온기가 남는다
          const warm = kind === row && i < stop;
          return (
            <g key={`${x}-${kind}`} transform={`translate(${x + hair.dx} 0)`}>
              <path d={hair.gland} fill="#f7e3cd" stroke="#a88467" strokeWidth="0.55" />
              <path d={hair.sheath} fill="#f6e2d4" stroke="#8a6656" strokeWidth="0.75" />
              <path d={hair.bulb} fill={warm || hit ? '#f3b562' : '#cfa58a'} className={css.ember} />
              <path d={hair.papilla} fill="none" stroke="#8a4f3a" strokeWidth="0.6" />
              <path d={hair.shaft} fill="none" stroke="#4a342b" strokeWidth={kind ? 1.75 : 1.4} />
              {hit && (
                <g key={tour.turn}>
                  <circle cx={hair.root[0]} cy={hair.root[1]} r="9.5" fill="url(#laser-glow)" className={css.bloom} />
                  <path d={hair.shaft} fill="none" stroke="#f3a63f" strokeWidth={kind ? 1.75 : 1.4} pathLength={1} className={css.conduct} />
                  <circle cx={hair.root[0]} cy={hair.root[1]} r="4" fill="none" stroke="#a8641c" strokeWidth="0.8" className={css.ripple} />
                </g>
              )}
            </g>
          );
        })
      )}
      <LaserLight key={tour.turn} x={STOPS[stop]} depth={REACH[row].d} />
    </SkinModel>
  );
}

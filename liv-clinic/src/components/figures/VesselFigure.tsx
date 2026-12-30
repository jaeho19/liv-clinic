import SkinModel from './SkinModel';
import LaserLight, { WAVES } from './LaserLight';
import css from './figure.module.css';
import { CURSOR, MODEL, REACH, STOPS, VESSELS } from './generated/laser';
import { DEPTH } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/** 관 하나 — 바깥선, 속, 윗면의 밝은 줄 */
const Tube = ({ d, width }: { d: string; width: number }) => (
  <>
    <path d={d} stroke="#8a4538" strokeWidth={width + 1} />
    <path d={d} stroke="#c9796a" strokeWidth={width} />
    <path d={d} stroke="#e7b0a2" strokeWidth={width * 0.26} transform={`translate(0 ${-width * 0.22})`} />
  </>
);

/** 장면마다 세 자리를 차례로 비춘다. 파장은 1064nm 하나라 목록의 줄은 나뉘지 않는다. */
export const VESSEL_ROWS = STOPS.map(() => 0);
export const VESSEL_DWELL = STOPS.map(() => 3100);
export const VESSEL_REST = 1;

/** 1064nm 가 닿는 깊이 */
const DEEP = REACH[1];

/** 혈관 — 1064nm 가 진피의 깊은 혈관에 흡수된다. 표피 가까이의 가는 혈관은 구조로만 보인다. */
export default function VesselFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const x = STOPS[tour.frame];

  return (
    <SkinModel
      model={MODEL}
      tour={tour}
      at={x}
      layers={layers}
      marks={[{ at: DEEP.label, text: WAVES[1], on: true }]}
      over={<g style={{ transform: `translateY(${((DEEP.d - REACH[0].d) * DEPTH).toFixed(2)}px)` }} dangerouslySetInnerHTML={{ __html: CURSOR }} />}
    >
      <defs>
        <clipPath id="vessel-front"><rect x="-60" width="120" height="84" /></clipPath>
        <clipPath id="vessel-spot"><rect x={x - 10} y="46" width="20" height="34" /></clipPath>
      </defs>
      <g fill="none" clipPath="url(#vessel-front)">
        <Tube d={VESSELS.branches} width={1.7} />
        <Tube d={VESSELS.loops} width={0.9} />
        <Tube d={VESSELS.shallow} width={2.1} />
        <Tube d={VESSELS.deep} width={6} />
        {/* 흐르는 피 */}
        <g stroke="#8a2f25" className={css.flow}>
          <path d={VESSELS.shallow} strokeWidth="1.1" strokeDasharray="1.6 7.4" />
          <path d={VESSELS.deep} strokeWidth="2.1" strokeDasharray="2.2 6.8" />
          <path d={VESSELS.deep} strokeWidth="1.5" strokeDasharray="1.4 7.6" strokeDashoffset="4" transform="translate(0 1.5)" />
        </g>
      </g>
      <LaserLight key={`light${tour.turn}`} x={x} depth={DEEP.d + 4} />
      {/* 빛을 받은 혈관 */}
      <g key={`hit${tour.turn}`} clipPath="url(#vessel-spot)">
        <ellipse cx={x} cy="66" rx="15" ry="12" fill="url(#laser-glow)" className={css.bloom} />
        <path d={VESSELS.deep} fill="none" stroke="#f3a63f" strokeWidth="5" className={css.absorb} />
      </g>
    </SkinModel>
  );
}

import type { CSSProperties } from 'react';
import SkinModel from './SkinModel';
import css from './figure.module.css';
import { DEPTH } from './generated/stage';
import type { FigureTour } from './useFigureTour';

type Stop = { mm: number; x: number; d: number; label: readonly [number, number] };

type Props = {
  model: Parameters<typeof SkinModel>[0]['model'];
  /** 깊이마다 핸드피스가 서는 자리 */
  stops: readonly Stop[];
  /** 자를 타는 바늘(첫 자리에 그려 둔 것) */
  cursor: string;
  tour: FigureTour;
  layers: readonly string[];
  /** 한 번에 맺는 초점 셋 대신, 1초에 일곱 샷을 잇달아 쏜다 */
  rapid?: boolean;
};

/** 두 줄로 접힌 이름은 가운데 두 층끼리 부딪힌다 — 위 이름은 위로, 아래 이름은 아래로 자란다 */
const SHIFTS = ['-50%', 'calc(-75% + 0.25em)', 'calc(-25% - 0.25em)', '-50%'];

export const THREE = { offsets: [-8, 0, 8], half: 3.7, r: 3.4, arcs: [0, 0.16, 0.32], gap: 0 };
export const SEVEN = { offsets: [-12, -8, -4, 0, 4, 8, 12], half: 1.9, r: 1.75, arcs: [0], gap: 1 / 7 };

/** 지나온 깊이에 남는 옅은 초점 */
export const FocusRow = ({ shot, className = '' }: { shot: typeof THREE; className?: string }) => (
  <g className={`fill-[#f3dcbd] stroke-[#c39f77] ${className}`}>
    {shot.offsets.map((dx) => <circle key={dx} cx={dx} r={shot.r} strokeWidth="0.65" />)}
  </g>
);

/** 겉에서 넓게 들어가 깊이 d 에 모이는 초음파. rapid 면 왼쪽부터 잇달아 쏜다. */
export const Shot = ({ shot, d, rapid = false }: { shot: typeof THREE; d: number; rapid?: boolean }) => (
  <g className={rapid ? css.rapid : css.focus} style={{ '--d': `${d}px` } as CSSProperties}>
    {shot.offsets.map((dx, i) => (
      <g key={dx} transform={`translate(${dx} 0)`} style={{ '--at': `${(i * shot.gap).toFixed(3)}s` } as CSSProperties}>
        <path d={`M${-shot.half} 0H${shot.half}L0.35 ${d}H-0.35Z`} className={`fill-lamp ${css.beam}`} />
        {shot.arcs.map((late) => (
          <path
            key={late}
            d={`M${-shot.half} 1.3Q0 ${rapid ? -0.4 : -1.1} ${shot.half} 1.3`}
            className={`fill-none stroke-[#8f4f10] ${css.arc}`}
            strokeWidth="0.85"
            style={{ '--late': `${late}s` } as CSSProperties}
          />
        ))}
        <g transform={`translate(0 ${d})`}>
          <circle r={shot.r} className={`fill-none stroke-lamp ${css.ring}`} strokeWidth="1.1" />
          <circle r={shot.r} className={`fill-lamp stroke-[#8f4f10] ${css.dot}`} strokeWidth="0.65" />
        </g>
      </g>
    ))}
  </g>
);

/**
 * 집속 초음파 — 겉에서 넓게 들어간 초음파가 한 깊이에 모여 초점을 맺는다. 울쎄라와 슈링크가 함께 쓴다.
 * 장면 하나가 깊이 하나다. 지나온 깊이에는 옅은 초점이 남는다.
 */
export default function UltrasoundFigure({ model, stops, cursor, tour, layers, rapid = false }: Props) {
  const { frame, reached, turn } = tour;
  const shot = rapid ? SEVEN : THREE;
  const stop = stops[frame];

  return (
    <SkinModel
      model={model}
      tour={tour}
      at={stop.x}
      layers={layers}
      shifts={SHIFTS}
      wide={layers.some((name) => name.length > 20)}
      marks={stops.map((s, i) => ({ at: s.label, text: `${s.mm.toFixed(1)}mm`, on: i === frame }))}
      over={<g className={css.cursor} style={{ transform: `translateY(${((stop.d - stops[0].d) * DEPTH).toFixed(2)}px)` }} dangerouslySetInnerHTML={{ __html: cursor }} />}
    >
      {stops.map((s, i) => (
        <g key={s.mm} transform={`translate(${s.x} ${s.d})`}>
          <FocusRow shot={shot} className={`transition-opacity duration-300 ${i <= reached && i !== frame ? 'opacity-100' : 'opacity-0'}`} />
        </g>
      ))}
      <g key={turn} transform={`translate(${stop.x} 0)`}>
        <Shot shot={shot} d={stop.d} rapid={rapid} />
      </g>
    </SkinModel>
  );
}

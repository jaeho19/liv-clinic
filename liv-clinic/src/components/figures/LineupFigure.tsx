import type { CSSProperties, ReactNode } from 'react';
import { Picture } from './ModelFrame';
import css from './figure.module.css';
import { DERMIS, ENERGY, FAT, FILES, FOCI, FRONT, NAMES, PAN, PLACES, THREAD, VIEW } from './generated/lineup';
import { STREAM } from './OndaFigure';
import { Strand } from './ThreadFigure';
import { FocusRow, SEVEN, Shot, THREE } from './UltrasoundFigure';
import type { FigureTour } from './useFigureTour';

export const LINEUP = PLACES.map((place) => place.id);
type Id = (typeof LINEUP)[number];

/** 장면 — 초음파 두 가지는 깊이마다, 실은 넣을 때와 당길 때가 따로다 */
const SCENES: readonly { id: Id; step: number; dwell: number }[] = [
  ...FOCI.ulthera.map((_, step) => ({ id: 'ulthera' as const, step, dwell: step ? 2300 : 2700 })),
  { id: 'thermage', step: 0, dwell: 5000 },
  { id: 'onda', step: 0, dwell: 5000 },
  { id: 'density', step: 0, dwell: 5000 },
  ...FOCI.shurink.map((_, step) => ({ id: 'shurink' as const, step, dwell: step ? 1700 : 2100 })),
  { id: 'thread', step: 0, dwell: 3300 },
  { id: 'thread', step: 1, dwell: 4200 },
];
export const LINEUP_ROWS = SCENES.map((scene) => LINEUP.indexOf(scene.id));
export const LINEUP_DWELL = SCENES.map((scene) => scene.dwell);
/** 움직이지 않을 때 보여 줄 장면 — 여섯 자리에 모두 표시가 있고, 울쎄라가 SMAS 에 맺힌다 */
export const LINEUP_REST = FOCI.ulthera.length - 1;

/** 다음 깊이로 넘어갈 때는 기구가 이미 내려와 있다 */
const tempoOf = (id: Id, step: number) => ({ '--arrive': step && id !== 'thread' ? '0.15s' : '0.8s', '--beat': id === 'ulthera' ? '2.3s' : id === 'shurink' ? '1.7s' : '2.8s' }) as CSSProperties;

const DOT = { r: 2.5, fill: '#f3dcbd', stroke: '#a88467', strokeWidth: 0.6 };

/** 시술마다 에너지가 닿는 자리. 고르지 않은 것도 옅게 남아 여섯을 한눈에 견준다. */
function Reach({ id, on, step, turn }: { id: Id; on: boolean; step: number; turn: number }) {
  if (id === 'ulthera' || id === 'shurink') {
    const shot = id === 'ulthera' ? THREE : SEVEN;
    const depths = FOCI[id];
    return (
      <>
        {depths.map((d, i) => <g key={d} transform={`translate(0 ${d})`}><FocusRow shot={shot} className={on && i === step ? 'opacity-0' : ''} /></g>)}
        {on && <Shot key={turn} shot={shot} d={depths[step]} rapid={id === 'shurink'} />}
      </>
    );
  }
  if (id === 'thread') return <g key={on && !step ? turn : 'in'} fill="none" className={on && !step ? css.insert : undefined}><Strand item={THREAD} entering={on && !step} pull={on && step === 1} /></g>;
  if (id === 'onda') {
    return (
      <>
        <g clipPath="url(#lineup-wave)" opacity={on ? 1 : 0.4}>
          <g className={on ? css.stream : undefined} fill="none" stroke="#a8641c" strokeWidth="0.9">
            {[-9, 0, 9].map((dx) => <path key={dx} d={STREAM} transform={`translate(${dx} 0)`} />)}
          </g>
        </g>
        {[...ENERGY.dermis, ...ENERGY.fat].map(([cx, cy], i) =>
          on ? <circle key={`${turn} ${i}`} cx={cx} cy={cy} r="2.5" fill="#f3b562" stroke="#8f4f10" strokeWidth="0.65" className={css.energy} style={{ '--late': `${(cy * 0.012).toFixed(2)}s` } as CSSProperties} />
            : <circle key={i} cx={cx} cy={cy} {...DOT} />
        )}
      </>
    );
  }
  // 고주파 둘 — 써마지는 넓게 한 덩어리, 덴서티는 같은 간격으로 고르게
  const middle = (DERMIS.top + DERMIS.low) / 2;
  return (
    <>
      <g opacity={on ? 1 : 0.55} className="transition-opacity duration-500">
        {id === 'thermage'
          ? <ellipse cy={middle} rx="29" ry="15" fill="url(#lineup-heat)" className={on ? css.heatPulse : undefined} />
          : [-20, -10, 0, 10, 20].map((dx, i) => <ellipse key={dx} cx={dx} cy={middle} rx="6.4" ry="10.5" fill="url(#lineup-heat)" className={on ? css.heatPulse : undefined} style={{ animationDelay: `${i * 0.08}s` }} />)}
      </g>
      {on && (
        <g key={turn} fill="none" stroke="#8f4f10" strokeWidth="1.1" clipPath="url(#lineup-band)">
          {[0, 0.2, 0.4].map((late) => <path key={late} d={id === 'thermage' ? 'M-15 0Q0 2.2 15 0' : 'M-13 0H13'} className={css.sheet} style={{ '--late': `${late}s` } as CSSProperties} />)}
        </g>
      )}
    </>
  );
}

/** 층 이름. 넓은 화면에서는 블록 옆, 휴대폰에서는 창의 오른쪽 끝에 붙박아 둔다. */
const LayerName = ({ children, className, left, top }: { children: ReactNode; className: string; left: number; top: number }) => (
  <span dir="auto" className={`absolute w-max -translate-y-1/2 text-left first-letter:uppercase ${className}`} style={{ left: `${left}%`, top: `${top}%`, maxWidth: `${100 - left}%` }}>{children}</span>
);

/**
 * 여섯 시술을 긴 피부 블록 하나에 나란히 놓은 모형. 어느 층에 어떻게 닿는지를 견준다.
 * 휴대폰에서는 그림을 키워 두고 고른 시술이 보이게 옆으로 옮긴다.
 */
export default function LineupFigure({ tour, layers }: { tour: FigureTour; layers: readonly string[] }) {
  const { id: now, step } = SCENES[tour.frame];
  const row = tour.row;
  const [panX, panY] = PAN.shifts[row];

  return (
    <div dir="ltr" className={`select-none text-xs leading-none text-walnut sm:text-sm sm:leading-none ${css.lineup}`} style={{ '--tall': PAN.tall, '--zoom': PAN.zoom, ...tempoOf(now, step) } as CSSProperties}>
      <div className={css.pane}>
        <div className={css.strip} style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}`, '--x': `${panX}cqw`, '--y': `${panY}cqw` } as CSSProperties}>
          <Picture src={FILES.bench} />
          <Picture src={FILES.block} />
          <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full" strokeLinejoin="round" strokeLinecap="round">
            <defs>
              <radialGradient id="lineup-heat">
                <stop offset="0" stopColor="#f0983a" stopOpacity="0.9" />
                <stop offset="0.6" stopColor="#f3b562" stopOpacity="0.65" />
                <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
              </radialGradient>
              <clipPath id="lineup-wave"><rect x="-14" y="0" width="28" height={FAT.low - 1} /></clipPath>
              <clipPath id="lineup-band"><rect x="-16" y="0" width="32" height={DERMIS.low - 1} /></clipPath>
            </defs>
            <g transform={FRONT}>
              {PLACES.map(({ id, x }, i) => (
                <g key={id} transform={`translate(${x} 0)`}>
                  <rect x="-30" y="0.5" width="60" height="83" fill="#fff3dc" className="transition-opacity duration-500" opacity={i === row ? 0.42 : 0} />
                  <Reach id={id} on={i === row} step={step} turn={tour.turn} />
                </g>
              ))}
            </g>
          </svg>
          {PLACES.map(({ id, lamp }, i) => (
            <div key={id} className={`absolute inset-0 ${css.dip}`} data-on={i === row}>
              <Picture src={FILES[id]} />
              {lamp && (
                <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full">
                  <path d={lamp} className={`fill-lamp ${css.lamp}`} data-raised={i !== row} data-turn={tour.turn % 2} />
                </svg>
              )}
            </div>
          ))}
          <Picture src={FILES.arm} />
          {NAMES.map(({ label: [x, y] }, i) => <LayerName key={i} className="hidden pl-2 sm:block lg:pl-3 lg:text-base lg:leading-none" left={x} top={y}>{layers[i]}</LayerName>)}
        </div>
      </div>
      {PAN.names.map((top, i) => <LayerName key={i} className="text-[0.6875rem] leading-none sm:hidden" left={PAN.gutter} top={top}>{layers[i]}</LayerName>)}
    </div>
  );
}

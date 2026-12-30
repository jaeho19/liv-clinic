import type { CSSProperties } from 'react';
import SkinModel, { slide } from './SkinModel';
import css from './figure.module.css';
import { MODEL, SPOTS } from './generated/pigment';
import { TOP } from './generated/stage';
import type { FigureTour } from './useFigureTour';

/**
 * 장면 — 줄은 IntelliTrak 의 세 가지다.
 * 위치만 읽으며 지나가기, 한 점씩 차례로 조사하기, 이미 조사한 자리로 돌아가면 빛이 나가지 않기.
 * done 은 그때까지 조사한 점의 수다.
 */
const SCENES = [
  { row: 0, spot: 0, done: 0, fire: false, glide: undefined },
  { row: 0, spot: 5, done: 0, fire: false, glide: 3 },
  { row: 1, spot: 0, done: 1, fire: true, glide: undefined },
  { row: 1, spot: 1, done: 2, fire: true, glide: 0.45 },
  { row: 1, spot: 2, done: 3, fire: true, glide: 0.45 },
  { row: 1, spot: 3, done: 4, fire: true, glide: 0.45 },
  { row: 2, spot: 0, done: 4, fire: false, glide: 1.8 },
  { row: 2, spot: 4, done: 5, fire: true, glide: 1.6 },
  { row: 2, spot: 5, done: 6, fire: true, glide: 0.45 },
] as const;
export const TRACK_ROWS = SCENES.map((scene) => scene.row);
export const TRACK_DWELL = [1300, 3400, 2000, 1100, 1100, 1800, 2700, 2700, 3000];
/** 움직이지 않을 때 보여 줄 장면 — 여섯 점이 나란히 놓인 모습 */
export const TRACK_REST = 8;

const { xs, y, r } = SPOTS;
/** 살갗의 앞 모서리에 놓인 위치 눈금 */
const TICKS = Array.from({ length: 21 }, (_, i) => xs[0] + i * 4);
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** 핸드피스의 위치를 읽어 가며 같은 크기의 점을 맞닿게 놓는다. 앞면의 빛기둥은 점마다 폭과 깊이가 같다. */
export default function TrackFigure({ tour }: { tour: FigureTour }) {
  const scene = SCENES[tour.frame];
  const x = xs[scene.spot];
  // 점을 새로 놓는 장면은 기구가 도착한 뒤에 켠다
  const arrive = scene.glide ?? 0.95;

  return (
    <SkinModel
      model={MODEL}
      tour={tour}
      at={x}
      glide={scene.glide}
      lit={scene.fire}
      tempo={{ arrive, beat: 2.6 }}
      over={
        <g transform={TOP}>
          {/* 지나온 위치 */}
          {TICKS.map((tick) => (
            <path
              key={tick}
              d={`M${tick} 27.6V${(tick - xs[0]) % 16 === 0 ? 23.4 : 25}`}
              strokeWidth="1"
              stroke={scene.row > 0 || tick <= x ? '#a8641c' : '#dcc3b4'}
              className={css.tick}
              style={{ '--late': scene.glide && scene.row === 0 ? `${(((tick - xs[0]) / 80) * scene.glide).toFixed(2)}s` : '0s' } as CSSProperties}
            />
          ))}
          {xs.map((cx, i) => {
            const fresh = scene.fire && i === scene.done - 1;
            return (
              <g key={cx} transform={`translate(${cx} ${y})`}>
                <circle r={r - 0.35} fill="#f7cf93" stroke="#a8641c" strokeWidth="0.7" className={css.spot} style={{ opacity: i < scene.done ? 1 : 0, transitionDelay: fresh ? `${arrive}s` : '0s' }} />
              </g>
            );
          })}
          {/* 기구를 따라다니는 위치 표시 */}
          <g className={css.follow} style={{ transform: `translateX(${x}px)`, ...slide(scene.glide) }}>
            <g transform={`translate(0 ${y})`} fill="none" stroke="#8f4f10" strokeWidth="1.1" className={css.seek}>
              {CORNERS.map(([a, b]) => <path key={`${a}${b}`} d={`M${a * 15} ${b * 9}V${b * 13.4}H${a * 10}`} />)}
            </g>
          </g>
        </g>
      }
    >
      <defs>
        <linearGradient id="track-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3b562" stopOpacity="0.85" />
          <stop offset="0.75" stopColor="#f3b562" stopOpacity="0.4" />
          <stop offset="1" stopColor="#f3b562" stopOpacity="0" />
        </linearGradient>
      </defs>
      {xs.map((cx, i) => {
        const fresh = scene.fire && i === scene.done - 1;
        return (
          <g key={cx} className={css.spot} style={{ opacity: i < scene.done ? 1 : 0, transitionDelay: fresh ? `${arrive}s` : '0s' }}>
            <rect x={cx - r + 0.35} width={r * 2 - 0.7} height="46" fill="url(#track-fade)" opacity="0.72" />
            {fresh && <rect key={tour.turn} x={cx - r + 0.35} width={r * 2 - 0.7} height="46" fill="url(#track-fade)" className={css.zap} />}
          </g>
        );
      })}
    </SkinModel>
  );
}

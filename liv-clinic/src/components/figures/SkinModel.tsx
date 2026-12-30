import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import css from './figure.module.css';
import { ARM, BENCH, FRONT, LIFT, RAIL, VIEW } from './generated/stage';
import type { FigureTour } from './useFigureTour';

type Model = {
  skin: string;
  tool: string;
  /** 짧은 팔 대신 쓰는 팔 */
  arm?: string;
  cartridge?: string;
  /** 기구를 그려 둔 자리 */
  x: number;
  /** 표시창 — 에너지가 나갈 때 불이 켜진다 */
  lamp: string | null;
  names: readonly (readonly [number, number])[];
};

type Props = {
  model: Model;
  tour: FigureTour;
  /** 기구가 선 자리(x)와 들어 올렸는지. was 는 바로 앞 장면. */
  at: number;
  raised?: boolean;
  wasRaised?: boolean;
  /** 위에서 아래로 층 이름 */
  layers?: readonly ReactNode[];
  /** 두 줄이 되는 이름이 이웃과 부딪히지 않게 옮기는 거리(자기 높이에 대한 비율) */
  shifts?: readonly string[];
  /** 왼쪽 자나 온도계의 숫자 */
  marks?: readonly { at: readonly [number, number]; text: string; on: boolean }[];
  /** 블록 앞면에 그리는 것 — 좌표는 (x, 깊이) */
  children?: ReactNode;
  /** 앞면이 아닌 화면 좌표로 그리는 것 */
  over?: ReactNode;
  /** 이름이 길어 줄이면 겹치는 언어에서는 휴대폰에서도 그림을 줄이지 않는다 */
  wide?: boolean;
  /** 들어 올리지 않고 살갗을 따라 미끄러지는 시간(초). 없으면 들었다 놓는다. */
  glide?: number;
  /** 에너지가 나가지 않는 장면에서는 표시창을 끈다 */
  lit?: boolean;
  /** 기구가 내려앉기까지의 시간과 한 박자(초) — 빠르게 넘어가는 그림에서 줄인다 */
  tempo?: { arrive: number; beat: number };
};

/**
 * 그림 폭. 목록을 읽는 동안 따라오므로 화면이 낮으면 그림을 줄여 목록이 보일 자리를 남긴다.
 * 층 이름은 그림 밖, 카드 끝까지 쓴다(긴 이름이 두 줄로 접히는 일을 줄인다).
 */
const WIDTH = 'sm:max-w-[min(34rem,max(50svh,17rem))] lg:max-w-[min(88%,62svh)]';

/** 살갗을 따라 미끄러질 때 기구와 그 아래의 빛이 함께 쓰는 움직임 */
export const slide = (seconds?: number): CSSProperties => (seconds === undefined ? {} : { transitionDuration: `${seconds}s`, transitionDelay: '0s', transitionTimingFunction: 'linear' });

const picture = (src: string) => <Image src={src} alt="" fill sizes="(min-width: 640px) 544px, 100vw" />;

/**
 * 피부 단면 모형. 받침과 팔은 모든 시술이 같고 블록과 기구가 다르다.
 * 서 있는 부분은 캐시되는 그림 파일이고, 앞면에서 움직이는 것만 화면 코드로 그린다. 모두 scripts/iso-figures 에서 나온다.
 */
export default function SkinModel({ model, tour, at, raised = false, wasRaised = false, layers = [], shifts, marks = [], children, over, wide = false, glide, lit = true, tempo }: Props) {
  const dx = at - model.x;
  // 눈금이 많거나 글자가 길면 휴대폰에서 조금 작게 쓴다
  const tight = marks.length > 3 || (marks.length > 1 && marks.some((mark) => mark.text.length > 5));
  const turn = tour.turn === 0 ? undefined : tour.turn % 2;
  const heights = { '--from': wasRaised ? `-${LIFT}%` : '0%', '--to': raised ? `-${LIFT}%` : '0%', '--up': `-${LIFT}%` } as CSSProperties;

  return (
    /* 아랍어 페이지에서도 자는 왼쪽, 층 이름은 오른쪽에 있게 방향을 고정한다 */
    <div
      dir="ltr"
      style={tempo && ({ '--arrive': `${tempo.arrive}s`, '--beat': `${tempo.beat}s` } as CSSProperties)}
      className="select-none text-xs leading-none text-walnut [container-type:inline-size] sm:text-base sm:leading-none lg:text-sm lg:leading-none xl:text-base xl:leading-none"
    >
      <div className={`relative mx-auto w-full ${WIDTH} ${wide ? 'max-w-[20.5rem]' : 'max-w-[min(20.5rem,max(42svh,17rem))]'}`} style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
        {picture(BENCH)}
        {picture(model.skin)}

        <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full" strokeLinejoin="round" strokeLinecap="round">
          <g transform={FRONT}>{children}</g>
          {over}
        </svg>

        <div className={`absolute inset-0 ${css.travel}`} style={{ transform: `translate(${(dx * RAIL[0]).toFixed(3)}%, ${(dx * RAIL[1]).toFixed(3)}%)`, ...slide(glide) }}>
          <div className={`absolute inset-0 ${css.tool}`} data-turn={turn} data-raised={raised} data-glide={glide !== undefined} style={heights}>
            {model.cartridge && (
              <div className={`absolute inset-0 ${css.cartridge}`} data-turn={turn}>
                {picture(model.cartridge)}
              </div>
            )}
            {picture(model.tool)}
            {model.lamp && (
              <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full">
                <path d={model.lamp} className={`fill-lamp ${css.lamp}`} data-turn={turn} data-raised={raised || !lit} />
              </svg>
            )}
          </div>
          {picture(model.arm ?? ARM)}
        </div>

        {marks.map((mark) => (
          <span
            key={mark.text}
            aria-hidden="true"
            className={`absolute -translate-x-full -translate-y-1/2 whitespace-pre text-right transition-colors duration-300 ${tight ? 'max-sm:text-[0.6875rem] max-sm:leading-none' : ''} ${mark.on ? 'font-bold' : 'text-primary-ink'}`}
            style={{ left: `${mark.at[0]}%`, top: `${mark.at[1]}%` }}
          >
            {mark.text}
          </span>
        ))}
        {model.names.map(([x, y], i) => (
          <span
            key={i}
            dir="auto"
            className="absolute w-max pl-1.5 text-left sm:pl-3"
            style={{ left: `${x}%`, top: `${y}%`, maxWidth: `calc(50cqw + ${(50 - x).toFixed(3)}%)`, transform: `translateY(${shifts?.[i] ?? '-50%'})` }}
          >
            {layers[i]}
          </span>
        ))}
      </div>
    </div>
  );
}

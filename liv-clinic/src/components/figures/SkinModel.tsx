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
  layers: readonly ReactNode[];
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
};

/**
 * 그림 폭. 목록을 읽는 동안 따라오므로 화면이 낮으면 그림을 줄여 목록이 보일 자리를 남긴다.
 * 층 이름은 그림 밖, 카드 끝까지 쓴다(긴 이름이 두 줄로 접히는 일을 줄인다).
 */
const WIDTH = 'sm:max-w-[min(34rem,max(50svh,17rem))] lg:max-w-[min(88%,62svh)]';

const picture = (src: string) => <Image src={src} alt="" fill sizes="(min-width: 640px) 544px, 100vw" />;

/**
 * 피부 단면 모형. 받침과 팔은 모든 시술이 같고 블록과 기구가 다르다.
 * 서 있는 부분은 캐시되는 그림 파일이고, 앞면에서 움직이는 것만 화면 코드로 그린다. 모두 scripts/iso-figures 에서 나온다.
 */
export default function SkinModel({ model, tour, at, raised = false, wasRaised = false, layers, shifts, marks = [], children, over, wide = false }: Props) {
  const dx = at - model.x;
  const turn = tour.turn === 0 ? undefined : tour.turn % 2;
  const heights = { '--from': wasRaised ? `-${LIFT}%` : '0%', '--to': raised ? `-${LIFT}%` : '0%', '--up': `-${LIFT}%` } as CSSProperties;

  return (
    /* 아랍어 페이지에서도 자는 왼쪽, 층 이름은 오른쪽에 있게 방향을 고정한다 */
    <div dir="ltr" className="select-none text-xs leading-none text-walnut [container-type:inline-size] sm:text-base sm:leading-none lg:text-sm lg:leading-none xl:text-base xl:leading-none">
      <div className={`relative mx-auto w-full ${WIDTH} ${wide ? 'max-w-[20.5rem]' : 'max-w-[min(20.5rem,max(42svh,17rem))]'}`} style={{ aspectRatio: `${VIEW.width} / ${VIEW.height}` }}>
        {picture(BENCH)}
        {picture(model.skin)}

        <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full" strokeLinejoin="round" strokeLinecap="round">
          <g transform={FRONT}>{children}</g>
          {over}
        </svg>

        <div className={`absolute inset-0 ${css.travel}`} style={{ transform: `translate(${(dx * RAIL[0]).toFixed(3)}%, ${(dx * RAIL[1]).toFixed(3)}%)` }}>
          <div className={`absolute inset-0 ${css.tool}`} data-turn={turn} data-raised={raised} style={heights}>
            {model.cartridge && (
              <div className={`absolute inset-0 ${css.cartridge}`} data-turn={turn}>
                {picture(model.cartridge)}
              </div>
            )}
            {picture(model.tool)}
            {model.lamp && (
              <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" className="absolute inset-0 h-full w-full">
                <path d={model.lamp} className={`fill-lamp ${css.lamp}`} data-turn={turn} data-raised={raised} />
              </svg>
            )}
          </div>
          {picture(model.arm ?? ARM)}
        </div>

        {marks.map((mark) => (
          <span
            key={mark.text}
            aria-hidden="true"
            className={`absolute -translate-x-full -translate-y-1/2 whitespace-pre text-right transition-colors duration-300 ${marks.length > 3 ? 'max-sm:text-[0.6875rem] max-sm:leading-none' : ''} ${mark.on ? 'font-bold' : 'text-primary-ink'}`}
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

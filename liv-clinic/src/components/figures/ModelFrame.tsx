import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';

/**
 * 그림 폭. 목록을 읽는 동안 따라오므로 화면이 낮으면 그림을 줄여 목록이 보일 자리를 남긴다.
 * 층 이름은 그림 밖, 카드 끝까지 쓴다(긴 이름이 두 줄로 접히는 일을 줄인다).
 */
const WIDTH = 'sm:max-w-[min(34rem,max(50svh,17rem))] lg:max-w-[min(88%,62svh)]';

/** 겹쳐 놓는 그림 파일 한 장 */
export const Picture = ({ src, sizes = '(min-width: 640px) 544px, 100vw' }: { src: string; sizes?: string }) => <Image src={src} alt="" fill sizes={sizes} />;

type Props = {
  /** 그림의 가로세로 */
  view: { width: number; height: number };
  /** 이름이 길어 줄이면 겹치는 언어에서는 휴대폰에서도 그림을 줄이지 않는다 */
  wide?: boolean;
  /** 기구가 내려앉기까지의 시간과 한 박자(초) — 빠르게 넘어가는 그림에서 줄인다 */
  tempo?: { arrive: number; beat: number };
  children: ReactNode;
};

/** 모형 하나를 담는 틀. 안에 그림 파일과 움직이는 부분과 글자를 겹쳐 놓는다. */
export default function ModelFrame({ view, wide = false, tempo, children }: Props) {
  return (
    /* 아랍어 페이지에서도 자는 왼쪽, 층 이름은 오른쪽에 있게 방향을 고정한다 */
    <div
      dir="ltr"
      style={tempo && ({ '--arrive': `${tempo.arrive}s`, '--beat': `${tempo.beat}s` } as CSSProperties)}
      className="select-none text-xs leading-none text-walnut [container-type:inline-size] sm:text-base sm:leading-none lg:text-sm lg:leading-none xl:text-base xl:leading-none"
    >
      <div className={`relative mx-auto w-full ${WIDTH} ${wide ? 'max-w-[20.5rem]' : 'max-w-[min(20.5rem,max(42svh,17rem))]'}`} style={{ aspectRatio: `${view.width} / ${view.height}` }}>
        {children}
      </div>
    </div>
  );
}

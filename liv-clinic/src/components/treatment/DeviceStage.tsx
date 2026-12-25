import Image from 'next/image';

type Props = {
  src: string;
  alt: string;
  /** 흰 바탕째 찍힌 사진. 바탕을 무대 색에 스며들게 한다(장비 그림 자체는 고치지 않는다). */
  whiteBackground?: boolean;
  /** 세워 두는 장비가 아니라 손에 쥐는 기구일 때는 바닥을 그리지 않는다 */
  floor?: boolean;
  sizes?: string;
  preload?: boolean;
  className?: string;
};

/**
 * 장비 사진을 올려 두는 무대. 제조사마다 다른 바탕(흰색·검은색·회색)을 병원 로비의 석회암 벽과 간접 조명 색으로 맞춘다.
 * 배경을 지운 PNG 는 그대로, 흰 바탕 사진은 whiteBackground 로 쓴다.
 * 세워 두는 장비는 1000×1000 안에 바퀴가 아래에서 10% 위에 오게 맞춘 파일을 쓴다(images/equipment/processed 와 같은 규격) — 그래야 어느 칸에서도 바닥에 선다.
 */
export default function DeviceStage({ src, alt, whiteBackground = false, floor = true, sizes = '(min-width: 1024px) 50vw, 100vw', preload = false, className = '' }: Props) {
  return (
    <div className={`${floor ? 'device-stage' : 'device-stage-plain'} relative isolate overflow-hidden ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        preload={preload}
        sizes={sizes}
        className={`object-contain ${floor ? 'object-bottom' : 'p-6 md:p-10'} ${whiteBackground ? 'mix-blend-multiply' : 'drop-shadow-[0_24px_24px_rgba(46,26,19,0.22)]'}`}
      />
    </div>
  );
}

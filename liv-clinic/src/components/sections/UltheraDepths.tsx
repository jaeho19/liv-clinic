'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow, { Marker, rowClass } from '@/components/figures/PickRow';
import UltrasoundFigure from '@/components/figures/UltrasoundFigure';
import { CURSOR, MODEL, STOPS } from '@/components/figures/generated/ulthera';
import { useFigureTour } from '@/components/figures/useFigureTour';
import { DeviceStage, SectionHeading } from '@/components/treatment';
import { DEPTH_KEYS, TRANSDUCERS, stopOf } from '@/lib/ultheraTransducers';

/** 깊이 하나가 장면 하나다 */
const ROWS = STOPS.map((_, i) => i);
const DWELL = STOPS.map(() => 3700);

/**
 * 깊이 고르기 — 모형, 깊이 세 가지, 트랜스듀서 여섯 가지. 설명은 고르지 않아도 다 펼쳐져 있다.
 * 모형은 목록을 내려 읽는 동안 따라온다(AreaPicker 와 같은 방식).
 */
export default function UltheraDepths() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`lifting.ulthera.detail.${key}`);
  const items = t.raw('lifting.ulthera.detail.transducers.items') as Record<string, { target: string; applications: string[] }>;

  const tour = useFigureTour(ROWS, DWELL, ROWS.length - 1);
  const current = tour.row;
  /** 고른 트랜스듀서. 깊이만 골랐거나 모형이 저절로 도는 동안에는 없다. */
  const [unit, setUnit] = useState<string | null>(null);
  const pick = (stop: number, id: string | null) => {
    tour.pick(stop);
    setUnit(id);
  };

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-8 md:mt-14 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
      <FigureStage tour={tour} note={d('skinLayers.note')}>
        <UltrasoundFigure
          model={MODEL}
          stops={STOPS}
          cursor={CURSOR}
          tour={tour}
          layers={(['epidermis', 'upperDermis', 'lowerDermis', 'smas'] as const).map((key) => d(`skinLayers.${key}`))}
        />
      </FigureStage>

      <div>
        <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.depthTargeting')}</p>
        <ul>
          {DEPTH_KEYS.map((key, stop) => (
            <PickRow key={key} on={stop === current} onPick={() => pick(stop, null)} title={d(`about.depths.${key}.title`)}>
              {d(`about.depths.${key}.description`)}
            </PickRow>
          ))}
        </ul>

        {/* 트랜스듀서 — 층과 부위를 한 표로. 고르면 모형이 그 깊이로 간다. */}
        <SectionHeading size="h2" title={d('transducers.title')} lead={d('transducers.subtitle')} className="mt-14 md:mt-20" />
        <DeviceStage
          src="/images/lifting/ulthera/transducers/handset.jpg"
          alt="Ultherapy Handset"
          whiteBackground
          floor={false}
          sizes="(min-width: 1024px) 530px, 100vw"
          className="mb-8 mt-6 aspect-[2/1] rounded-2xl"
        />
        {(['shallow', 'deep'] as const).map((group) => (
          <div key={group} className="mb-8 last:mb-0">
            <h3 className="mb-3 font-bold text-primary-ink">{d(`transducers.${group}`)}</h3>
            <ul>
              {TRANSDUCERS.filter((item) => item.group === group).map((item) => {
                const stop = stopOf(item.depth);
                const on = tour.mode !== 'tour' && unit === item.id;
                return (
                  <li key={item.id} className={rowClass(on)}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => pick(stop, item.id)}
                      className="grid w-full scroll-mt-[26rem] grid-cols-[1.25rem_64px_1fr] items-center gap-x-3 gap-y-0.5 px-3 py-3 text-start focus-visible:outline-2 focus-visible:outline-primary-ink sm:grid-cols-[1.25rem_72px_8rem_1fr] sm:gap-x-4 lg:scroll-mt-28"
                    >
                      <Marker state={on ? 'on' : stop === current ? 'same' : 'off'} className="row-span-2 sm:row-span-1" />
                      <span className="relative row-span-2 block h-[52px] overflow-hidden rounded-lg bg-linen sm:row-span-1 sm:h-[58px]">
                        <Image src={item.image} alt="" fill sizes="72px" className="object-contain p-1.5 mix-blend-multiply" />
                      </span>
                      <span dir="ltr" className="flex flex-wrap items-baseline gap-x-3 text-start sm:block">
                        <span className="font-bold text-secondary sm:block">{item.name}</span>
                        <span className="text-small text-mono-light sm:block">{item.depth}, {item.frequency}</span>
                      </span>
                      <span className="col-start-3 text-small text-mono sm:col-start-4">
                        <span className="block font-bold text-secondary">{items[item.id]?.target}</span>
                        {items[item.id]?.applications.join(' · ')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

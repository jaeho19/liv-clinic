'use client';

import { useState } from 'react';
import Image from 'next/image';

export type PickerArea = {
  id: string;
  name: string;
  description: string;
  /** 목록에만 덧붙이는 긴 설명 */
  detail?: string;
  /** 그림 위 표시 자리(가로·세로 %). 좌우가 짝인 부위는 둘 이상. */
  points: readonly (readonly [number, number])[];
};

type Props = {
  image: { src: string; alt: string; width: number; height: number };
  /** 묶음(주름 · 볼륨 …)별 부위. 묶음이 하나뿐이면 title 을 비운다. */
  groups: readonly { title?: string; areas: readonly PickerArea[] }[];
  /** 고른 부위 설명에서 묶음 이름 앞에 붙이는 말('카테고리:') */
  groupLabel?: string;
  hint: string;
  /** 목록 아래에 덧붙이는 안내 한 문장 */
  note?: string;
};

/**
 * 부위 고르기 — 그림, 고른 부위 설명, 부위 목록. 목록에 모든 부위의 이름과 설명이 있어 고르지 않아도 다 읽힌다.
 * 그림은 목록을 내려 읽는 동안 따라온다. 그래서 좁은 화면에서는 설명을 그림 옆에 붙여 높이를 줄인다.
 */
export default function AreaPicker({ image, groups, groupLabel, hint, note }: Props) {
  const areas = groups.flatMap((group) => group.areas.map((area) => ({ ...area, group: group.title })));
  const [selected, setSelected] = useState(areas[0].id);
  // 마우스를 올린 동안만 그 부위를 보여 주고, 떠나면 고른 부위로 돌아온다
  const [hovered, setHovered] = useState<string | null>(null);
  const shown = areas.find((area) => area.id === (hovered ?? selected)) ?? areas[0];

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="lg:grid lg:grid-cols-[5fr_7fr] lg:items-start lg:gap-16">
      <figure className="sticky top-[4.25rem] z-10 mb-6 grid grid-cols-[3fr_2fr] overflow-hidden rounded-2xl bg-linen shadow-[0_8px_24px_rgba(46,26,19,0.12)] sm:grid-cols-[2fr_3fr] lg:top-24 lg:mb-0 lg:grid-cols-1 lg:shadow-none">
        <div className="relative">
          <Image
            src={image.src}
            alt={image.alt}
            width={image.width}
            height={image.height}
            sizes="(min-width: 1024px) 470px, (min-width: 640px) 40vw, 60vw"
            className="h-auto w-full"
          />
          {/* 표시를 눌러도 골라진다. 키보드와 화면 읽기는 같은 일을 하는 아래 목록의 단추를 쓴다. */}
          <div aria-hidden="true" className="absolute inset-0">
            {areas.flatMap((area) =>
              area.points.map(([x, y], i) => (
                <span
                  key={`${area.id}-${i}`}
                  onClick={() => setSelected(area.id)}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className={`absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center lg:h-9 lg:w-9 ${area.id === shown.id ? 'z-10' : ''}`}
                >
                  <span
                    className={`rounded-full border-2 transition-all duration-200 motion-reduce:transition-none ${
                      area.id !== shown.id
                        ? 'h-2.5 w-2.5 border-primary-ink bg-white lg:h-3 lg:w-3'
                        : // 점이 셋 이상인 부위(이마)는 서로 겹치지 않게 작게 키운다
                          `border-white bg-secondary ring-lamp/80 ${area.points.length > 2 ? 'h-2.5 w-2.5 ring-1 lg:h-4 lg:w-4 lg:ring-2' : 'h-4 w-4 ring-4 lg:h-5 lg:w-5'}`
                    }`}
                  />
                </span>
              ))
            )}
          </div>
        </div>
        <figcaption className="flex flex-col justify-center p-4 [overflow-wrap:anywhere] sm:p-6 lg:min-h-32">
          {shown.group && (
            <span className="text-small text-mono-light">
              {groupLabel && `${groupLabel} `}
              {shown.group}
            </span>
          )}
          <span className="text-lg font-bold text-secondary md:text-xl">{shown.name}</span>
          <span className="mt-1 text-small text-mono md:text-body">{shown.description}</span>
        </figcaption>
      </figure>

      <div>
        {groups.map((group, g) => (
          <div key={g} className="mb-7 last-of-type:mb-0">
            {group.title && <h3 className="mb-2 font-bold text-primary-ink">{group.title}</h3>}
            <ul>
              {group.areas.map((area) => {
                const isSelected = area.id === selected;
                return (
                  <li key={area.id} className="border-t border-secondary/15 last:border-b">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelected(area.id)}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(area.id)}
                      onPointerLeave={() => setHovered(null)}
                      className={`grid w-full scroll-mt-80 grid-cols-[1.25rem_1fr] gap-x-2 px-3 text-start transition-colors focus-visible:outline-2 focus-visible:outline-primary-ink sm:grid-cols-[1.25rem_10rem_1fr] sm:gap-x-4 lg:scroll-mt-28 ${
                        area.detail ? 'py-5' : 'py-3'
                      } ${isSelected ? 'bg-linen' : 'hover:bg-linen/60'}`}
                    >
                      <span aria-hidden="true" className={`mt-[7px] h-3 w-3 rounded-full border-2 border-primary-ink ${isSelected ? 'bg-primary-ink' : 'bg-white'}`} />
                      <span className="font-bold text-secondary">{area.name}</span>
                      <span className="col-start-2 text-body text-mono sm:col-start-3">
                        {area.detail ? <span className="mb-1 block font-bold">{area.description}</span> : area.description}
                        {area.detail}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {note && <p className="mt-6 text-body text-mono">{note}</p>}
        <p className="mt-4 text-small text-mono-light">{hint}</p>
      </div>
    </div>
  );
}

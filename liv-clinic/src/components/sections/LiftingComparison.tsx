'use client';

import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import LineupFigure, { LINEUP, LINEUP_DWELL, LINEUP_REST, LINEUP_ROWS } from '@/components/figures/LineupFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';
import { Link } from '@/i18n/routing';

/** 비교표의 칸. key 는 compare.data, label 은 compare.table 의 번역 키 */
const COMPARE_COLUMNS = [
  { key: 'technology', label: 'technology' },
  { key: 'duration', label: 'duration' },
  { key: 'anesthesia', label: 'anesthesia' },
  { key: 'recovery', label: 'downtime' },
  { key: 'results', label: 'results' },
  { key: 'price', label: 'price' },
] as const;

/** 여섯 시술 비교 — 견주는 칸이 여섯이라 공용 ComparisonTable(다섯 칸까지)을 못 쓴다. 좁은 화면은 시술마다 값을 두세 칸으로 펼친다. */
function ComparisonRows({ picked }: { picked: number }) {
  const t = useTranslations('liftingPage');
  return (
    <table className="w-full border-collapse text-start max-lg:block">
      <thead className="max-lg:hidden">
        <tr className="align-bottom text-small text-mono-light">
          <th scope="col" className="py-3 pe-2 ps-3 text-start font-bold xl:pe-4">{t('compare.table.treatment')}</th>
          {COMPARE_COLUMNS.map(({ key, label }) => (
            <th key={key} scope="col" className="px-2 py-3 text-start font-bold xl:px-3">{t(`compare.table.${label}`)}</th>
          ))}
          <td />
        </tr>
      </thead>
      <tbody className="max-lg:block">
        {LINEUP.map((id, i) => {
          const name = t(`treatments.${id}.name`);
          const nameEn = t(`treatments.${id}.nameEn`);
          return (
            <tr key={id} className={`border-t border-secondary/15 transition-colors duration-300 last:border-b max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-6 max-lg:gap-y-3 max-lg:px-3 max-lg:py-5 md:max-lg:grid-cols-3 ${i === picked ? 'bg-linen' : ''}`}>
              <th scope="row" className="text-start max-lg:col-span-full max-lg:row-start-1 max-lg:pe-28 lg:py-5 lg:pe-2 lg:ps-3 xl:pe-4">
                <span className="block text-lg font-bold text-secondary">{name}</span>
                {nameEn.toLowerCase() !== name.toLowerCase() && <span className="block font-serif text-base font-normal text-primary-ink">{nameEn}</span>}
              </th>
              {COMPARE_COLUMNS.map(({ key, label }) => (
                <td key={key} className="text-mono lg:px-2 lg:py-5 lg:max-xl:text-sm xl:px-3">
                  <span className="block text-small text-mono-light lg:hidden">{t(`compare.table.${label}`)}</span>
                  {t(`compare.data.${id}.${key}`)}
                </td>
              ))}
              <td className="text-end max-lg:col-span-full max-lg:row-start-1 max-lg:self-start lg:py-5 lg:pe-3 lg:ps-2">
                <Link href={`/lifting/${id}`} className="inline-flex items-center whitespace-nowrap text-small font-bold text-primary-ink underline-offset-4 hover:underline max-lg:-mt-2 max-lg:min-h-11">
                  <span className="sr-only">{name} — </span>
                  {t('compare.table.details')}
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** 리프팅 시술 비교 — 여섯 시술이 닿는 자리를 한 그림에 놓고, 고른 시술의 줄을 표에서 함께 밝힌다 */
export default function LiftingComparison() {
  const t = useTranslations('liftingPage');
  const tLift = useTranslations('treatments.lifting');
  const tour = useFigureTour(LINEUP_ROWS, LINEUP_DWELL, LINEUP_REST);
  const layers = [...(['epidermis', 'dermis', 'subcutaneous', 'smas'] as const).map((key) => tLift(`density.detail.illustrations.diagram.${key}`)), tLift('shurink.ui.layerDeepBox')];

  return (
    <>
      <FigureStage follow={false} tour={tour} note={tLift('ulthera.detail.skinLayers.note')} className="mb-10 md:mb-14">
        {/* 그림이 왼쪽에서 오른쪽으로 놓이므로 아랍어에서도 단추의 순서와 자리를 그림에 맞춘다 */}
        <div dir="ltr" className="mx-auto max-w-[66rem]">
          <LineupFigure tour={tour} layers={layers} />
          {/* 넓은 화면에서는 이름이 그림 속 제 기구 아래에 온다 */}
          <ul className="mb-3 mt-1 grid grid-cols-2 gap-1.5 px-1.5 sm:grid-cols-3 sm:gap-2 md:mb-4 lg:ml-[8.6%] lg:w-[72.6%] lg:grid-cols-6 lg:gap-1.5 lg:px-0">
            {LINEUP.map((id, i) => {
              const on = tour.row === i;
              return (
                <li key={id} className="flex">
                  <button
                    type="button"
                    dir="auto"
                    aria-pressed={on}
                    onClick={() => tour.pick(i)}
                    className={`w-full rounded-xl border px-2 py-2 text-center transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-primary-ink ${on ? 'border-primary-ink bg-primary-ink text-white' : 'border-secondary/20 bg-white text-secondary hover:border-primary-ink'}`}
                  >
                    <span className="block text-balance text-small font-bold leading-snug">{t(`treatments.${id}.name`)}</span>
                    <span className={`block text-xs leading-snug transition-colors duration-300 ${on ? 'text-white' : 'text-mono'}`}>{t(`compare.data.${id}.technology`)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </FigureStage>
      <ComparisonRows picked={tour.row} />
    </>
  );
}

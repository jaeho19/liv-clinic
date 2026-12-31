import { useTranslations } from 'next-intl';
import DensityFigure, { DENSITY_DWELL, DENSITY_REST, DENSITY_ROWS } from '@/components/figures/DensityFigure';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import { useFigureTour } from '@/components/figures/useFigureTour';
import { RowList } from '@/components/treatment';

/** 그림이 보여 주는 두 줄. 셋째 줄(시너지)은 여러 시술에 걸친 말이라 그림 없이 둔다. */
const SHOWN = ['rf', 'uniform'] as const;

/** 덴서티란? 의 그림과 고주파의 원리 — 줄을 누르면 모형이 그 장면으로 간다 */
export default function DensityPrinciple() {
  const t = useTranslations('treatments.lifting');
  const tour = useFigureTour(DENSITY_ROWS, DENSITY_DWELL, DENSITY_REST);
  const d = (key: string) => t(`density.detail.${key}`);

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage
        tour={tour}
        note={
          <>
            <span className="block"><span className="font-bold text-secondary">{d('hero.stats.layers.value')}</span> {d('hero.stats.layers.label')}</span>
            {t('ulthera.detail.skinLayers.note')}
          </>
        }
      >
        <DensityFigure tour={tour} layers={(['epidermis', 'dermis', 'subcutaneous', 'smas'] as const).map((key) => d(`illustrations.diagram.${key}`))} />
      </FigureStage>
      <div>
        <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('about.rfPrinciple.title')}</p>
        <ul>
          {SHOWN.map((key, i) => (
            <PickRow key={key} on={tour.row === i} onPick={() => tour.pick(i)} title={d(`about.rfPrinciple.cards.${key}.title`)}>
              {d(`about.rfPrinciple.cards.${key}.desc`)}
            </PickRow>
          ))}
        </ul>
        <RowList className="[&>li]:border-t-0 [&>li]:ps-10 [&>li]:pe-3" rows={[{ title: d('about.rfPrinciple.cards.synergy.title'), body: d('about.rfPrinciple.cards.synergy.desc') }]} />
      </div>
    </div>
  );
}

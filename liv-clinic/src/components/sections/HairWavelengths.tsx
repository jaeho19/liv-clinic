import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import HairFigure from '@/components/figures/HairFigure';
import { SWEEP_DWELL, SWEEP_REST, SWEEP_ROWS } from '@/components/figures/LaserLight';
import PickRow from '@/components/figures/PickRow';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** 두 파장이 닿는 모낭의 깊이 — 파장을 누르면 모형이 그 깊이를 비춘다 */
export default function HairWavelengths() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`laser.hairRemoval.detail.wavelengthIllustration.${key}`);
  const tour = useFigureTour(SWEEP_ROWS, SWEEP_DWELL, SWEEP_REST);

  return (
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('lifting.ulthera.detail.skinLayers.note')}>
        <HairFigure tour={tour} layers={[d('epidermis'), d('dermis')]} />
      </FigureStage>
      <div>
        <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('title')}</p>
        <ul>
          {([['wavelength755', 'lightSkin'], ['wavelength1064', 'darkSkin']] as const).map(([wave, skin], i) => (
            <PickRow key={wave} on={tour.row === i} onPick={() => tour.pick(i)} title={d(wave)}>
              <span className="block">{d(`${wave}Desc`)}</span>
              <span className="block">{d(skin)}</span>
            </PickRow>
          ))}
        </ul>
      </div>
    </div>
  );
}

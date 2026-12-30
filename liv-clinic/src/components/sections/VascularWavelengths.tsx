import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import { useFigureTour } from '@/components/figures/useFigureTour';
import VesselFigure, { VESSEL_DWELL, VESSEL_REST, VESSEL_ROWS } from '@/components/figures/VesselFigure';

/** 1064nm 가 진피의 깊은 혈관에 닿는 모습과 그 특징 */
export default function VascularWavelengths() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`laser.vascular.detail.dualWavelength.${key}`);
  const tour = useFigureTour(VESSEL_ROWS, VESSEL_DWELL, VESSEL_REST);

  return (
    <div className="mt-8 md:mt-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('lifting.ulthera.detail.skinLayers.note')}>
        <VesselFigure tour={tour} layers={[d('epidermis'), d('dermis')]} />
        <p className="text-balance px-3 text-center text-small font-bold text-secondary sm:mt-1 md:text-body">{d('deep1064')}</p>
      </FigureStage>
      <div>
        <h3 className="mb-4 text-lg font-bold text-secondary md:text-xl">{d('ndyag.title')}</h3>
        <ul>
          {(t.raw('laser.vascular.detail.dualWavelength.ndyag.points') as string[]).map((point) => (
            <li key={point} className="border-t border-secondary/15 py-4 text-body text-mono last:border-b md:py-5">{point}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

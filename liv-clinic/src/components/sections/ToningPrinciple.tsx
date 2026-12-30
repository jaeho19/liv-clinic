import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import ToningFigure, { TONING_DWELL, TONING_REST, TONING_ROWS } from '@/components/figures/ToningFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** 레이저 토닝의 세 가지 효과 — 효과를 누르면 모형이 그 장면을 되풀이한다 */
export default function ToningPrinciple() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`laser.skintone.detail.${key}`);
  const effects = t.raw('laser.skintone.detail.toningSection.effects') as { title: string; desc: string }[];
  const tour = useFigureTour(TONING_ROWS, TONING_DWELL, TONING_REST);

  return (
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage
        tour={tour}
        note={
          <>
            <span className="block text-small font-bold text-secondary md:text-body">{d('illustrationLabels.laserHead')}</span>
            <span className="block">{d('illustrationLabels.mechanismDesc')}</span>
            <span className="block">{t('lifting.ulthera.detail.skinLayers.note')}</span>
          </>
        }
      >
        <ToningFigure tour={tour} layers={[d('illustrationLabels.epidermis'), d('illustrationLabels.dermis'), d('illustrationLabels.deepDermis')]} />
      </FigureStage>
      <div>
        <h3 className="mb-4 text-xl font-bold text-secondary md:text-2xl">{d('toningSection.effectsTitle')}</h3>
        <ul>
          {effects.map((effect, i) => (
            <PickRow key={effect.title} on={tour.row === i} onPick={() => tour.pick(i)} title={effect.title}>{effect.desc}</PickRow>
          ))}
        </ul>
      </div>
    </div>
  );
}

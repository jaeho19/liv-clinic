import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import ThermageFigure, { THERMAGE_DWELL, THERMAGE_REST, THERMAGE_ROWS } from '@/components/figures/ThermageFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** 고주파 원리 세 단계 — 단계를 누르면 모형이 그 장면을 되풀이한다 */
export default function ThermagePrinciple() {
  const t = useTranslations('treatments.lifting');
  const layers = t.raw('thermage.detail.skinLayers') as Record<'epidermis' | 'dermis' | 'subcutaneous' | 'fascia', string>;
  const steps = t.raw('thermage.detail.about.rfPrinciple.steps') as { title: string; desc: string }[];
  const tour = useFigureTour(THERMAGE_ROWS, THERMAGE_DWELL, THERMAGE_REST);

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('ulthera.detail.skinLayers.note')}>
        <ThermageFigure tour={tour} layers={[layers.epidermis, layers.dermis, layers.subcutaneous, layers.fascia]} temperature={t('thermage.detail.about.temperature')} />
      </FigureStage>
      <div>
        <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{t('thermage.detail.about.rfPrinciple.title')}</p>
        <ul>
          {steps.map((step, i) => (
            <PickRow key={step.title} step={i + 1} on={tour.row === i} onPick={() => tour.pick(i)} title={step.title}>{step.desc}</PickRow>
          ))}
        </ul>
      </div>
    </div>
  );
}

import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import OndaFigure, { ONDA_DWELL, ONDA_REST, ONDA_ROWS } from '@/components/figures/OndaFigure';
import PickRow from '@/components/figures/PickRow';
import { ENERGY } from '@/components/figures/generated/onda';
import { useFigureTour } from '@/components/figures/useFigureTour';
import { SectionHeading } from '@/components/treatment';

type EnergyLayer = { label: string; value: string; desc: string };

/** 에너지가 나뉘는 비율 — 그림에 나오는 점의 수 그대로 */
const Dots = ({ count }: { count: number }) => (
  <span aria-hidden="true" className="flex gap-1 pt-1.5">
    {Array.from({ length: count }, (_, i) => <span key={i} className="h-3 w-3 rounded-full border border-[#8f4f10] bg-lamp" />)}
  </span>
);

/** 작용 원리 — 에너지가 두 층에 나뉘는 비율과 네 단계. 단계를 누르면 모형이 그 장면을 되풀이한다. */
export default function OndaMechanism() {
  const t = useTranslations('treatments.lifting');
  const d = (key: string) => t(`onda.detail.mechanism.${key}`);
  const split = t.raw('onda.detail.mechanism.energySplit') as Record<'dermis' | 'fat', EnergyLayer>;
  const steps = t.raw('onda.detail.mechanism.steps') as { title: string; desc: string }[];
  const tour = useFigureTour(ONDA_ROWS, ONDA_DWELL, ONDA_REST);
  // 그림 옆 자리는 좁다 — 긴 층 이름은 ‘층’을 뺀 이름으로, 긴 값(몽골어)은 작은 글자로
  const name = ({ label, value }: EnergyLayer, short: string) => (
    <>{label.length > 17 ? short : label} <b className={`whitespace-nowrap ${value.length > 12 ? 'text-[0.6875rem] sm:text-xs' : ''}`}>{value}</b></>
  );

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-14 md:mt-20 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-16">
      <SectionHeading title={d('title')} eyebrow={d('sectionLabel')} lead={d('subtitle')} size="h2" className="mb-6 md:mb-8 lg:col-start-2" />
      <FigureStage tour={tour} note={t('ulthera.detail.skinLayers.note')} className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <OndaFigure tour={tour} layers={[t('thermage.detail.skinLayers.epidermis'), name(split.dermis, t('thermage.detail.skinLayers.dermis')), name(split.fat, t('thermage.detail.skinLayers.subcutaneous'))]} />
      </FigureStage>
      <div className="lg:col-start-2">
        <dl className="mb-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {([[split.dermis, ENERGY.dermis.length], [split.fat, ENERGY.fat.length]] as const).map(([layer, count]) => (
            <div key={layer.label}>
              <dt className="text-lg font-bold text-secondary">{`${layer.label} ${layer.value}`}<Dots count={count} /></dt>
              <dd className="mt-2 text-small text-mono">{layer.desc}</dd>
            </div>
          ))}
        </dl>
        <ul>
          {steps.map((step, i) => (
            <PickRow key={step.title} step={i + 1} on={tour.row === i} onPick={() => tour.pick(i)} title={step.title}>{step.desc}</PickRow>
          ))}
        </ul>
        <p className="mt-5 text-small text-mono">
          <span className="block font-bold text-secondary">{d('cooling.title')}</span>
          {d('cooling.desc')}
        </p>
      </div>
    </div>
  );
}

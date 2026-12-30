import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import UltrasoundFigure from '@/components/figures/UltrasoundFigure';
import { CURSOR, MODEL, STOPS } from '@/components/figures/generated/shurink';
import { useFigureTour } from '@/components/figures/useFigureTour';
import { RowList, SectionHeading } from '@/components/treatment';
import { CARTRIDGES } from '@/lib/shurinkCartridges';

/** 장면마다 카트리지 목록의 몇 번째 줄인가. 6.0mm 와 9.0mm 는 한 줄이다. */
const ROWS = STOPS.map((stop) => CARTRIDGES.findIndex((item) => (item.stops as readonly number[]).includes(stop.mm)));
const DWELL = STOPS.map(() => 3700);
/** 움직이지 않을 때는 SMAS층에 맺힌 모습 */
const REST = 2;

/** HIFU 원리와 카트리지 — 카트리지를 누르면 모형이 그 깊이로 간다 */
export default function ShurinkDepths() {
  const t = useTranslations('treatments.lifting');
  const steps = t.raw('shurink.detail.about.hifuPrinciple.steps') as { title: string; desc: string }[];
  const tour = useFigureTour(ROWS, DWELL, REST);
  const names = CARTRIDGES.map((item) => t(`shurink.ui.${item.name}`));
  // 이름이 두 줄로 접히는 언어(프랑스어, 러시아어, 몽골어)에서는 좁은 두 층에 ‘층’을 뺀 이름을 쓴다
  const layers = names.some((name) => name.length > 17) ? [t('thermage.detail.skinLayers.epidermis'), t('thermage.detail.skinLayers.dermis'), ...names.slice(2)] : names;

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
      <FigureStage tour={tour} note={t('ulthera.detail.skinLayers.note')}>
        <UltrasoundFigure rapid model={MODEL} stops={STOPS} cursor={CURSOR} tour={tour} layers={layers} />
      </FigureStage>
      <div>
        <p className="mb-4 text-xl font-bold text-secondary md:text-2xl">{t('shurink.detail.about.hifuPrinciple.title')}</p>
        <RowList
          rows={steps.map((step, i) => ({
            title: <span className="flex gap-3"><span className="font-serif text-primary-ink lining-nums">{i + 1}</span><span>{step.title}</span></span>,
            body: step.desc,
          }))}
        />
        <SectionHeading size="h2" title={t('shurink.detail.cartridgeSection.titlePlain')} lead={t('shurink.detail.cartridgeSection.subtitle')} className="mb-6 mt-14 md:mt-20" />
        <ul>
          {CARTRIDGES.map((item, i) => (
            <PickRow
              key={item.depth}
              on={tour.row === i}
              onPick={() => tour.pick(i)}
              title={<span className="flex flex-wrap gap-x-3"><span dir="ltr">{item.depth}</span><span>{names[i]}</span></span>}
            >
              {t(`shurink.ui.${item.use}`)}
            </PickRow>
          ))}
        </ul>
      </div>
    </div>
  );
}

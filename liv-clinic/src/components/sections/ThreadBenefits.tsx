import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import ThreadFigure, { THREAD_DWELL, THREAD_REST, THREAD_ROWS } from '@/components/figures/ThreadFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** 실리프팅의 장점 네 가지 — 하나를 누르면 모형이 그 장면을 되풀이한다 */
export default function ThreadBenefits({ benefits }: { benefits: readonly { title: string; desc: string }[] }) {
  const t = useTranslations('treatments.lifting');
  const layers = t.raw('thread.detail.skinLayers') as Record<'epidermis' | 'dermis' | 'subcutaneous' | 'smas', string>;
  const tour = useFigureTour(THREAD_ROWS, THREAD_DWELL, THREAD_REST);

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('ulthera.detail.skinLayers.note')}>
        <ThreadFigure tour={tour} layers={[layers.epidermis, layers.dermis, layers.subcutaneous, layers.smas]} />
      </FigureStage>
      <ul>
        {benefits.map((benefit, i) => (
          <PickRow key={benefit.title} on={tour.row === i} onPick={() => tour.pick(i)} title={benefit.title}>{benefit.desc}</PickRow>
        ))}
      </ul>
    </div>
  );
}

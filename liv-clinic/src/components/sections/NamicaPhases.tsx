import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import NamicaFigure, { NAMICA_DWELL, NAMICA_REST, NAMICA_ROWS } from '@/components/figures/NamicaFigure';
import PickRow from '@/components/figures/PickRow';
import { useFigureTour } from '@/components/figures/useFigureTour';

type Phase = { phase: string; period: string; description: string; detail: string };

/** 3단계 효과 — 단계를 누르면 그 크기의 입자가 풀려나온다 */
export default function NamicaPhases() {
  const t = useTranslations('treatments.lifting.aptos.detail');
  const phases = t.raw('phaseEffects') as Phase[];
  const tour = useFigureTour(NAMICA_ROWS, NAMICA_DWELL, NAMICA_REST);

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('namicaIllustration.subtitle')}>
        <NamicaFigure tour={tour} />
      </FigureStage>
      <ol>
        {phases.map((item, i) => (
          <PickRow
            key={item.phase}
            on={tour.row === i}
            step={i + 1}
            onPick={() => tour.pick(i)}
            title={<><span className="block text-small font-normal text-mono-light">{item.period}</span>{item.phase}</>}
          >
            <p className="font-bold">{item.description}</p>
            <p className="mt-0.5">{item.detail}</p>
          </PickRow>
        ))}
      </ol>
    </div>
  );
}

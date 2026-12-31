import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import FillerFigure, { FILLER_DWELL, FILLER_REST, FILLER_ROWS } from '@/components/figures/FillerFigure';
import PickRow from '@/components/figures/PickRow';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** 필러의 세 가지 경도 — 고른 젤에 추를 올려 보인다. 뒤로 갈수록 단단하다. */
export default function FillerTypes() {
  const t = useTranslations('treatments.antiaging.filler.detail.fillerTypes');
  const types = t.raw('types') as { type: string; areas: string; desc: string }[];
  const tour = useFigureTour(FILLER_ROWS, FILLER_DWELL, FILLER_REST);

  return (
    // 좁은 화면에서는 격자로 두지 않는다 — 격자 칸 안에서는 그림이 목록을 따라오지 못한다
    <div className="mt-8 md:mt-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('figureNote')}>
        <FillerFigure tour={tour} names={types.map((item) => item.type)} />
      </FigureStage>
      <ul>
        {types.map((item, i) => (
          <PickRow key={item.type} on={tour.row === i} onPick={() => tour.pick(i)} title={item.type}>
            <p className="font-bold">{item.areas}</p>
            <p className="mt-0.5">{item.desc}</p>
          </PickRow>
        ))}
      </ul>
    </div>
  );
}

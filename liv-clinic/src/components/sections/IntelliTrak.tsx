import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import TrackFigure, { TRACK_DWELL, TRACK_REST, TRACK_ROWS } from '@/components/figures/TrackFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';

/** IntelliTrak 의 세 가지 — 위치를 읽고, 고르게 놓고, 이미 조사한 자리에는 다시 놓지 않는다 */
export default function IntelliTrak() {
  const t = useTranslations('treatments.laser.hairRemoval.detail');
  const features = t.raw('intellitrakFeatures') as { title: string; desc: string }[];
  const tour = useFigureTour(TRACK_ROWS, TRACK_DWELL, TRACK_REST);

  return (
    <div className="mt-8 md:mt-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage
        tour={tour}
        note={
          <>
            <span className="block text-small font-bold text-secondary md:text-body">{t('intellitrakIllustration.title')}</span>
            <span className="block">{t('intellitrakIllustration.description1')}</span>
            <span className="block">{t('intellitrakIllustration.description2')}</span>
          </>
        }
      >
        <TrackFigure tour={tour} />
      </FigureStage>
      <ul>
        {features.map((item, i) => (
          <PickRow key={item.title} on={tour.row === i} onPick={() => tour.pick(i)} title={item.title}>{item.desc}</PickRow>
        ))}
      </ul>
    </div>
  );
}

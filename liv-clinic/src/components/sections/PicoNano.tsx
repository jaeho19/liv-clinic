import { useTranslations } from 'next-intl';
import FigureStage from '@/components/figures/FigureStage';
import PickRow from '@/components/figures/PickRow';
import PicoFigure, { PICO_DWELL, PICO_REST, PICO_ROWS } from '@/components/figures/PicoFigure';
import { useFigureTour } from '@/components/figures/useFigureTour';

const SIDES = [
  { key: 'nanosecond', size: 'largeParticles', discharge: 'slowDischarge' },
  { key: 'picosecond', size: 'fineParticles', discharge: 'fastDischarge' },
] as const;

/** 나노초와 피코초가 색소를 나누는 크기 — 한쪽을 누르면 모형이 그쪽을 되풀이한다 */
export default function PicoNano() {
  const t = useTranslations('treatments');
  const d = (key: string) => t(`laser.pigmentation.detail.picoVsNano.${key}`);
  const tour = useFigureTour(PICO_ROWS, PICO_DWELL, PICO_REST);

  return (
    <div className="mt-8 md:mt-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-16">
      <FigureStage tour={tour} note={t('lifting.ulthera.detail.skinLayers.note')}>
        <PicoFigure tour={tour} />
      </FigureStage>
      <div>
        <ul>
          {SIDES.map((side, i) => (
            <PickRow key={side.key} on={tour.row === i} onPick={() => tour.pick(i)} title={d(side.key)}>
              <span className="block text-small text-mono-light">{d(`${side.key}Unit`)}</span>
              <span className="mt-2 block font-bold text-secondary">{d(side.size)}</span>
              <span className="block">{d(side.discharge)}</span>
            </PickRow>
          ))}
        </ul>
        <p className="mt-5 px-3 text-lg font-bold text-primary-ink">{d('timesFaster')}</p>
      </div>
    </div>
  );
}

'use client';

/**
 * 「어디서 보셨나요」 고르기.
 * 손님이 본 곳을 본 순서대로 누른다. 맨 처음 누른 곳이 「처음 본 곳」이다.
 * 본 곳을 모르면 「아직 못 물어봄」이나 「손님이 모름」을 고른다(빈칸으로는 저장되지 않는다).
 */
import { SEEN_PLACES } from '@/lib/inflow/seenPlaces';

export interface SeenValue {
  seen: string[];
  orderKnown: boolean;
  status: 'not_asked' | 'unknown' | null;
}

export const EMPTY_SEEN: SeenValue = { seen: [], orderKnown: true, status: null };

const CHIP = 'inline-flex items-center gap-1 min-h-[36px] px-3 text-xs rounded-full border transition-colors cursor-pointer disabled:cursor-default disabled:opacity-40';
const CHIP_OFF = 'border-[#e5e5e5] text-[#575756] hover:bg-[#f6f6f6]';
const CHIP_ON = 'bg-[#6d4e42] text-white border-[#6d4e42]';
const CHIP_FIRST = 'bg-emerald-600 text-white border-emerald-600';

interface Props {
  value: SeenValue;
  onChange: (next: SeenValue) => void;
  disabled?: boolean;
}

export default function SeenPicker({ value, onChange, disabled }: Props) {
  const toggleSeen = (key: string) => {
    const has = value.seen.includes(key);
    onChange({
      ...value,
      status: null,
      seen: has ? value.seen.filter((k) => k !== key) : [...value.seen, key],
    });
  };
  const setStatus = (status: 'not_asked' | 'unknown') =>
    onChange({ seen: [], orderKnown: true, status: value.status === status ? null : status });

  const showOrder = value.orderKnown && value.seen.length > 0;

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="어디서 보셨나요">
      {SEEN_PLACES.map((p) => {
        const idx = value.seen.indexOf(p.key);
        const on = idx >= 0;
        const first = on && idx === 0 && showOrder;
        return (
          <button
            key={p.key}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => toggleSeen(p.key)}
            className={`${CHIP} ${first ? CHIP_FIRST : on ? CHIP_ON : CHIP_OFF}`}
          >
            {on && showOrder && (
              <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-white/90 text-[10px] text-[#6d4e42]">
                {idx === 0 ? '처음' : idx + 1}
              </span>
            )}
            {p.label}
          </button>
        );
      })}
      <button
        type="button"
        disabled={disabled || value.seen.length < 2}
        aria-pressed={!value.orderKnown}
        onClick={() => onChange({ ...value, orderKnown: !value.orderKnown })}
        className={`${CHIP} border-dashed ${!value.orderKnown ? CHIP_ON : CHIP_OFF}`}
      >
        순서 모름
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value.status === 'not_asked'}
        onClick={() => setStatus('not_asked')}
        className={`${CHIP} border-dashed ${value.status === 'not_asked' ? CHIP_ON : CHIP_OFF}`}
      >
        아직 못 물어봄
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-pressed={value.status === 'unknown'}
        onClick={() => setStatus('unknown')}
        className={`${CHIP} border-dashed ${value.status === 'unknown' ? CHIP_ON : CHIP_OFF}`}
      >
        손님이 모름
      </button>
    </div>
  );
}

import type { ReactNode } from 'react';

/** 고를 수 있는 줄의 바탕 */
export const rowClass = (on: boolean) => `border-t border-secondary/15 transition-colors last:border-b ${on ? 'bg-linen' : 'hover:bg-linen/60'}`;

/** 고를 수 있는 줄 앞의 표시 — 고른 것은 채우고, 같은 자리에 닿는 것은 초점 색으로 */
export const Marker = ({ state, className = '' }: { state: 'on' | 'same' | 'off'; className?: string }) => (
  <span
    aria-hidden="true"
    className={`block h-3 w-3 self-center rounded-full border-2 border-primary-ink transition-colors ${className} ${state === 'on' ? 'bg-primary-ink' : state === 'same' ? 'bg-lamp' : 'bg-white'}`}
  />
);

const Step = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <span
    aria-hidden="true"
    className={`flex h-6 w-6 items-center justify-center self-center rounded-full border border-primary-ink text-sm leading-none lining-nums transition-colors ${on ? 'bg-primary-ink text-white' : 'bg-white text-primary-ink'}`}
  >
    {children}
  </span>
);

/** 그림 옆 목록의 한 줄. 누르면 그림이 그 장면으로 간다. 설명은 고르지 않아도 펼쳐져 있다. */
export default function PickRow({ on, onPick, step, title, children }: { on: boolean; onPick: () => void; step?: number; title: ReactNode; children: ReactNode }) {
  return (
    // 단추의 누를 자리와 초점 테두리는 줄 전체다(after:inset-0)
    <li
      className={`relative grid scroll-mt-[26rem] gap-x-2 px-3 py-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary-ink md:py-5 lg:scroll-mt-28 ${step ? 'grid-cols-[2rem_1fr]' : 'grid-cols-[1.25rem_1fr]'} ${rowClass(on)}`}
    >
      {step ? <Step on={on}>{step}</Step> : <Marker state={on ? 'on' : 'off'} />}
      <h3 className="text-lg font-bold text-secondary md:text-xl">
        <button type="button" aria-pressed={on} onClick={onPick} className="min-h-0! text-start outline-none! after:absolute after:inset-0">
          {title}
        </button>
      </h3>
      <div className="col-start-2 mt-1 text-body text-mono">{children}</div>
    </li>
  );
}

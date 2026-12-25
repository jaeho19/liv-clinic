type Step = { title: string; desc?: string };
type Moment = { time: string; effect: string; desc?: string };

// Tailwind 는 소스에 그대로 적힌 이름만 만든다
const COLUMNS: Record<number, string> = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' };
const columns = (count: number) => COLUMNS[count] ?? 'lg:grid-cols-4';

/** 시술 과정 — 번호와 단계. PC 는 가로로, 그보다 좁으면 세로로 늘어놓는다. */
export function ProcessSteps({ steps }: { steps: readonly Step[] }) {
  return (
    <ol className={`grid border-secondary/25 ${columns(steps.length)} lg:gap-6 lg:border-t`}>
      {steps.map((step, i) => (
        <li key={i} className="grid grid-cols-[2.5rem_1fr] border-t border-border py-3 lg:block lg:border-0 lg:py-5">
          <span className="font-serif text-2xl leading-8 text-primary-ink lining-nums lg:text-3xl">{i + 1}</span>
          <span>
            <span className="block text-lg font-bold text-secondary lg:mt-3">{step.title}</span>
            {step.desc && <span className="mt-0.5 block text-small text-mono lg:mt-1">{step.desc}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** 효과 시기 — 선 위의 점과 때. */
export function EffectTimeline({ items }: { items: readonly Moment[] }) {
  return (
    <ol className={`relative grid gap-y-5 border-s border-secondary/25 ps-6 ${columns(items.length)} lg:gap-6 lg:border-s-0 lg:border-t lg:ps-0 lg:pt-6`}>
      {items.map((item, i) => (
        <li key={i} className="relative">
          <span aria-hidden="true" className="absolute -start-[29px] top-2 h-2.5 w-2.5 rounded-full bg-primary-ink lg:-top-[29px] lg:start-0" />
          <span className="block text-small text-mono-light">{item.time}</span>
          <span className="mt-0.5 block text-lg font-bold text-secondary">{item.effect}</span>
          {item.desc && <span className="mt-0.5 block text-small text-mono">{item.desc}</span>}
        </li>
      ))}
    </ol>
  );
}

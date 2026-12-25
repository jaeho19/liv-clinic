type Column = { title: string; items: readonly string[] };

const COLUMNS: Record<number, string> = { 1: '', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-2 lg:grid-cols-4' };

/** 시술 부위·추천 대상·주의사항처럼 짧은 항목을 단으로 나눠 모두 펼쳐 보여 준다. 부위처럼 낱말뿐인 것은 가운뎃점으로 이어 한 줄로 넘긴다. */
export function InfoColumns({ columns, className = '' }: { columns: readonly Column[]; className?: string }) {
  return (
    <div className={`grid gap-8 md:gap-10 lg:gap-16 ${COLUMNS[columns.length] ?? ''} ${className}`}>
      {columns.map((column) => (
        <div key={column.title}>
          <h3 className="mb-2 text-lg font-bold text-secondary">{column.title}</h3>
          <ul>
            {column.items.map((item) => (
              <li key={item} className="border-t border-secondary/15 py-2.5 text-body text-mono">{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** 샷 수·시간처럼 수가 먼저 읽혀야 하는 값 네 개까지 */
export function Figures({ items, className = '' }: { items: readonly { label: string; value: string }[]; className?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-x-6 border-t border-secondary/25 ${items.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4'} ${className}`}>
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse justify-end border-b border-secondary/10 py-4 md:border-b-0 md:py-6">
          <dt className="text-small text-mono">{item.label}</dt>
          <dd className="text-2xl text-secondary lg:text-4xl"><bdi>{item.value}</bdi></dd>
        </div>
      ))}
    </dl>
  );
}

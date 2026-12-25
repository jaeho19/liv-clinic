import type { ReactNode } from 'react';

export type Row = { title: ReactNode; body: ReactNode };

/** 같은 모양의 카드를 늘어놓는 대신 쓰는, 가는 선으로 나눈 목록. */
export default function RowList({ rows, onDark = false, className = '' }: { rows: Row[]; onDark?: boolean; className?: string }) {
  const line = onDark ? 'border-linen/20' : 'border-border';
  return (
    <ul className={className}>
      {rows.map((row, index) => (
        <li key={index} className={`border-t py-5 last:border-b md:py-6 ${line}`}>
          <h3 className={`text-lg font-bold md:text-xl ${onDark ? 'text-white' : 'text-secondary'}`}>{row.title}</h3>
          <div className={`mt-1 text-body ${onDark ? 'text-linen/80' : 'text-mono'}`}>{row.body}</div>
        </li>
      ))}
    </ul>
  );
}

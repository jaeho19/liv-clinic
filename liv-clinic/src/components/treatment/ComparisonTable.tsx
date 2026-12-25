type Props = {
  /** 첫 칸은 항목 이름, 나머지는 견주는 대상 */
  headers: readonly string[];
  rows: readonly (readonly string[])[];
  /** 강조할 칸(0 은 항목 이름). 이 페이지의 시술. */
  highlight?: number;
};

/** '슈링크/더블로'처럼 붙여 쓴 이름은 빗금 뒤에서 줄이 바뀔 수 있게 한다(휴대폰의 좁은 칸) */
const breakable = (text: string) => text.replaceAll('/', '/\u200b');

/** 견주는 표 — 휴대폰에서도 옆으로 밀지 않고 모든 칸이 보인다(다섯 칸까지). */
export default function ComparisonTable({ headers, rows, highlight = 1 }: Props) {
  return (
    <table className="w-full table-fixed border-collapse text-small md:text-body">
      <thead>
        <tr className="hyphens-auto align-bottom [overflow-wrap:anywhere]">
          {headers.map((header, i) => (
            <th
              key={i}
              scope="col"
              className={
                i === 0
                  ? 'w-[24%] py-3 pe-2 text-start font-bold text-mono-light md:py-4'
                  : i === highlight
                    ? 'rounded-t-xl bg-linen px-2 py-3 text-center font-bold text-secondary md:px-4 md:py-4 md:text-lg'
                    : 'px-2 py-3 text-center font-bold text-mono md:px-4 md:py-4'
              }
            >
              {breakable(header)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className="hyphens-auto border-t border-border [overflow-wrap:anywhere] last:border-b">
            {row.map((cell, i) =>
              i === 0 ? (
                <th key={i} scope="row" className="py-4 pe-2 text-start font-bold text-secondary">{cell}</th>
              ) : (
                <td key={i} className={`px-2 py-4 text-center md:px-4 ${i === highlight ? 'bg-linen font-bold text-secondary' : 'text-mono'}`}>{cell}</td>
              )
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

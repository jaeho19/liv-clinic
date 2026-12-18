// supabase-js admin 클라이언트의 체이닝 빌더를 흉내 낸다.
// 각 from() 체인이 끝(maybeSingle/single/await)에 닿으면 handler(op)의 결과를 돌려준다.
export interface FakeOp {
  table: string;
  /** rpc 이면 table 자리에 함수 이름, payload 에 인자 */
  op: 'select' | 'update' | 'insert' | 'delete' | 'rpc';
  /** 마지막 select(...)에 넘긴 컬럼 문자열 — 같은 테이블의 조회를 서로 구분할 때 쓴다 */
  columns?: string;
  filters: Array<[column: string, operator: string, value: unknown]>;
  payload?: unknown;
}

export interface FakeResult {
  data?: unknown;
  error?: { code: string; message?: string } | null;
  /** select('id', { count: 'exact', head: true }) 의 결과 건수 */
  count?: number | null;
}

export function fakeAdmin(handler: (op: FakeOp) => FakeResult) {
  const ops: FakeOp[] = [];
  const client = {
    ops,
    rpc(fn: string, args: unknown) {
      const op: FakeOp = { table: fn, op: 'rpc', filters: [], payload: args };
      ops.push(op);
      const r = handler(op);
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
    },
    from(table: string) {
      const op: FakeOp = { table, op: 'select', filters: [] };
      ops.push(op);
      const finish = () => {
        const r = handler(op);
        return { data: r.data ?? null, error: r.error ?? null, count: r.count ?? null };
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const b: any = {
        select: (columns?: string) => ((op.columns = columns), b),
        update: (payload: unknown) => ((op.op = 'update'), (op.payload = payload), b),
        insert: (payload: unknown) => ((op.op = 'insert'), (op.payload = payload), b),
        delete: () => ((op.op = 'delete'), b),
        eq: (c: string, v: unknown) => (op.filters.push([c, 'eq', v]), b),
        is: (c: string, v: unknown) => (op.filters.push([c, 'is', v]), b),
        not: (c: string, o: string, v: unknown) => (op.filters.push([c, `not.${o}`, v]), b),
        lt: (c: string, v: unknown) => (op.filters.push([c, 'lt', v]), b),
        gte: (c: string, v: unknown) => (op.filters.push([c, 'gte', v]), b),
        in: (c: string, v: unknown[]) => (op.filters.push([c, 'in', v]), b),
        ilike: (c: string, v: string) => (op.filters.push([c, 'ilike', v]), b),
        // or('a.is.null,b.is.null') — 식 전체를 값으로 남긴다 (컬럼 자리는 빈 글자)
        or: (expr: string) => (op.filters.push(['', 'or', expr]), b),
        limit: () => b,
        order: () => b,
        maybeSingle: () => Promise.resolve(finish()),
        single: () => Promise.resolve(finish()),
        then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(finish()).then(res, rej),
      };
      return b;
    },
  };
  return client;
}

export function hasFilter(op: FakeOp, column: string, value: unknown): boolean {
  return op.filters.some(([c, , v]) => c === column && v === value);
}

/** 연산자까지 맞는 필터가 있는가 — 예: hasFilterOp(op, 'awaiting_since', 'gte') */
export function hasFilterOp(op: FakeOp, column: string, operator: string): boolean {
  return op.filters.some(([c, o]) => c === column && o === operator);
}

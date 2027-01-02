import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

type Row = { id: string; name: string; email: string | null; role: string; position: string; is_active: boolean; created_at: string };
const state = vi.hoisted(() => ({ rows: [] as unknown[], user: { id: 'u1' } as { id: string } | null }));
const rows = () => state.rows as Row[];

vi.mock('@/lib/supabase-server', () => ({
  createServerClient: async () => ({
    auth: {
      getSession: async () => ({ data: { session: state.user ? { user: state.user } : null } }),
      getUser: async () => ({ data: { user: state.user } }),
    },
  }),
}));

// staff_members 한 표만 흉내 낸다
vi.mock('@/lib/supabase-admin', () => ({
  createAdminClient: () => ({
    from: () => {
      const tests: ((r: Row) => boolean)[] = [];
      let action: 'select' | 'insert' | 'update' | 'delete' = 'select';
      let values: Partial<Row> = {};
      const run = () => {
        const hit = rows().filter((r) => tests.every((t) => t(r)));
        if (action === 'insert') {
          const row = { id: `s${rows().length + 1}`, created_at: '2027-01-02T00:00:00Z', ...values } as Row;
          state.rows = [...rows(), row];
          return [row];
        }
        if (action === 'update') hit.forEach((r) => Object.assign(r, values));
        if (action === 'delete') state.rows = rows().filter((r) => !hit.includes(r));
        return hit;
      };
      const q = {
        select: () => q,
        limit: () => q,
        order: () => q,
        insert: (v: Partial<Row>) => ((action = 'insert'), (values = v), q),
        update: (v: Partial<Row>) => ((action = 'update'), (values = v), q),
        delete: () => ((action = 'delete'), q),
        eq: (k: keyof Row, v: unknown) => (tests.push((r) => r[k] === v), q),
        neq: (k: keyof Row, v: unknown) => (tests.push((r) => r[k] !== v), q),
        single: async () => ({ data: run()[0] ?? null, error: null }),
        then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
      };
      return q;
    },
  }),
}));

import { GET, POST } from '../route';
import { DELETE, PATCH } from '../[id]/route';

const req = (method: string, body?: unknown) =>
  new NextRequest('http://localhost/api/admin/settings/staff', { method, ...(body ? { body: JSON.stringify(body) } : {}) });
const at = (id: string) => ({ params: Promise.resolve({ id }) });
const row = (p: Partial<Row>): Row => ({
  id: 's1', name: '시험 가', email: null, role: 'staff', position: '코디', is_active: true, created_at: '2027-01-02T00:00:00Z', ...p,
});

beforeEach(() => {
  state.rows = [row({})];
  state.user = { id: 'u1' };
});

describe('직원 추가', () => {
  it('이메일 없이 이름만으로 추가한다', async () => {
    const res = await POST(req('POST', { name: ' 시험 나 ' }));
    expect(res.status).toBe(201);
    expect(rows().at(-1)).toMatchObject({ name: '시험 나', email: null, is_active: true });
  });

  it('이미 있는 이름과 빈 이름은 추가하지 않고 까닭을 알려 준다', async () => {
    const same = await POST(req('POST', { name: '시험 가' }));
    expect(same.status).toBe(409);
    expect((await same.json()).message).toContain('이미 명단에 있는');
    expect((await POST(req('POST', { name: ' ' }))).status).toBe(400);
    expect(rows()).toHaveLength(1);
  });
});

describe('직원 수정', () => {
  it('자기 이름 그대로 고치는 것은 되고, 다른 직원과 같은 이름은 막는다', async () => {
    state.rows = [row({}), row({ id: 's2', name: '시험 나' })];
    expect((await PATCH(req('PATCH', { name: '시험 가', position: '실장', email: '' }), at('s1'))).status).toBe(200);
    expect(rows()[0]).toMatchObject({ position: '실장', email: null });
    expect((await PATCH(req('PATCH', { name: '시험 나' }), at('s1'))).status).toBe(409);
  });
});

describe('직원 삭제', () => {
  it('고른 직원만 지운다', async () => {
    state.rows = [row({}), row({ id: 's2', name: '시험 나' })];
    expect((await DELETE(req('DELETE'), at('s1'))).status).toBe(200);
    expect(rows().map((r) => r.id)).toEqual(['s2']);
    const list = await (await GET()).json();
    expect(list.map((s: { name: string }) => s.name)).toEqual(['시험 나']);
  });

  it('없는 직원은 404, 로그인하지 않으면 401 이고 아무것도 지우지 않는다', async () => {
    expect((await DELETE(req('DELETE'), at('none'))).status).toBe(404);
    state.user = null;
    expect((await DELETE(req('DELETE'), at('s1'))).status).toBe(401);
    expect(rows()).toHaveLength(1);
  });
});

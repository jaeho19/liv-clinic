import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { parseStaffEmail, parseStaffName } from '@/lib/staff/staffList';

const ROLE_ORDER: Record<string, number> = { owner: 1, admin: 2, doctor: 3, nurse: 4, staff: 5 };

function formatStaff(r: Record<string, unknown>) {
  const createdAt = r.created_at;
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    role: r.role,
    position: r.position,
    isActive: r.is_active,
    createdAt: typeof createdAt === 'string'
      ? createdAt.split('T')[0]
      : createdAt instanceof Date
        ? createdAt.toISOString().split('T')[0]
        : createdAt,
  };
}

// GET /api/admin/settings/staff - 직원 목록
export async function GET() {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();

  try {
    const { data, error } = await admin
      .from('staff_members')
      .select('id, name, email, role, position, is_active, created_at')
      .order('created_at', { ascending: true });

    if (error) throw error;

    // 역할 순서대로 정렬 (Supabase에서 CASE 정렬 불가 → JS에서 처리)
    const sorted = (data || []).sort((a, b) => {
      const ra = ROLE_ORDER[a.role as string] || 99;
      const rb = ROLE_ORDER[b.role as string] || 99;
      return ra - rb;
    });

    return NextResponse.json(sorted.map(formatStaff));
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/admin/settings/staff - 직원 추가
export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const body = await request.json();
  const parsed = parseStaffName(body.name);
  if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: 400 });

  try {
    const { data: same, error: sameError } = await admin
      .from('staff_members')
      .select('id, is_active')
      .eq('name', parsed.name)
      .limit(1);
    if (sameError) throw sameError;
    if (same && same.length > 0) {
      const message = same[0].is_active
        ? '이미 명단에 있는 이름입니다.'
        : '비활성으로 둔 이름입니다. 설정의 직원 관리에서 활성화해 주세요.';
      return NextResponse.json({ message }, { status: 409 });
    }

    const { data, error } = await admin
      .from('staff_members')
      .insert({
        name: parsed.name,
        email: parseStaffEmail(body.email),
        role: body.role || 'staff',
        position: body.position || '',
        is_active: body.isActive ?? true,
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(formatStaff(data), { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

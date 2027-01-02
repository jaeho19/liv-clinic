import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { parseStaffEmail, parseStaffName } from '@/lib/staff/staffList';
import type { TablesUpdate } from '@/types/supabase';

// PATCH /api/admin/settings/staff/[id] - 직원 수정
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const body = await request.json();
  const admin = createAdminClient();

  const updateObj: TablesUpdate<'staff_members'> = {};
  if (body.name !== undefined) {
    const parsed = parseStaffName(body.name);
    if (!parsed.ok) return NextResponse.json({ message: parsed.message }, { status: 400 });
    updateObj.name = parsed.name;
  }
  if (body.email !== undefined) updateObj.email = parseStaffEmail(body.email);
  if (body.role !== undefined) updateObj.role = body.role;
  if (body.position !== undefined) updateObj.position = body.position;
  if (body.isActive !== undefined) updateObj.is_active = body.isActive;

  try {
    if (updateObj.name) {
      const { data: same, error: sameError } = await admin
        .from('staff_members')
        .select('id')
        .eq('name', updateObj.name)
        .neq('id', id)
        .limit(1);
      if (sameError) throw sameError;
      if (same && same.length > 0) {
        return NextResponse.json({ message: '이미 명단에 있는 이름입니다.' }, { status: 409 });
      }
    }

    const { data, error } = await admin
      .from('staff_members')
      .update(updateObj)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json({ error: 'Staff not found' }, { status: 404 });
      }
      throw error;
    }

    const createdAt = data.created_at;
    return NextResponse.json({
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role,
      position: data.position,
      isActive: data.is_active,
      createdAt: typeof createdAt === 'string'
        ? createdAt.split('T')[0]
        : String(createdAt).split('T')[0],
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// DELETE /api/admin/settings/staff/[id] - 직원 삭제
// 기록(유입 통계, 물품 사용, 게시기록)에는 이름이 글자로 남아 있어 지워도 지난 기록은 그대로다.
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const admin = createAdminClient();

  try {
    const { data, error } = await admin.from('staff_members').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      return NextResponse.json({ message: '이미 지운 직원입니다.' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

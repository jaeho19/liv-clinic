import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createServerClient } from '@/lib/supabase-server';

/**
 * 관리자가 이벤트를 저장하거나 지운 직후 부른다. 저장해 둔 이벤트 상세와 포스터 페이지를 비워
 * 다음 방문부터 새 제목·설명·포스터가 나가게 한다(카카오톡이 옛 미리보기를 가져가지 않게).
 * 관리자 화면은 브라우저에서 DB 에 바로 저장하므로 서버가 저장 시점을 알 방법이 이것뿐이다.
 */
export async function POST() {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  revalidatePath('/[locale]/events/[eventId]', 'page');
  revalidatePath('/(viewer)/[locale]/events/[eventId]/poster', 'page');
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { readPosterPrices } from '@/lib/events/posterPrices.server';
import { createServerClient } from '@/lib/supabase-server';

// 이벤트 포스터 한 장에서 가격 줄을 읽는다 (스펙 2026-12-18 chat-ai-staff-feedback §11).
// 로그인한 직원만 쓴다. 읽기만 한다 — 저장은 관리자 화면이 가격 줄 저장 주소(../route.ts 의 PUT)로 따로 한다.
// 그림 한 장에 모델을 두 번 부른다(3~8초). 우리 저장소의 공개 그림 주소만 받는다.

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }
  const result = await readPosterPrices((body as { imageUrl?: unknown } | null)?.imageUrl);
  if (!result.ok) return NextResponse.json(result, { status: result.error === 'bad_url' ? 400 : 502 });
  return NextResponse.json(result);
}

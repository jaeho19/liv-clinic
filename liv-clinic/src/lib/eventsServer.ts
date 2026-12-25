import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/supabase';
import type { EventRow } from '@/types/admin';
import { decodeEventSlug } from '@/lib/eventsMeta';

const anonClient = () =>
  createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

/**
 * 발행된 이벤트 한 건을 슬러그로 조회한다 (서버 컴포넌트 전용, anon 키).
 *
 * 이벤트 상세 페이지와 포스터 전용 페이지가 같은 조회를 쓴다.
 * 한글 슬러그(`6월-프로모션`)는 라우트 파라미터로 퍼센트 인코딩된 채 들어와 DB 조회가 빗나갔다
 * (2026-09-06 실측: 4개 이벤트 × 11로케일이 폴백 제목으로 서빙됨) → 조회 전에 디코드한다.
 * 한 화면을 만들 때 제목(메타데이터)과 본문이 같은 이벤트를 부르므로 cache 로 한 번만 읽는다.
 */
export const getPublishedEventRow = cache(async (rawSlug: string): Promise<EventRow | null> => {
  const { data, error } = await anonClient()
    .from('events')
    .select('*')
    .eq('slug', decodeEventSlug(rawSlug))
    .eq('is_published', true)
    .maybeSingle();

  // 이 결과로 만든 페이지는 저장해 두고 내보낸다(ISR). 읽기 실패를 null 로 돌려주면 "없는 이벤트"(noindex) 화면이
  // 저장된다. 오류를 내면 Next 가 저장해 둔 이전 화면을 계속 내보낸다.
  if (error) throw new Error(`이벤트를 읽지 못했습니다: ${error.message}`);
  return data;
});

/** 발행된 이벤트 전체 (관리자가 정한 순서, 같으면 최근 시작 순). */
export async function getPublishedEventRows(): Promise<EventRow[]> {
  const { data, error } = await anonClient()
    .from('events')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .order('start_date', { ascending: false });

  if (error) throw new Error(`이벤트 목록을 읽지 못했습니다: ${error.message}`);
  return data ?? [];
}

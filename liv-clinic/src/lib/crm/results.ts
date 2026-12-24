import 'server-only';
import type { ChatAdminClient } from '@/lib/chat/db';
import { relayCrmResultToSlack } from '@/lib/chat/slackRelay';
import type { CrmState } from '@/lib/chat/slackText';
import { isCrmInboxEnabled } from './inbox';

// 리브 CRM 의 결과(crm_results)를 채팅 가예약에 옮기고 손님 방에 알린다 (약속: 리브 CRM 저장소 docs/crm-inbox.md §2).
// 운영 작업(15분마다)이 부른다. throw 하지 않는다.
// 결과는 상태와 예약 일시뿐이다 — 이름 · 연락처 · 진료 내용은 CRM 에서 오지 않는다.
// 상담 신청(consultation)의 결과는 유입 통계로 옮긴다 — src/lib/crm/inflowResults.ts(리브 CRM 7번 묶음).

const STATES: readonly CrmState[] = ['waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled'];
const BATCH = 50;

interface PendingRow {
  booking_id: string;
  session_id: string;
  state: string;
  visit_at: string | null;
  hold_until: string | null;
  updated_at: string;
  prev_state: string | null;
  prev_visit_at: string | null;
  prev_hold_until: string | null;
  prev_updated_at: string | null;
}

const asState = (v: string | null): CrmState | null => (STATES as readonly string[]).includes(v ?? '') ? (v as CrmState) : null;

/** 손님 방에 알릴 만큼 보이는 것이 바뀌었는가 — 상태, 예약 일시, (가예약이면) 기한 */
export function crmResultChanged(r: Pick<PendingRow, 'state' | 'visit_at' | 'hold_until' | 'prev_state' | 'prev_visit_at' | 'prev_hold_until'>): boolean {
  if (r.state !== r.prev_state) return true;
  if ((r.visit_at ?? null) !== (r.prev_visit_at ?? null)) return true;
  return r.state === 'held' && (r.hold_until ?? null) !== (r.prev_hold_until ?? null);
}

export interface ResultsApplied {
  /** chat_bookings 에 옮긴 결과 수 */
  applied: number;
  /** 손님 방에 올린 알림 수 */
  posted: number;
}

/**
 * 아직 옮기지 않은 채팅 가예약의 결과를 chat_bookings 에 옮긴다. 옮기기는 조건부(지금 옮겨 둔 판이 그대로일 때만)라
 * 운영 작업이 겹쳐 돌아도 알림은 한 번만 나간다. 슬랙에 못 올려도 다시 올리지 않는다(관리자 화면에는 보인다).
 */
export async function applyCrmResults(admin: ChatAdminClient): Promise<ResultsApplied | null> {
  if (!isCrmInboxEnabled()) return null;
  try {
    const { data, error } = await admin.rpc('crm_chat_results_pending', { p_limit: BATCH });
    if (error) {
      console.warn('[crm results] pending read failed:', error.code ?? 'unknown');
      return null;
    }
    let applied = 0;
    let posted = 0;
    for (const r of (data ?? []) as unknown as PendingRow[]) {
      const state = asState(r.state);
      if (!state) continue;
      let claim = admin
        .from('chat_bookings')
        .update({ crm_state: state, crm_visit_at: r.visit_at, crm_hold_until: r.hold_until, crm_updated_at: r.updated_at })
        .eq('id', r.booking_id);
      claim = r.prev_updated_at === null ? claim.is('crm_updated_at', null) : claim.eq('crm_updated_at', r.prev_updated_at);
      const { data: claimed, error: claimError } = await claim.select('id');
      if (claimError) {
        console.warn('[crm results] booking update failed:', claimError.code ?? 'unknown');
        continue;
      }
      if (!claimed || claimed.length === 0) continue; // 다른 실행이 먼저 옮겼다
      applied++;
      if (!crmResultChanged(r)) continue;
      const ok = await relayCrmResultToSlack({
        sessionId: r.session_id,
        notice: { state, prevState: asState(r.prev_state), visitAt: r.visit_at, holdUntil: r.hold_until },
      });
      if (ok) posted++;
    }
    return { applied, posted };
  } catch (e) {
    console.warn('[crm results] apply threw:', e);
    return null;
  }
}

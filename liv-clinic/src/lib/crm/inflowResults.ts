import 'server-only';
import type { ChatAdminClient } from '@/lib/chat/db';
import type { CrmState } from '@/lib/chat/slackText';
import { isCrmInboxEnabled } from './inbox';

// 상담 신청의 CRM 결과 → 유입 통계(inflow_leads) — 리브 CRM 7번 묶음 '문의 결과를 유입 통계로 되돌려 주기'.
// 2026-12-02 사용자 결정: 예약 · 내원 · 노쇼 · 취소만 옮긴다. 결제 여부와 금액은 CRM 밖으로 보내지 않는다(경로별 매출은 CRM 분석에서 본다).
// 상담 신청 한 건 = 유입 통계 한 줄(inflow_leads.consultation_id, 039). CRM 결과는 crm_results(kind 'consultation')에 있다.
// 옮기는 규칙(직원이 유입 통계에서 직접 체크하던 것과 같은 뜻):
//   - 예약(reserved)·예약일: 가예약 · 확정 · 이용완료 · 노쇼면 예약됨. 예약일은 '예약으로 바뀐 날'(직원이 체크하던 날짜와 같은 뜻)이라
//     처음 예약으로 바뀐 날(그 결과를 CRM 이 쓴 날, 한국 날짜)을 두고 뒤에 바뀌어도 그대로 둔다.
//   - 내원(visited)·내원일: 이용완료면 내원, 내원일은 예약 일시의 날짜. 그 밖에는 내원 아님.
//   - 노쇼 · 취소(outcome): 노쇼면 no_show, 취소면 cancelled. 다시 대기 · 예약으로 돌아오면 비운다.
//   - 대기: 처음 받은 결과가 대기면 직원이 적어 둔 값을 그대로 둔다(아직 CRM 에서 한 일이 없다).
//     예약했다가 풀려(가예약 기한) 대기로 돌아오면 예약 · 내원 · 결과를 비운다.
// 운영 작업(15분마다)이 부른다. throw 하지 않는다. 옮기기는 조건부(지금 옮겨 둔 판이 그대로일 때만)라 운영 작업이 겹쳐도 한 번만 옮긴다.

const STATES: readonly CrmState[] = ['waiting', 'held', 'confirmed', 'visited', 'no_show', 'canceled'];
const BOOKED: readonly CrmState[] = ['held', 'confirmed', 'visited', 'no_show'];
const BATCH = 100;

export interface PendingLeadResult {
  lead_id: string;
  state: string;
  visit_at: string | null;
  updated_at: string;
  prev_state: string | null;
  prev_updated_at: string | null;
  reserved: boolean;
  reserved_date: string | null;
  visited: boolean;
  visited_date: string | null;
  outcome: string | null;
}

export interface LeadPatch {
  crm_state: CrmState;
  crm_visit_at: string | null;
  crm_updated_at: string;
  reserved?: boolean;
  reserved_date?: string | null;
  visited?: boolean;
  visited_date?: string | null;
  outcome?: 'no_show' | 'cancelled' | null;
}

/** timestamptz ISO → 한국 날짜(YYYY-MM-DD) */
const kstDate = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);

/** CRM 결과 한 줄을 유입 통계에 옮길 값으로. 모르는 상태면 null */
export function inflowPatchFromCrm(r: PendingLeadResult): LeadPatch | null {
  const state = (STATES as readonly string[]).includes(r.state) ? (r.state as CrmState) : null;
  if (!state) return null;
  const base: LeadPatch = { crm_state: state, crm_visit_at: r.visit_at, crm_updated_at: r.updated_at };
  const visitDay = r.visit_at && /^\d{4}-\d{2}-\d{2}/.test(r.visit_at) ? r.visit_at.slice(0, 10) : null;
  if (BOOKED.includes(state)) {
    return {
      ...base,
      reserved: true,
      reserved_date: r.reserved && r.reserved_date ? r.reserved_date : kstDate(r.updated_at),
      visited: state === 'visited',
      visited_date: state === 'visited' ? visitDay ?? kstDate(r.updated_at) : null,
      outcome: state === 'no_show' ? 'no_show' : null,
    };
  }
  if (state === 'canceled') return { ...base, visited: false, visited_date: null, outcome: 'cancelled' };
  // 대기: 처음 받은 대기는 직원이 적은 값을 그대로, 예약에서 돌아온 대기는 비운다
  if (r.prev_state === null) return base;
  return { ...base, reserved: false, reserved_date: null, visited: false, visited_date: null, outcome: null };
}

export interface InflowResultsApplied {
  /** 유입 통계에 옮긴 결과 수 */
  applied: number;
}

export async function applyConsultationResults(admin: ChatAdminClient): Promise<InflowResultsApplied | null> {
  if (!isCrmInboxEnabled()) return null;
  try {
    const { data, error } = await admin.rpc('crm_consultation_results_pending', { p_limit: BATCH });
    if (error) {
      console.warn('[crm inflow] pending read failed:', error.code ?? 'unknown');
      return null;
    }
    let applied = 0;
    for (const r of (data ?? []) as unknown as PendingLeadResult[]) {
      const patch = inflowPatchFromCrm(r);
      if (!patch) continue;
      let claim = admin.from('inflow_leads').update(patch).eq('id', r.lead_id);
      claim = r.prev_updated_at === null ? claim.is('crm_updated_at', null) : claim.eq('crm_updated_at', r.prev_updated_at);
      const { data: claimed, error: claimError } = await claim.select('id');
      if (claimError) {
        console.warn('[crm inflow] lead update failed:', claimError.code ?? 'unknown');
        continue;
      }
      if (claimed && claimed.length > 0) applied++;
    }
    return { applied };
  } catch (e) {
    console.warn('[crm inflow] apply threw:', e);
    return null;
  }
}

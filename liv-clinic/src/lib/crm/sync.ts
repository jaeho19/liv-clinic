import 'server-only';
import { createChatAdminClient } from '@/lib/chat/db';
import { isCrmInboxEnabled, sweepCrmInbox, type SweepResult } from './inbox';
import { applyCrmResults, type ResultsApplied } from './results';
import { applyConsultationResults, type InflowResultsApplied } from './inflowResults';
import { purgeIntake } from './intake';

// 운영 작업(POST /api/chat/ops, 15분마다 · 밤 · 주말 포함)의 리브 CRM 단계. throw 하지 않는다.
//   1. 전달함 다시 훑기 — 바로 넣지 못한 가예약 · 상담 신청을 채운다
//   2. CRM 결과 옮기기 — chat_bookings 와 손님 방
//   3. 상담 신청의 CRM 결과 → 유입 통계(inflow_leads, 예약 · 내원 · 노쇼 · 취소만 — 리브 CRM 7번 묶음)
//   4. 접수 양식 줄 지우기 — CRM 이 가져간 지 하루, 가져가지 않은 채 사흘이 지난 것(병원 밖 DB 에 오래 두지 않는다)
// CRM_INBOX=on 이 아니면 4(접수 양식 줄 지우기)만 하고 null 을 돌려준다 — 스위치를 끈 뒤에도 남은 접수 양식이 병원 밖 DB 에 남지 않게.

export interface CrmSyncResult {
  sweep: SweepResult | null;
  results: ResultsApplied | null;
  inflow: InflowResultsApplied | null;
  /** 지운 접수 양식 줄 수 */
  intakePurged: number | null;
}

export async function runCrmSync(now: Date): Promise<CrmSyncResult | null> {
  if (!isCrmInboxEnabled()) {
    try {
      await purgeIntake(createChatAdminClient(), now);
    } catch (e) {
      console.warn('[crm sync] intake purge (switch off) failed:', e);
    }
    return null;
  }
  try {
    const admin = createChatAdminClient();
    const [sweep, results, inflow, intakePurged] = await Promise.all([
      sweepCrmInbox(admin, now),
      applyCrmResults(admin),
      applyConsultationResults(admin),
      purgeIntake(admin, now),
    ]);
    return { sweep, results, inflow, intakePurged };
  } catch (e) {
    console.warn('[crm sync] failed:', e);
    return null;
  }
}

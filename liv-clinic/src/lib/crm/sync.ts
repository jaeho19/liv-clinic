import 'server-only';
import { createChatAdminClient } from '@/lib/chat/db';
import { isCrmInboxEnabled, sweepCrmInbox, type SweepResult } from './inbox';
import { applyCrmResults, type ResultsApplied } from './results';

// 운영 작업(POST /api/chat/ops, 3분마다 · 밤 · 주말 포함)의 리브 CRM 단계. throw 하지 않는다.
//   1. 전달함 다시 훑기 — 바로 넣지 못한 가예약 · 상담 신청을 채운다
//   2. CRM 결과 옮기기 — chat_bookings 와 손님 방
// CRM_INBOX=on 이 아니면 아무것도 하지 않는다(null).

export interface CrmSyncResult {
  sweep: SweepResult | null;
  results: ResultsApplied | null;
}

export async function runCrmSync(now: Date): Promise<CrmSyncResult | null> {
  if (!isCrmInboxEnabled()) return null;
  try {
    const admin = createChatAdminClient();
    const [sweep, results] = await Promise.all([sweepCrmInbox(admin, now), applyCrmResults(admin)]);
    return { sweep, results };
  } catch (e) {
    console.warn('[crm sync] failed:', e);
    return null;
  }
}

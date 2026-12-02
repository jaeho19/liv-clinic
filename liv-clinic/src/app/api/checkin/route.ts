import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createChatAdminClient } from '@/lib/chat/db';
import { isCrmInboxEnabled, putCrmInbox } from '@/lib/crm/inbox';
import { buildIntakeItem, intakeRateLimited, parseIntake } from '@/lib/crm/intake';

/**
 * 접수 양식(/{locale}/checkin, 리브 CRM 7번 묶음) — 접수대 QR · 태블릿으로 새 환자가 적은 것을 리브 CRM 전달함에 넣는다.
 *   GET  → { enabled } : 양식을 받을 수 있는지(CRM_INBOX=on). 화면이 처음에 보고, 꺼져 있으면 '접수대에 말씀해 주세요'를 보인다.
 *   POST → 201 { success } | 400 { error: 칸 } | 429 | 503 { error: 'unavailable' } | 500 { error: 'network' }
 * 양식은 따로 저장하지 않고 전달함(crm_inbox, kind 'intake')에만 넣는다. 원내 CRM 이 1분마다 가져가고, 운영 작업이 하루 뒤 지운다(src/lib/crm/intake.ts).
 */

export async function GET() {
  return NextResponse.json({ enabled: isCrmInboxEnabled() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  if (!isCrmInboxEnabled()) return NextResponse.json({ success: false, error: 'unavailable' }, { status: 503 });
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'bad' }, { status: 400 });
  }
  const now = new Date();
  const parsed = parseIntake(raw, now);
  if (!parsed.ok) return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
  // 사람이 보지 않는 칸이 채워져 있으면 넣지 않고 성공처럼 답한다
  if (parsed.bot) return NextResponse.json({ success: true }, { status: 201 });
  const ip = request.headers.get('x-nf-client-connection-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;
  if (intakeRateLimited(ip, now.getTime())) return NextResponse.json({ success: false, error: 'rate' }, { status: 429 });

  const added = await putCrmInbox(createChatAdminClient(), [buildIntakeItem(parsed.input, randomUUID(), now)]);
  if (added === null) return NextResponse.json({ success: false, error: 'network' }, { status: 500 });
  return NextResponse.json({ success: true }, { status: 201 });
}

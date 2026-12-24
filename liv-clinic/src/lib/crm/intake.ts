import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { ChatAdminClient } from '@/lib/chat/db';
import { LOCALES } from '@/i18n/routing';
import { INTAKE_CHOICE_KEYS, INTAKE_MESSENGERS, INTAKE_NOTE_CHOICES, intakeChoicesFor, type IntakeChoice } from './intakeChoices';
import type { CrmInboxItem, CrmPayload } from './payload';

// 접수 양식(/checkin, 리브 CRM 7번 묶음) — 2026-12-02 사용자 결정: 접수 양식은 홈페이지에 둔다(QR · 태블릿 모두 이 주소).
// 약속: 리브 CRM 저장소 docs/crm-inbox.md §1-2. 홈페이지는 양식을 따로 저장하지 않고 전달함(crm_inbox)에 kind 'intake' 로만 넣는다.
//   - 받는 것: 이름 · 휴대전화 · 생년월일 · 성별 · 이메일 · 메신저(외국어 화면) · 처음 알게 된 곳 한 문항 · 광고 수신(받음 · 받지 않음) · 개인정보 동의.
//     주민번호 · 여권번호 · 주소는 받지 않는다(병원 밖 DB 를 거치므로 꼭 필요한 것만). 직원이 신분증으로 확인해 CRM 에 넣는다.
//   - CRM 이 가져간 줄은 하루 뒤, 가져가지 않은 줄은 사흘 뒤에 지운다(purgeIntake, 운영 작업이 15분마다).
//   - CRM_INBOX=on 이 아니면 받지 않는다(화면이 '접수대에 말씀해 주세요'를 보인다).

/** 접수 양식의 오류 — 화면이 언어별 문구(checkinCopy.ts errors)로 바꾼다 */
export type IntakeError = 'name' | 'phone' | 'contact' | 'email' | 'birth' | 'gender' | 'inflow' | 'privacy';

const PHONE = /^\+?[\d\s().-]{7,25}$/;
const digits = (s: string) => s.replace(/\D/g, '');

/** KST 오늘(YYYY-MM-DD) */
function kstToday(now: Date): string {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

const bodySchema = z.object({
  name: z.string(),
  phone: z.string().optional().default(''),
  email: z.string().optional().default(''),
  birthDate: z.string().optional().default(''),
  gender: z.string().optional().default(''),
  locale: z.string(),
  messenger: z.string().optional().default(''),
  messengerId: z.string().optional().default(''),
  choice: z.string().optional().default(''),
  note: z.string().optional().default(''),
  adConsent: z.boolean().nullable().optional(),
  agreePrivacy: z.boolean().optional(),
  // 사람이 보지 않는 칸 — 채워져 있으면 자동 입력 프로그램으로 보고 넣지 않는다
  website: z.string().optional().default(''),
});

export interface IntakeInput {
  name: string;
  phone: string | null;
  email: string | null;
  birthDate: string;
  gender: 'F' | 'M';
  locale: string;
  messenger: (typeof INTAKE_MESSENGERS)[number] | null;
  messengerId: string | null;
  choice: IntakeChoice;
  note: string | null;
  adConsent: boolean | null;
}

/** 화면이 보낸 내용을 확인한다. 오류는 첫 번째 칸 하나만 돌려준다. bot 이면 넣지 않고 성공처럼 답한다 */
export function parseIntake(raw: unknown, now: Date): { ok: true; input: IntakeInput; bot: boolean } | { ok: false; error: IntakeError | 'bad' } {
  const r = bodySchema.safeParse(raw);
  if (!r.success) return { ok: false, error: 'bad' };
  const b = r.data;
  const locale = (LOCALES as readonly string[]).includes(b.locale) ? b.locale : null;
  if (!locale) return { ok: false, error: 'bad' };
  const name = b.name.trim().replace(/\s+/g, ' ');
  if (!name || name.length > 60) return { ok: false, error: 'name' };
  const phone = b.phone.trim();
  if (phone && (!PHONE.test(phone) || digits(phone).length < 7)) return { ok: false, error: 'phone' };
  // 한국어 화면은 휴대전화가 꼭 있어야 한다(예약 안내를 받을 번호)
  if (locale === 'ko' && (!phone || digits(phone).length < 9)) return { ok: false, error: 'phone' };
  const email = b.email.trim();
  if (email && (email.length > 254 || !z.email().safeParse(email).success)) return { ok: false, error: 'email' };
  const messenger = (INTAKE_MESSENGERS as readonly string[]).includes(b.messenger) ? (b.messenger as IntakeInput['messenger']) : null;
  const messengerId = messenger ? b.messengerId.trim().slice(0, 254) || null : null;
  if (!phone && !email && !messengerId) return { ok: false, error: 'contact' };
  if (!validDate(b.birthDate) || b.birthDate < '1900-01-01' || b.birthDate > kstToday(now)) return { ok: false, error: 'birth' };
  if (b.gender !== 'F' && b.gender !== 'M') return { ok: false, error: 'gender' };
  const choice = (INTAKE_CHOICE_KEYS as readonly string[]).includes(b.choice) && intakeChoicesFor(locale).includes(b.choice as IntakeChoice) ? (b.choice as IntakeChoice) : null;
  if (!choice) return { ok: false, error: 'inflow' };
  if (b.agreePrivacy !== true) return { ok: false, error: 'privacy' };
  const note = INTAKE_NOTE_CHOICES.includes(choice) ? b.note.trim().replace(/\s+/g, ' ').slice(0, 60) || null : null;
  return {
    ok: true,
    bot: b.website.trim() !== '',
    input: { name, phone: phone || null, email: email || null, birthDate: b.birthDate, gender: b.gender, locale, messenger, messengerId, choice, note, adConsent: typeof b.adConsent === 'boolean' ? b.adConsent : null },
  };
}

/** 전달함 한 줄(kind 'intake'). 빈 칸은 키째 뺀다. 동의 시각과 개인정보 동의 시각은 받은 시각 */
export function buildIntakeItem(input: IntakeInput, externalId: string, now: Date): CrmInboxItem {
  const at = now.toISOString();
  const payload: CrmPayload & Record<string, unknown> = {
    name: input.name,
    applied_at: at,
    ...(input.phone ? { phone: input.phone } : {}),
    ...(input.email ? { email: input.email } : {}),
    birth_date: input.birthDate,
    gender: input.gender,
    language: input.locale,
    ...(input.messenger && input.messengerId ? { messenger: input.messenger, messenger_id: input.messengerId } : {}),
    inflow_choice: input.choice,
    ...(input.note ? { inflow_note: input.note } : {}),
    ...(input.adConsent === null ? {} : { ad_consent: input.adConsent, ad_consent_at: at }),
    privacy_at: at,
  };
  return { kind: 'intake', external_id: externalId, payload };
}

// ───────── 남용 막기(같은 곳에서 너무 많이) ─────────
// 접수대 태블릿과 병원 와이파이의 휴대폰은 같은 주소일 수 있어 넉넉히 둔다. 서버 인스턴스마다 따로 센다(1차 방어).
const PER_HOUR = 60;
const hits = new Map<string, number[]>();

export function intakeRateLimited(ip: string | null, nowMs: number): boolean {
  if (!ip) return false;
  const key = createHash('sha256').update(ip).digest('hex').slice(0, 16);
  const recent = (hits.get(key) ?? []).filter((t) => nowMs - t < 3_600_000);
  if (recent.length >= PER_HOUR) {
    hits.set(key, recent);
    return true;
  }
  recent.push(nowMs);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return false;
}

export function _resetIntakeRateLimitForTesting() {
  hits.clear();
}

// ───────── 지우기 ─────────

/** CRM 이 가져간 지 이만큼 지난 접수 양식 줄은 지운다 */
export const INTAKE_KEEP_DELIVERED_MS = 24 * 3600 * 1000;
/** CRM 이 가져가지 않은 접수 양식 줄도 이만큼 지나면 지운다(원내 서버가 오래 꺼져 있었으면 직원이 접수대에서 받는다) */
export const INTAKE_KEEP_UNDELIVERED_MS = 72 * 3600 * 1000;

/** 운영 작업(15분마다)이 부른다. throw 하지 않는다. 돌려주는 값 = 지운 줄 수(실패하면 null) */
export async function purgeIntake(admin: ChatAdminClient, now: Date): Promise<number | null> {
  try {
    const delivered = await admin
      .from('crm_inbox')
      .delete()
      .eq('kind', 'intake')
      .lt('delivered_at', new Date(now.getTime() - INTAKE_KEEP_DELIVERED_MS).toISOString())
      .select('id');
    const stale = await admin
      .from('crm_inbox')
      .delete()
      .eq('kind', 'intake')
      .is('delivered_at', null)
      .lt('created_at', new Date(now.getTime() - INTAKE_KEEP_UNDELIVERED_MS).toISOString())
      .select('id');
    if (delivered.error || stale.error) {
      console.warn('[crm intake] purge failed:', delivered.error?.code ?? stale.error?.code ?? 'unknown');
      return null;
    }
    return (delivered.data?.length ?? 0) + (stale.data?.length ?? 0);
  } catch (e) {
    console.warn('[crm intake] purge threw:', e);
    return null;
  }
}

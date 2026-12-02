// 광고성 정보 수신 동의(선택) — 상담 신청 양식 세 가지와 채팅 시작 칸 (049). 순수 함수.
// 화면이 보낸 agreeMarketing 이 참 · 거짓이면 그대로 적고(동의 시각은 서버가 받은 시각), 없으면 적지 않는다(= 묻지 않았다).
// 리브 CRM 은 이 값을 전달함으로 받아 적어 두기만 한다 — 환자의 광고 수신 동의에 반영하는 일은 리브 CRM 7번 묶음.

export interface AdConsentColumns {
  ad_consent?: boolean;
  ad_consent_at?: string | null;
}

export function adConsentColumns(agree: unknown, now: Date): AdConsentColumns {
  if (typeof agree !== 'boolean') return {};
  return { ad_consent: agree, ad_consent_at: agree ? now.toISOString() : null };
}

/**
 * 새 칸이 아직 없는 DB(049 를 적용하기 전)에서 난 오류인가 — 그러면 새 칸을 빼고 한 번 더 저장한다.
 * PGRST204 = PostgREST 가 그 칸을 모른다, 42703 = PostgreSQL 에 그 칸이 없다.
 */
export function isMissingColumnError(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === 'PGRST204' || error?.code === '42703';
}

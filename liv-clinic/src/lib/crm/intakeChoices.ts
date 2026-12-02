// 접수 양식(/checkin)의 보기 — 화면(클라이언트)과 서버가 같이 쓴다. 순수 상수만 둔다.
// 키는 리브 CRM 저장소 server/src/intake.ts 의 INTAKE_CHOICES 와 같다(약속: 리브 CRM docs/crm-inbox.md §1-2).
// 2026-12-01 제안서 3절의 접수 문항 안: "리브성형외과를 처음 어떻게 알게 되셨나요?" 하나만 고른다.
// 한국어판과 외국어판의 보기가 다르지만 같은 키로 저장한다. '알게 된 경로'와 '문의한 수단'(전화 · 카카오톡 · 위챗)은 다른 질문이라 섞지 않는다.

export const INTAKE_CHOICES_KO = [
  'naver_search',
  'naver_place',
  'instagram',
  'youtube',
  'app',
  'community',
  'ai_search',
  'referral',
  'walk_in',
  'etc',
] as const;

export const INTAKE_CHOICES_FOREIGN = [
  'instagram',
  'tiktok',
  'xiaohongshu',
  'youtube',
  'google_search',
  'ai_search',
  'agency',
  'referral',
  'etc',
] as const;

export type IntakeChoice = (typeof INTAKE_CHOICES_KO)[number] | (typeof INTAKE_CHOICES_FOREIGN)[number];

export const INTAKE_CHOICE_KEYS: readonly IntakeChoice[] = [...new Set<IntakeChoice>([...INTAKE_CHOICES_KO, ...INTAKE_CHOICES_FOREIGN])];

/** 고르면 글을 더 적는 보기: 지인 소개(소개한 분), 대행사(이름), 기타(직접 입력) */
export const INTAKE_NOTE_CHOICES: readonly IntakeChoice[] = ['referral', 'agency', 'etc'];

export const INTAKE_MESSENGERS = ['whatsapp', 'wechat', 'line', 'kakao', 'instagram', 'other'] as const;
export type IntakeMessenger = (typeof INTAKE_MESSENGERS)[number];

/** 이 언어의 화면이 보여 주는 보기 */
export function intakeChoicesFor(locale: string): readonly IntakeChoice[] {
  return locale === 'ko' ? INTAKE_CHOICES_KO : INTAKE_CHOICES_FOREIGN;
}

/** 접수 양식 화면의 짧은 주소(접수대 QR). 미들웨어가 기기 언어의 /{locale}/checkin 으로 보낸다 */
export const CHECKIN_SHARE_PATH = '/checkin';

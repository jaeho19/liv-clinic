/**
 * 유입 통계 「빠른 입력」의 규칙 (화면과 분리한 순수 함수).
 *
 * - 내국인인지 외국인인지를 고른다. 에이전시는 외국인일 때만 묻는다(에이전시로 오는 손님은 외국인뿐이다).
 * - 에이전시가 적히면 유입 경로는 해외 대행사, 세부 채널은 에이전시 이름, 국내 해외 구분은 해외로 채운다.
 * - 에이전시가 없으면 손님이 본 곳을 누른 순서대로 남기고 맨 처음 누른 곳을 「처음 본 곳」으로 쓴다.
 * - 본 곳을 하나도 고르지 않았으면 「아직 못 물어봄」이나 「손님이 모름」을 골라야 저장된다(빈칸 저장 없음).
 */
import type { Database } from '@/types/supabase';
import type { PatientOrigin } from './taxonomy';
import { getSeenPlace, type PathStatus } from './seenPlaces';

type InflowLeadInsert = Database['public']['Tables']['inflow_leads']['Insert'];

export interface PathInput {
  agency: string | null;
  /** 본 곳 key, 누른 순서대로 */
  seen: string[];
  /** 본 곳을 고르지 않았을 때의 사유 */
  status: 'not_asked' | 'unknown' | null;
}

export interface PathFields {
  channel_category: string | null;
  channel_detail: string | null;
  touch_path: string[];
  touch_order_known: boolean;
  path_status: PathStatus;
}

export const PATH_REQUIRED_MESSAGE =
  '본 곳을 누르거나 「아직 못 물어봄」, 「손님이 모름」 가운데 하나를 골라야 저장됩니다.';

export const ORIGIN_REQUIRED_MESSAGE = '내국인인지 외국인인지 골라야 저장됩니다.';

function clean(v: string | null | undefined): string | null {
  const s = (v ?? '').trim();
  return s === '' ? null : s;
}

/** 경로 입력 → 저장할 열. 아무것도 고르지 않았으면 null(저장 불가). */
export function derivePathFields(input: PathInput): PathFields | null {
  const agency = clean(input.agency);
  if (agency) {
    return {
      channel_category: 'foreign_agency',
      channel_detail: agency,
      touch_path: [],
      touch_order_known: true,
      path_status: 'known',
    };
  }
  const seen = input.seen.filter((k, i, arr) => getSeenPlace(k) && arr.indexOf(k) === i);
  if (seen.length > 0) {
    const first = getSeenPlace(seen[0]);
    return {
      channel_category: first ? first.category : null,
      channel_detail: first ? first.detail : null,
      touch_path: seen,
      touch_order_known: true,
      path_status: 'known',
    };
  }
  if (input.status) {
    return {
      channel_category: null,
      channel_detail: null,
      touch_path: [],
      touch_order_known: true,
      path_status: input.status,
    };
  }
  return null;
}

const FOREIGN_CHANNELS = new Set(['wechat', 'whatsapp']);
const DOMESTIC_CHANNELS = new Set(['kakao', 'phone', 'naver', 'walk_in']);

/** 국내 해외 구분의 자동 값. certain = false 면 직원이 바꿀 수 있는 추정이다. */
export function deriveOrigin(
  channel: string,
  agency: string | null
): { origin: PatientOrigin | null; certain: boolean } {
  if (clean(agency)) return { origin: 'foreign', certain: true };
  if (FOREIGN_CHANNELS.has(channel)) return { origin: 'foreign', certain: true };
  if (DOMESTIC_CHANNELS.has(channel)) return { origin: 'domestic', certain: false };
  return { origin: null, certain: false };
}

/** 숫자가 9자리 이상이면 전화번호로 본다 */
export function looksLikePhone(text: string): boolean {
  return /^[\d\s+\-()]+$/.test(text) && text.replace(/\D/g, '').length >= 9;
}

export interface QuickEntryInput extends PathInput {
  contactDate: string;
  channel: string;
  /** 이름, 메신저 ID, 전화 가운데 아는 것 하나 */
  ident: string;
  /** null = 자동 값을 그대로 쓴다 */
  originOverride: PatientOrigin | null;
  tags: string[];
  manager: string | null;
}

export type QuickEntryResult =
  | { ok: true; payload: InflowLeadInsert }
  | { ok: false; message: string };

export function buildQuickLead(input: QuickEntryInput): QuickEntryResult {
  const origin = input.originOverride ?? deriveOrigin(input.channel, input.agency).origin;
  if (!origin) return { ok: false, message: ORIGIN_REQUIRED_MESSAGE };
  const path = derivePathFields(input);
  if (!path) return { ok: false, message: PATH_REQUIRED_MESSAGE };
  const ident = clean(input.ident);
  const phone = ident && looksLikePhone(ident) ? ident : null;
  return {
    ok: true,
    payload: {
      contact_date: input.contactDate,
      channel: input.channel,
      agency: clean(input.agency),
      is_returning: false,
      name: phone ? null : ident,
      phone,
      patient_origin: origin,
      treatment_tags: input.tags,
      manager: clean(input.manager),
      ...path,
    },
  };
}

export interface AgencyAutoFillFields {
  agency?: string | null;
  channel_category?: string | null;
  channel_detail?: string | null;
  patient_origin?: string | null;
  path_status?: string | null;
}

/**
 * 자세히 적는 창(수정 창 포함)에서 저장할 때도 같은 규칙을 쓴다.
 * 에이전시가 있고 유입 경로가 비어 있으면 해외 대행사로 채운다. 이미 적힌 값은 덮어쓰지 않는다.
 */
export function applyAgencyAutoFill<T extends AgencyAutoFillFields>(payload: T): T {
  const agency = clean(payload.agency);
  if (!agency || payload.channel_category) return payload;
  return {
    ...payload,
    channel_category: 'foreign_agency',
    channel_detail: clean(payload.channel_detail) ?? agency,
    patient_origin: payload.patient_origin ?? 'foreign',
    path_status: 'known',
  };
}

export interface PathAskFields {
  agency: string | null;
  channel_category: string | null;
  touch_path?: string[] | null;
  path_status?: string | null;
}

/** 목록에 「경로 묻기」를 붙일 문의: 경로를 알 길이 없고 손님이 모른다고 한 것도 아닌 것 */
export function needsPathAsk(l: PathAskFields): boolean {
  if (l.path_status === 'unknown') return false;
  if (clean(l.agency) || l.channel_category) return false;
  return !(l.touch_path && l.touch_path.length > 0);
}

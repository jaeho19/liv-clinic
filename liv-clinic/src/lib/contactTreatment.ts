/**
 * 상담 페이지 주소의 ?treatment= 값을 폼의 선택지로 바꾼다.
 * 구조화 데이터의 예약 주소(/contact?treatment=ulthera)는 시술 페이지 이름을 쓰고, 폼은 「lifting-ulthera」 꼴을 쓴다.
 * 선택지에 없는 시술(온다 · 스킨케어 · 힐로웨이브)은 비워 두고 손님이 고르게 한다.
 */
import type { TreatmentPageId } from './treatmentPages';

/** 상담 폼(contact/page.tsx)의 선택지와 /api/contact 의 이름표가 쓰는 값 */
const FORM_VALUES = [
  'lifting-ulthera', 'lifting-thermage', 'lifting-density', 'lifting-shurink', 'lifting-thread',
  'antiaging-botox', 'antiaging-filler', 'antiaging-skinbooster', 'laser', 'other',
] as const;
export type ContactTreatmentValue = (typeof FORM_VALUES)[number];

const BY_PAGE = new Map<string, ContactTreatmentValue>([
  ['ulthera', 'lifting-ulthera'],
  ['thermage', 'lifting-thermage'],
  ['density', 'lifting-density'],
  ['shurink', 'lifting-shurink'],
  ['thread', 'lifting-thread'],
  ['aptos', 'lifting-thread'],
  ['botox', 'antiaging-botox'],
  ['filler', 'antiaging-filler'],
  ['skinbooster', 'antiaging-skinbooster'],
  ['pigmentation', 'laser'],
  ['vascular', 'laser'],
  ['skintone', 'laser'],
  ['hair-removal', 'laser'],
] satisfies [TreatmentPageId, ContactTreatmentValue][]);

export function contactTreatmentValue(query: string | null): ContactTreatmentValue | undefined {
  if (!query) return undefined;
  return FORM_VALUES.find((value) => value === query) ?? BY_PAGE.get(query);
}

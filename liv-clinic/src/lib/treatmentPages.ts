/**
 * 시술 페이지 16개의 목록 — 구조화 데이터(병원 정보의 시술 목록)와 AI용 안내 파일(llms.txt · llms-full.txt)이 함께 쓴다.
 * 시술 페이지를 더하거나 없애면 여기만 고친다(순서는 메뉴 순서).
 *
 * 빌드 스크립트(scripts/compile-guides.mjs)도 불러온다 — next-intl 이나 seo.ts 를 import 하지 말 것.
 */
import { LASER_CATEGORIES, TREATMENTS } from './constants';

export type TreatmentCategory = 'lifting' | 'antiaging' | 'laser';

const { lifting, antiaging } = TREATMENTS;
const laserNameEn = (id: (typeof LASER_CATEGORIES)[number]['id']) => LASER_CATEGORIES.find((c) => c.id === id)!.nameEn;

export const TREATMENT_PAGES = [
  { category: 'lifting', id: 'ulthera', nameEn: lifting.ulthera.nameEn },
  { category: 'lifting', id: 'thermage', nameEn: lifting.thermage.nameEn },
  { category: 'lifting', id: 'density', nameEn: lifting.density.nameEn },
  { category: 'lifting', id: 'onda', nameEn: lifting.onda.nameEn },
  { category: 'lifting', id: 'shurink', nameEn: lifting.shurink.nameEn },
  { category: 'lifting', id: 'thread', nameEn: lifting.thread.nameEn },
  { category: 'lifting', id: 'aptos', nameEn: lifting.aptos.nameEn },
  { category: 'antiaging', id: 'botox', nameEn: antiaging.botox.nameEn },
  { category: 'antiaging', id: 'filler', nameEn: antiaging.filler.nameEn },
  { category: 'antiaging', id: 'skinbooster', nameEn: antiaging.skinbooster.nameEn },
  { category: 'antiaging', id: 'skincare', nameEn: antiaging.skincare.nameEn },
  { category: 'antiaging', id: 'hilowave', nameEn: 'HILO WAVE' },
  { category: 'laser', id: 'pigmentation', nameEn: laserNameEn('pigmentation') },
  { category: 'laser', id: 'vascular', nameEn: laserNameEn('vascular') },
  { category: 'laser', id: 'skintone', nameEn: laserNameEn('skintone') },
  { category: 'laser', id: 'hair-removal', nameEn: laserNameEn('hair-removal') },
] as const satisfies readonly { category: TreatmentCategory; id: string; nameEn: string }[];

export type TreatmentPage = (typeof TREATMENT_PAGES)[number];
export type TreatmentPageId = TreatmentPage['id'];
export type LaserPageId = Extract<TreatmentPage, { category: 'laser' }>['id'];

/** 언어를 뺀 경로. 예: /lifting/ulthera */
export const treatmentPath = (page: Pick<TreatmentPage, 'category' | 'id'>): string => `/${page.category}/${page.id}`;

/**
 * 그 언어의 시술 이름이 있는 번역 키. 외국어판의 힐로웨이브는 시술 이름 칸에 「What is HILO WAVE」 같은
 * 제목이 들어 있어 메뉴 이름을 쓴다.
 */
export function treatmentNameKey(page: Pick<TreatmentPage, 'category' | 'id'>, locale: string): string {
  if (page.id === 'hilowave' && locale !== 'ko') return 'nav.hilowave';
  return `treatments.${page.category}.${page.id}.name`;
}

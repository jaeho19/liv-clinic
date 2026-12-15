/**
 * 정식 가격표 페이지(/pricing) 전용 구조 데이터 (SSOT).
 *
 * 표시 문자열(시술명/기준/가격/카테고리명/안내문)은 i18n `pricingGuide` 네임스페이스에
 * 두고, 이 모듈은 카테고리·행 순서와 기존 시술 안내 경로를 정의한다.
 *
 * 주의: 기존 시술 상세 페이지가 사용하는 공용 데이터(`src/lib/pricing.ts`의 `PRICING`)와
 * 완전히 분리되어 있다. 이 페이지의 써마지 표에는 의도적으로 300샷·900샷을 포함하지 않는다.
 */

export interface PricingGuideCategory {
  /** i18n 카테고리 키 (`pricingGuide.categories.{id}`, `pricingGuide.rows.{id}.*`) */
  readonly id: string;
  /** i18n 행 키 (`pricingGuide.rows.{categoryId}.{rowId}.{name|basis|price}`) */
  readonly rows: readonly string[];
  /** 이 카테고리의 기존 시술 상세 경로 */
  readonly href: string;
  /** 별도 상세 페이지가 있는 행의 경로 */
  readonly rowHrefs?: Readonly<Record<string, string>>;
  /**
   * 행 → 가격 줄 key (채팅 AI 가격 줄 · 리브 CRM 공개 가격과 같은 key). 리브 CRM 이 승인해 올린 금액(crm_public_prices)이
   * 이 key 에 있고 코드 금액과 다르면 번역 문자열 대신 그 금액을 보여 준다(src/lib/prices/). 모든 행에 있어야 한다(테스트).
   */
  readonly priceKeys: Readonly<Record<string, string>>;
}

export const PRICING_GUIDE: readonly PricingGuideCategory[] = [
  {
    id: 'thread',
    rows: ['aptosNamica', 'aptosLight25', 'aptosLight50', 'silhouette', 'mint'],
    href: '/lifting/thread',
    rowHrefs: {
      aptosNamica: '/lifting/aptos',
      aptosLight25: '/lifting/aptos',
      aptosLight50: '/lifting/aptos',
    },
    priceKeys: {
      aptosNamica: 'thread.name.aptosNamica',
      aptosLight25: 'thread.name.aptosLight25',
      aptosLight50: 'thread.name.aptosLight50',
      silhouette: 'thread.name.silhouette',
      mint: 'thread.name.mint',
    },
  },
  {
    id: 'filler',
    rows: ['domestic', 'domesticPremium', 'imported'],
    href: '/antiaging/filler',
    priceKeys: {
      domestic: 'guide.filler.domestic',
      domesticPremium: 'guide.filler.domesticPremium',
      imported: 'guide.filler.imported',
    },
  },
  {
    id: 'thermage',
    rows: ['flx600', 'eye225'],
    href: '/lifting/thermage',
    priceKeys: { flx600: 'thermage.name.shot600', eye225: 'thermage.name.eyeTip225' },
  },
  {
    id: 'ulthera',
    // 샷 수별 정상가(2026-12-15 병원 확인). 번역의 옛 부위별 줄(upperFace …)은 남아 있지만 쓰지 않는다
    rows: ['shot100', 'shot400', 'shot600'],
    href: '/lifting/ulthera',
    priceKeys: {
      shot100: 'ulthera.name.shot100',
      shot400: 'ulthera.name.shot400',
      shot600: 'ulthera.name.shot600',
    },
  },
] as const;

/** 하단 공통 안내문 키 (`pricingGuide.notes.{key}`) */
export const PRICING_GUIDE_NOTE_KEYS = ['vat', 'perSession', 'individual'] as const;

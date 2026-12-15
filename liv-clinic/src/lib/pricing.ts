/**
 * 시술 가격 데이터
 *
 * 가격 문자열은 천 단위 콤마 포함 (예: '1,300,000').
 * suffix는 i18n에서 통화 기호/단위 접미사로 변환됩니다.
 * price가 null이면 '상담 후 결정'으로 표시됩니다.
 */

export type PriceSuffix = 'starting' | 'perPiece' | 'per100iu';

export type PriceRow = {
  /** i18n 키: pricing.labels.{treatmentId}.{rowKey} */
  rowKey: string;
  /** 숫자 문자열 (천 단위 콤마). null이면 '상담 후 결정' */
  price: string | null;
  /** 가격 단위 접미사 */
  suffix?: PriceSuffix;
};

export type PriceGroup = {
  /** i18n 키: pricing.labels.{treatmentId}.{groupKey} */
  groupKey: string;
  /** 보조 설명 (i18n 키). 예: 부위 설명 */
  subKey?: string;
  /**
   * 이 묶음의 이름·줄 이름을 다른 시술의 pricing.labels 에서 가져온다(예: 'filler').
   * 줄을 다른 표로 옮길 때 번역 키를 늘리지 않으려고 둔다.
   */
  labelFrom?: string;
  rows: PriceRow[];
};

export type TreatmentPricing = {
  id: string;
  groups: PriceGroup[];
};

export const PRICING: Record<string, TreatmentPricing> = {
  // ===== Lifting =====
  // 가격은 /pricing(pricingGuide.ts)의 공개값과 동일하게 유지한다.
  // 전부 null이라 시술 페이지에서 '상담 후 결정'만 나오던 것을 2026-09-03 정정.
  // 2026-12-15 병원 확인: 부위별 금액(상안면 78만 … 전안면+목 234만)은 예전에 다른 병원을 참고해 올린 값이고,
  // 정상가는 샷 수별이다 — 100샷당 49만 원(부가세 별도). 수가표의 정상가 줄(100 · 400 · 600샷)을 그대로 쓴다.
  ulthera: {
    id: 'ulthera',
    groups: [
      {
        groupKey: 'name',
        rows: [
          { rowKey: 'shot100', price: '490,000', suffix: 'starting' },
          { rowKey: 'shot400', price: '1,800,000', suffix: 'starting' },
          { rowKey: 'shot600', price: '2,500,000', suffix: 'starting' },
        ],
      },
    ],
  },

  thermage: {
    id: 'thermage',
    groups: [
      {
        groupKey: 'name',
        rows: [
          { rowKey: 'shot600', price: '2,400,000', suffix: 'starting' },
          { rowKey: 'eyeTip225', price: '1,000,000', suffix: 'starting' },
        ],
      },
    ],
  },

  shurink: {
    id: 'shurink',
    groups: [
      {
        groupKey: 'shurinkLaser',
        subKey: 'shurinkAreas',
        rows: [
          { rowKey: 'shot300', price: '200,000', suffix: 'starting' },
          { rowKey: 'shot600', price: '300,000', suffix: 'starting' },
          { rowKey: 'shot900', price: '400,000', suffix: 'starting' },
        ],
      },
      // '울쎄라 레이저' 300·600샷 줄은 2026-12-15 뺐다 — 울쎄라 가격은 울쎄라 페이지 표 한 곳에만 둔다
      // (수가표에는 300샷 줄이 없고 600샷은 금액이 달랐다).
    ],
  },

  density: {
    id: 'density',
    groups: [
      {
        groupKey: 'hiTip',
        rows: [
          { rowKey: 'shot300', price: '890,000', suffix: 'starting' },
          { rowKey: 'shot600', price: '1,500,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'alphaTip',
        rows: [
          { rowKey: 'shot300', price: '990,000', suffix: 'starting' },
          { rowKey: 'shot600', price: '1,800,000', suffix: 'starting' },
        ],
      },
    ],
  },

  // 이 표는 /pricing(pricingGuide.ts)과 같은 값을 써야 한다.
  // 과거 보톡스 행(제오민/앨러간/침샘)이 잘못 들어가 있었음 — 2026-09-03 정정.
  thread: {
    id: 'thread',
    groups: [
      {
        groupKey: 'name',
        rows: [
          // 압토스 NAMICA19 정상가 350만 원(2026-12-15 병원 확인 — 10월 포스터의 정가와 같다). 수가표에는 300만 원으로 들어 있다
          { rowKey: 'aptosNamica', price: '3,500,000', suffix: 'starting' },
          { rowKey: 'aptosLight25', price: '1,000,000', suffix: 'starting' },
          { rowKey: 'aptosLight50', price: '2,000,000', suffix: 'starting' },
          { rowKey: 'silhouette', price: '1,000,000', suffix: 'starting' },
          { rowKey: 'mint', price: '800,000', suffix: 'starting' },
        ],
      },
    ],
  },

  // ===== AntiAging =====
  botox: {
    id: 'botox',
    groups: [
      {
        groupKey: 'botoxContour',
        subKey: 'contourAreas',
        rows: [
          { rowKey: 'domestic', price: '60,000', suffix: 'starting' },
          { rowKey: 'domesticPremium', price: '110,000', suffix: 'starting' },
          { rowKey: 'xeomin', price: '160,000', suffix: 'starting' },
          { rowKey: 'allergan', price: '190,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'botoxBody',
        subKey: 'bodyAreas',
        rows: [
          { rowKey: 'domesticPremium', price: '220,000', suffix: 'starting' },
          { rowKey: 'xeomin', price: '320,000', suffix: 'starting' },
        ],
      },
    ],
  },

  filler: {
    id: 'filler',
    groups: [
      // 샤넬주사는 스킨부스터라 스킨부스터 표로 옮겼다(2026-12-15 병원 확인). 필러 금액은 가격 안내(pricingGuide)의 필러 줄을 쓴다.
      {
        groupKey: 'otherFillers',
        rows: [
          { rowKey: 'consultOnly', price: null },
        ],
      },
    ],
  },

  skinbooster: {
    id: 'skinbooster',
    groups: [
      {
        groupKey: 'hilowave',
        rows: [
          { rowKey: 'volume2cc', price: '500,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'juvelook',
        rows: [
          { rowKey: 'volume10cc', price: '270,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'elementWhitening',
        rows: [
          { rowKey: 'volume2cc', price: '240,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'stemcell',
        rows: [
          { rowKey: 'volume5cc', price: '270,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'melasma',
        rows: [
          { rowKey: 'volume4cc', price: '240,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'glow',
        rows: [
          { rowKey: 'volume2cc', price: '240,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'rejuranHbPlus',
        rows: [
          { rowKey: 'volume1cc', price: '200,000', suffix: 'starting' },
          { rowKey: 'volume2cc', price: '360,000', suffix: 'starting' },
          { rowKey: 'volume4cc', price: '700,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'eyeRejuran',
        rows: [
          { rowKey: 'volume1cc', price: '190,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'rejuran',
        rows: [
          { rowKey: 'volume2cc', price: '300,000', suffix: 'starting' },
          { rowKey: 'volume4cc', price: '460,000', suffix: 'starting' },
        ],
      },
      // 샤넬주사 — 이름은 pricing.labels.filler 의 것을 그대로 쓴다(필러 표에서 옮겨 옴)
      {
        groupKey: 'chanelInjection',
        labelFrom: 'filler',
        rows: [
          { rowKey: 'volume3cc', price: '300,000', suffix: 'starting' },
        ],
      },
    ],
  },

  // ===== Laser =====
  pigmentation: {
    id: 'pigmentation',
    groups: [
      {
        groupKey: 'dualToning',
        subKey: 'dualToningDesc',
        rows: [
          { rowKey: 'single', price: '150,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'potenza',
        rows: [
          { rowKey: 'pumpingTip', price: '200,000', suffix: 'starting' },
        ],
      },
      // 2026-10-20 문신 제거 탭 폐지 후 이 표로 옮김 — 반영구(눈썹·아이라인) 제거는 계속 한다
      {
        groupKey: 'semiPermanent',
        subKey: 'semiPermanentDesc',
        rows: [
          { rowKey: 'semiPermanentOnePart', price: '50,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'co2Laser',
        subKey: 'co2Desc',
        rows: [
          { rowKey: 'dia3mm', price: '10,000', suffix: 'starting' },
          { rowKey: 'dia5mm', price: '30,000', suffix: 'starting' },
          { rowKey: 'diaOver5mm', price: '50,000', suffix: 'starting' },
          { rowKey: 'faceFull', price: '500,000', suffix: 'starting' },
          { rowKey: 'neckFull', price: '500,000', suffix: 'starting' },
        ],
      },
    ],
  },

  vascular: {
    id: 'vascular',
    groups: [
      {
        groupKey: 'dualToning',
        subKey: 'dualToningDesc',
        rows: [
          { rowKey: 'single', price: '150,000', suffix: 'starting' },
        ],
      },
    ],
  },

  skintone: {
    id: 'skintone',
    groups: [
      {
        groupKey: 'dualToning',
        subKey: 'dualToningDesc',
        rows: [
          { rowKey: 'single', price: '150,000', suffix: 'starting' },
        ],
      },
    ],
  },

  // 2026-12-15 병원 확인: 제모 페이지에는 듀얼토닝(색소 레이저) 금액이 아니라 제모 금액을 올린다. 수가표의 1회 금액.
  hairRemoval: {
    id: 'hairRemoval',
    groups: [
      {
        groupKey: 'female',
        rows: [
          { rowKey: 'philtrum', price: '15,000', suffix: 'starting' },
          { rowKey: 'underarm', price: '30,000', suffix: 'starting' },
        ],
      },
      {
        groupKey: 'male',
        rows: [
          { rowKey: 'philtrum', price: '50,000', suffix: 'starting' },
          { rowKey: 'philtrumChin', price: '70,000', suffix: 'starting' },
        ],
      },
    ],
  },
};

/** 가격표 기준 연·월. 가격을 고칠 때 같이 고친다(가격 안내에 「○○○○년 ○월 기준」으로 나간다). */
export const PRICE_LIST_AS_OF = '2026-12';

/** 가격 안내(/pricing)의 전체 가격표에 올리는 순서. PRICING 의 키와 같아야 한다(테스트가 확인). */
export const PRICING_ORDER = [
  'ulthera', 'thermage', 'density', 'shurink', 'thread', 'botox', 'filler', 'skinbooster',
  'pigmentation', 'vascular', 'skintone', 'hairRemoval',
] as const;

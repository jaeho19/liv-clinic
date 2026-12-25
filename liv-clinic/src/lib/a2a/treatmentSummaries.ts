/**
 * A2A 안내 에이전트가 말하는 시술 설명 한두 문장.
 *
 * 홈페이지 시술 페이지의 설명을 요약한 것이다. 홈페이지 문장은 「되찾아 드립니다」 「오래 지속되는 효과를 제공합니다」처럼
 * 결과를 약속하는 말로 끝나는 것이 많아 그대로 옮기지 않고, 무엇으로 어디에 하는 시술인지만 남겼다.
 * 효과 보장 · 최상급 · 다른 시술과의 비교 · 금액은 적지 않는다. 고치면 병원 확인을 받는다.
 * 시간 · 마취 · 회복 · 주의사항은 여기 적지 않는다(treatmentFacts.ts 가 홈페이지 값을 읽는다).
 */
import type { TreatmentPageId } from '@/lib/treatmentPages';

export const TREATMENT_SUMMARIES: Record<TreatmentPageId, { ko: string; en: string }> = {
  ulthera: {
    ko: '초음파로 피부 속을 보면서 고강도 집속 초음파(HIFU) 에너지를 SMAS층까지 전달하는 리프팅 시술입니다. 콜라겐 재생을 유도할 목적으로 합니다.',
    en: 'A lifting treatment that delivers high-intensity focused ultrasound (HIFU) energy down to the SMAS layer under ultrasound imaging, with the aim of stimulating collagen regeneration.',
  },
  thermage: {
    ko: '고주파(RF) 에너지로 진피층에 열을 전달하는 시술입니다. 콜라겐의 수축과 재생을 유도할 목적으로 합니다.',
    en: 'A treatment that heats the dermis with radiofrequency (RF) energy, with the aim of stimulating collagen contraction and regeneration.',
  },
  density: {
    ko: '고주파(RF) 에너지를 진피층에 전달해 콜라겐을 자극하는 시술입니다.',
    en: 'A treatment that delivers radiofrequency (RF) energy to the dermis to stimulate collagen.',
  },
  onda: {
    ko: '2.45GHz 마이크로웨이브 에너지를 피하지방층과 진피층에 전달하는 시술입니다. 지방과 탄력 고민에 씁니다.',
    en: 'A treatment that delivers 2.45 GHz microwave energy to the subcutaneous fat layer and the dermis, used for concerns about fat and firmness.',
  },
  shurink: {
    ko: '고강도 집속 초음파(HIFU)를 쓰는 리프팅 시술입니다.',
    en: 'A lifting treatment that uses high-intensity focused ultrasound (HIFU).',
  },
  thread: {
    ko: '몸 안에서 녹는 실을 피부 아래에 넣어 처진 부위를 당겨 올리는 시술입니다.',
    en: 'A treatment that places absorbable threads under the skin to lift sagging areas.',
  },
  aptos: {
    ko: '조지아 APTOS의 리프팅 실을 쓰는 실리프팅 시술입니다.',
    en: 'A thread lift that uses APTOS lifting threads from Georgia.',
  },
  botox: {
    ko: '보툴리눔 톡신으로 근육의 움직임을 일시적으로 약하게 하는 시술입니다. 표정 주름과 턱 근육 등에 씁니다.',
    en: 'A treatment that temporarily weakens muscle movement with botulinum toxin, used for expression wrinkles, the jaw muscles and other areas.',
  },
  filler: {
    ko: '히알루론산 필러로 꺼진 부위를 채우고 윤곽을 다듬는 시술입니다.',
    en: 'A treatment that fills hollowed areas and adjusts contours with hyaluronic acid filler.',
  },
  skinbooster: {
    ko: '수분이나 재생 성분이 든 제품을 피부 진피층에 주입하는 시술입니다. 쓰는 제품은 피부 상태를 보고 정합니다.',
    en: 'A treatment that injects products with hydrating or regenerative ingredients into the dermis. The product is chosen after the skin has been examined.',
  },
  skincare: {
    ko: '피부관리사가 진행하는 피부 관리 프로그램입니다. 물톡스와 플라필 등이 있습니다.',
    en: 'A skin care program performed by estheticians, including Aqua Tox and Plafill.',
  },
  hilowave: {
    ko: '고분자와 저분자 히알루론산(Dual-HA)을 함께 쓰는 시술입니다. 피부 탄력과 밀도 고민에 씁니다.',
    en: 'A treatment that uses high- and low-molecular-weight hyaluronic acid (Dual-HA) together, used for concerns about skin firmness and density.',
  },
  pigmentation: {
    ko: '기미, 잡티, 주근깨 같은 색소를 레이저로 치료하는 시술입니다.',
    en: 'A laser treatment for pigmentation such as melasma, spots and freckles.',
  },
  vascular: {
    ko: '홍조와 확장된 혈관을 레이저로 치료하는 시술입니다.',
    en: 'A laser treatment for redness and dilated blood vessels.',
  },
  skintone: {
    ko: '모공, 피부톤, 피부결 고민에 레이저를 쓰는 시술입니다.',
    en: 'A laser treatment for concerns about pores, skin tone and skin texture.',
  },
  'hair-removal': {
    ko: '의료용 레이저를 모낭에 쏘아 털을 줄이는 시술입니다. 여러 번 나누어 받습니다.',
    en: 'A treatment that reduces hair by targeting hair follicles with a medical laser, carried out over several sessions.',
  },
};

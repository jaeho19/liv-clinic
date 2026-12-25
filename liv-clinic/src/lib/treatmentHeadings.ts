/**
 * 시술 페이지 제목(.font-heading)의 번역 키. 한국어는 고운바탕으로 나온다.
 * 홈 글꼴 파일에 없는 글자만 gowun-batang-treatment.woff2 에 따로 담아, 홈은 지금처럼 가벼운 파일 하나만 받는다.
 * 제목을 더하거나 바꾸면 scripts/subset-heading-font.py 를 다시 돌린다. 그 스크립트가 이 배열을 읽으므로 한 줄에 키 하나씩 적는다.
 */
export const TREATMENT_HEADING_KEYS = [
  'pricing.sectionTitle',
  'treatments.lifting.ulthera.detail.hero.title',
  'treatments.lifting.ulthera.detail.about.title',
  'treatments.lifting.ulthera.detail.transducers.title',
  'treatments.lifting.ulthera.detail.whyUlthera.title',
  'treatments.lifting.ulthera.ui.comparisonTitle',
  'treatments.lifting.ulthera.detail.livDifference.title',
  'treatments.lifting.ulthera.detail.journey.title',
  'treatments.lifting.ulthera.detail.treatmentInfo.title',
  'treatments.lifting.ulthera.detail.faq.title',
  'treatments.lifting.ulthera.detail.cta.title',
  'treatments.lifting.ulthera.detail.related.title',
  'treatments.laser.pigmentation.detail.categoryName',
] as const;

/** 번역 파일이 아니라 컴포넌트에 한국어로 적힌 제목(TreatmentSummary, RelatedColumns — 한국어에서만 나온다) */
export const TREATMENT_HEADING_LITERALS = '한눈에 보기 관련 칼럼';

// 원장님이 정하는 "어디까지 말할까" (스펙 2026-10-02 chat-ai-first-response §4.3).
// 2026-10-22 원장님 엑셀 반영 — 미리 채움본(LIV_AI응대_가격안내범위_미리채움_2026-10-22.xlsx): 10/20 대표원장님 회신으로
// 답이 나온 칸은 그 답, 답이 없던 칸은 "상담 후 결정"(사용자 결정). 엑셀이 바뀌면 이 파일과 facts.ts · priceRows.extra.ts 를 고친다.

/**
 * 금액을 말하지 않는 기본 가격 줄 — 금액이 출처마다 달라 원장님 확인이 필요한 줄(엑셀 시트 3의 주황 칸).
 * 이 줄은 AI에게 주지 않는다. 손님이 물으면 "상담 후에 정해진다"고 답한다(엑셀 시트 3 — 확인 전까지 "AI는 말하지 않음").
 * 원장님이 엑셀 시트 2에서 "금액은 직원이"로 정한 시술의 줄도 여기에 더한다.
 */
export const STAFF_ONLY_KEYS: ReadonlySet<string> = new Set([
  // 울쎄라피 프라임은 2026-12-15 에 샷 수별 정상가(100 · 400 · 600샷)로 바꿨다 — 부위별 줄(하안면 117만 원)이 없어져 여기서도 뺐다.
  // 100샷당 49만 원은 첫방문 체험가 표의 300샷 정가 147만 원과 맞는다.
  // 압토스 NAMICA 정상가 350만 원(2026-12-15 병원 확인, 10월 포스터의 정가와 같다). AI가 금액을 말해도 되는지는 원장님 엑셀 기준 그대로 둔다
  'thread.name.aptosNamica',
  // 표기를 수가표대로 '샤넬주사'로 고쳤다(2026-12-15). AI가 금액을 말해도 되는지는 원장님 엑셀 기준 그대로 둔다
  'skinbooster.chanelInjection.volume3cc',
  // 힐로웨이브 2cc 50만 원부터 — 소개 페이지도 정상가 50만 원으로 맞췄다(2026-12-15). AI가 금액을 말해도 되는지는 원장님 엑셀 기준 그대로 둔다
  'skinbooster.hilowave.volume2cc',
  // 제모 — 2026-12-15 에 듀얼토닝 줄 대신 수가표의 부위별 1회 금액을 올렸다. 원장님 엑셀에 없던 줄이라
  // AI는 금액을 말하지 않는다(엑셀에 답이 없는 줄은 "상담 후 결정" — 사용자 결정). 엑셀에서 정해지면 여기서 뺀다.
  'hairRemoval.female.philtrum',
  'hairRemoval.female.underarm',
  'hairRemoval.male.philtrum',
  'hairRemoval.male.philtrumChin',
]);

/**
 * 부가세를 어떻게 적는가 (엑셀 규칙 1).
 *   both     = 별도 금액 + (부가세 포함 금액)
 *   excluded = 별도 금액만
 *   included = 포함 금액만
 */
export type VatDisplay = 'both' | 'excluded' | 'included';
export const VAT_DISPLAY: VatDisplay = 'both';

/** AI가 쓴 글에 나와도 되는 퍼센트 (검사 C-3) — 직접 예약 5% */
export const ALLOWED_PERCENTS: ReadonlySet<string> = new Set(['5']);

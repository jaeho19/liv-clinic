// /pricing(가격 안내) 표의 금액 서식 — 번역 문자열(pricingGuide.rows.*.price)과 같은 꼴을 금액에서 만든다.
// 리브 CRM 이 승인해 올린 금액이 코드 금액과 다를 때만 쓴다(그 밖에는 번역 문자열 그대로).
// 모든 언어 · 모든 행의 코드 금액으로 지금 번역 문자열이 그대로 나오는지 테스트한다(src/lib/prices/__tests__).

const full = (amount: number) => amount.toLocaleString('en-US');

/** 만 원 단위로 떨어지면 '117', 아니면 null */
function manUnits(amount: number): string | null {
  return amount >= 10_000 && amount % 10_000 === 0 ? full(amount / 10_000) : null;
}

/** 가격 안내 표의 한 칸: ko `117만원~` · ja `117万ウォン～` · zh `117万韩元~` · zh-TW `117萬韓元～` · 그 밖 `KRW 1,170,000~` */
export function formatGuidePrice(locale: string, amount: number): string {
  const man = manUnits(amount);
  switch (locale) {
    case 'ko':
      return man ? `${man}만원~` : `${full(amount)}원~`;
    case 'ja':
      return man ? `${man}万ウォン～` : `${full(amount)}ウォン～`;
    case 'zh':
      return man ? `${man}万韩元~` : `${full(amount)}韩元~`;
    case 'zh-TW':
      return man ? `${man}萬韓元～` : `${full(amount)}韓元～`;
    default:
      return `KRW ${full(amount)}~`;
  }
}

/** 시술 페이지 가격표(PriceTable)의 숫자 부분 — pricing.ts 의 가격 문자열과 같은 꼴('1,300,000'). 단위는 번역의 suffix 가 붙인다 */
export function formatTablePrice(amount: number): string {
  return full(amount);
}

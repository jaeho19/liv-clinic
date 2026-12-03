'use client';

// 리브 CRM 이 승인해 올린 금액 가운데 코드 금액과 다른 줄(key → 금액)을 화면 구성 요소에 내려 준다.
// [locale]/layout 이 서버에서 읽어 넣는다(src/lib/prices/crmPrices.server.ts). 비어 있으면 모든 줄이 코드 금액이다.
import { createContext, useContext, type ReactNode } from 'react';
import type { PriceAmounts } from '@/lib/prices/amounts';

const EMPTY: PriceAmounts = Object.freeze({});
const PriceAmountsContext = createContext<PriceAmounts>(EMPTY);

export function PriceAmountsProvider({ amounts, children }: { amounts: PriceAmounts; children: ReactNode }) {
  return <PriceAmountsContext.Provider value={amounts}>{children}</PriceAmountsContext.Provider>;
}

/** key → CRM 금액(코드 금액과 다른 줄만) */
export function usePriceAmounts(): PriceAmounts {
  return useContext(PriceAmountsContext);
}

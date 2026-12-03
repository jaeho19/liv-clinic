import { NextResponse } from 'next/server';
import { PRICE_CATALOG_VERSION, priceCatalogRows } from '@/lib/prices/catalog';

// 홈페이지 가격 목록 — 리브 CRM 이 가격 줄마다 수가표 품목을 짝지을 때 읽는다(리브 CRM 12번 묶음, 약속: 리브 CRM 저장소 docs/crm-inbox.md).
// 공개 정보뿐이다(홈페이지 · 포스터에 나온 가격 줄의 key · 한국어 이름 · 코드 금액 · 유효 기간). 빌드 때 한 번 만든다 — 코드 금액은 배포 때만 바뀐다.
// CRM 이 승인해 올린 금액은 이 목록에 섞지 않는다(그건 crm_public_prices 에 있다).
export const dynamic = 'force-static';

export function GET() {
  return NextResponse.json(
    { version: PRICE_CATALOG_VERSION, generatedAt: new Date().toISOString(), rows: priceCatalogRows() },
    { headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=300' } },
  );
}

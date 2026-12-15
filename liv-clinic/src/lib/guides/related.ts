/** 클라이언트 안전 — 작은 색인(제목·상태·관련 시술 경로)만 읽는다. 본문은 포함하지 않는다. */
import { GUIDE_INDEX } from './guides.index.generated';
import { COLUMN_LOCALE, type GuideIndexEntry } from './types';

/**
 * 시술 페이지(로케일 접두 없는 경로, 예: '/lifting/ulthera')에 이을 한국어 칼럼.
 * 공개된 글 가운데 머리말의 `treatment`가 그 경로이거나 `also`에 그 경로가 든 글.
 */
export function relatedColumns(path: string, index: readonly GuideIndexEntry[] = GUIDE_INDEX): GuideIndexEntry[] {
  return index.filter(
    (g) => g.locale === COLUMN_LOCALE && g.status === 'published' && (g.treatment === path || (g.also ?? []).includes(path)),
  );
}

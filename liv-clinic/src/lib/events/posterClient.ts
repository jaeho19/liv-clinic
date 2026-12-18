import { applyAudience, type PosterPriceInput } from './posterPrices';

// 관리자 이벤트 화면에서 쓰는 포스터 읽기 (스펙 2026-12-18 chat-ai-staff-feedback §11) — 브라우저에서 돈다.
// 그림 한 장씩 읽기 주소(/api/admin/events/{id}/price-rows/from-poster)를 불러 한 표로 합친다.
// 한 장에 두 번 읽어 3~8초가 걸리므로 한 번에 세 장씩 부른다(서버 함수 한도 60초 안에 한 장씩 끝난다).

/** 한 이벤트에서 읽는 그림 수 — 가격표가 아닌 사진이 많은 이벤트에서 호출이 끝없이 늘지 않게 */
export const POSTER_IMAGE_MAX = 12;
const CONCURRENCY = 3;

export interface PosterSkippedLine {
  label: string;
  detail: string;
}

export interface PosterReadSummary {
  /** 읽어 온 줄 — 그림 순서대로, 다른 그림에 또 나온 줄은 한 번만 */
  rows: PosterPriceInput[];
  /** 두 번 읽은 결과가 달라 넣지 않은 줄 */
  skipped: PosterSkippedLine[];
  readImages: number;
  failedImages: number;
  /** 한도를 넘어 읽지 않은 그림 수 */
  ignoredImages: number;
  /** 부가세 포함이라고 적힌 그림이 있다 — 가격 줄은 부가세 별도라 자동으로 저장하지 않는다 */
  vatIncluded: boolean;
  /** 대상이 정해진 이벤트로 읽혔으면 그 대상(「수험생」) — 조건을 직원이 확인한 뒤 저장한다 */
  audience: string | null;
}

/** 읽을 그림 — 한국어 대표 포스터와 갤러리 그림(가격 줄의 이름은 한국어 포스터에서 읽는다) */
export function posterImageUrls(e: { poster_image?: string | null; gallery_images?: readonly string[] | null }): string[] {
  const urls = [e.poster_image, ...(e.gallery_images ?? [])].filter((u): u is string => typeof u === 'string' && u.length > 0);
  return [...new Set(urls)];
}

/**
 * 이벤트를 저장할 때 포스터를 자동으로 읽을 것인가.
 * 가격 줄이 비어 있고, 그림이 있고, 새 이벤트이거나 이번에 그림이 바뀌었을 때만 —
 * 직원이 넣어 둔 줄을 덮어쓰지 않고, 오래된 이벤트를 다른 일로 저장했을 때 옛 포스터의 금액이 저절로 들어가지도 않는다.
 */
export function shouldAutoReadPosters(a: { isNew: boolean; rowCount: number; urls: readonly string[]; initialUrls: readonly string[] }): boolean {
  if (a.rowCount > 0 || a.urls.length === 0) return false;
  return a.isNew || JSON.stringify(a.urls) !== JSON.stringify(a.initialUrls);
}

interface ReadOk {
  ok: true;
  rows: PosterPriceInput[];
  skipped: PosterSkippedLine[];
  vat: string;
  audience?: string | null;
}

/**
 * 읽은 줄을 직원 확인 없이 바로 저장해도 되는가.
 * 부가세 포함으로 적힌 포스터(가격 줄은 부가세 별도다)와 대상이 정해진 이벤트(수험생 등 — 조건이 맞는지 봐야 한다)는 표에만 불러온다.
 */
export function canAutoSavePosterRows(summary: PosterReadSummary): boolean {
  return summary.rows.length > 0 && !summary.vatIncluded && !summary.audience;
}

const dedupeKey = (r: PosterPriceInput): string => `${r.labelKo.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\s+/g, '').toLowerCase()}|${r.amount}`;

/** 그림들을 읽어 한 표로 합친다. 던지지 않는다 — 읽지 못한 그림은 failedImages 로 센다. */
export async function readPostersForEvent(eventId: string, urls: readonly string[], fetchImpl: typeof fetch = fetch): Promise<PosterReadSummary> {
  const targets = urls.slice(0, POSTER_IMAGE_MAX);
  const results: Array<ReadOk | null> = new Array(targets.length).fill(null);
  const readOne = async (index: number): Promise<void> => {
    try {
      const res = await fetchImpl(`/api/admin/events/${eventId}/price-rows/from-poster`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: targets[index] }),
      });
      const body = (await res.json().catch(() => null)) as ReadOk | { ok: false } | null;
      if (res.ok && body && body.ok) results[index] = body;
    } catch {
      // 읽지 못한 그림 — 아래에서 센다
    }
  };
  for (let at = 0; at < targets.length; at += CONCURRENCY) {
    await Promise.all(targets.slice(at, at + CONCURRENCY).map((_, i) => readOne(at + i)));
  }

  const seen = new Set<string>();
  const rows: PosterPriceInput[] = [];
  const skipped: PosterSkippedLine[] = [];
  let vatIncluded = false;
  let audience: string | null = null;
  for (const r of results) {
    if (!r) continue;
    if (r.vat === 'included') vatIncluded = true;
    if (!audience && typeof r.audience === 'string' && r.audience.trim()) audience = r.audience.trim();
    skipped.push(...(r.skipped ?? []));
    for (const row of r.rows ?? []) {
      const key = dedupeKey(row);
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }
  }
  return {
    // 대상이 정해진 이벤트라고 적힌 그림이 한 장이라도 있으면 그 이벤트의 모든 줄에 조건을 단다
    rows: applyAudience(rows, audience),
    skipped,
    readImages: targets.length,
    failedImages: results.filter((r) => r === null).length,
    ignoredImages: urls.length - targets.length,
    vatIncluded,
    audience,
  };
}

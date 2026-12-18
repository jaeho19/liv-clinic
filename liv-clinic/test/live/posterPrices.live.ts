// 포스터 읽기 실물 시험 — 운영에 쓰는 모듈(readPosterPrices)로 실제 포스터를 읽혀, 손으로 옮긴 자료 파일과 견준다.
// 실제 OpenAI 를 부른다(그림 한 장에 두 번, 약 1~2센트). 운영 DB에는 닿지 않는다. POSTER_LIVE_SEED 가 없으면 건너뛴다.
//
// 실행 (liv-clinic 폴더에서):
//   POSTER_LIVE_SEED=scripts/_db/data/event-prices-2026-12.json \
//   POSTER_LIVE_IMAGES="<그림 주소 1>,<그림 주소 2>,…" NODE_TLS_REJECT_UNAUTHORIZED=0 \
//     npx vitest run --config vitest.live.config.ts test/live/posterPrices.live.ts
//
// 자료 파일에 audience(대상이 정해진 이벤트면 그 대상, 아니면 null)와 compareLabels(이름까지 견줄지)를 적을 수 있다.
// 12월 프로모션 밖의 포스터는 test/live/poster-expected/ 에 눈으로 옮긴 기대값이 있다(수험생이벤트 · 스킨 프로그램).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { readPosterPrices } from '@/lib/events/posterPrices.server';

function loadEnvLocal(): void {
  let raw = '';
  try {
    raw = readFileSync(path.join(process.cwd(), '.env.local'), 'utf8');
  } catch {
    return;
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = /^(OPENAI_[A-Z0-9_]+|NEXT_PUBLIC_SUPABASE_URL)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

it.skipIf(!process.env.POSTER_LIVE_SEED)('포스터에서 읽은 가격 줄이 손으로 옮긴 자료와 같다', async () => {
  loadEnvLocal();
  const seed = JSON.parse(readFileSync(path.resolve(process.cwd(), process.env.POSTER_LIVE_SEED!), 'utf8')) as {
    rows: Array<{ labelKo: string; amount: number; benefitStack: string }>;
    audience?: string | null;
    compareLabels?: boolean;
  };
  const urls = (process.env.POSTER_LIVE_IMAGES ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  expect(urls.length, 'POSTER_LIVE_IMAGES 가 비어 있다').toBeGreaterThan(0);

  const results = await Promise.all(urls.map((u) => readPosterPrices(u)));
  const rows = results.flatMap((r) => (r.ok ? r.rows : []));
  const skipped = results.flatMap((r) => (r.ok ? r.skipped : []));
  results.forEach((r, i) => console.log(`그림 ${i + 1}: ${r.ok ? `${r.rows.length}줄 · 넣지 않은 줄 ${r.skipped.length} · 부가세 ${r.vat} · 대상 ${r.audience ?? '없음'}` : `실패 ${r.error}`}`));
  for (const s of skipped) console.log(`  넣지 않음: ${s.label} — ${s.detail}`);
  for (const r of rows) console.log(`  ${String(r.amount).padStart(9)} ${r.benefitStack.padEnd(3)} [${r.includes.join(',')}] ${r.labelKo}${r.noteKo ? ` (조건: ${r.noteKo})` : ''}`);

  const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
  expect(results.every((r) => r.ok)).toBe(true);
  expect(sorted(rows.map((r) => r.amount))).toEqual(sorted(seed.rows.map((r) => r.amount)));
  expect(rows.filter((r) => r.benefitStack === 'ask')).toHaveLength(seed.rows.filter((r) => r.benefitStack === 'ask').length);
  expect(skipped).toEqual([]);
  // 대상이 정해진 이벤트인지 — 12월 프로모션처럼 누구나 받는 포스터에서 대상이 읽히면 안 된다
  expect(results.map((r) => (r.ok ? r.audience : 'failed'))).toEqual(urls.map(() => seed.audience ?? null));
  if (seed.audience) expect(rows.every((r) => r.noteKo === `${seed.audience} 대상`)).toBe(true);
  if (seed.compareLabels) {
    const squash = (s: string) => s.replace(/\s+/g, '');
    expect(rows.map((r) => squash(r.labelKo))).toEqual(seed.rows.map((r) => squash(r.labelKo)));
  }
});

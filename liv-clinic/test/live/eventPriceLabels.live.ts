// 이벤트 가격 줄 씨앗 자료(scripts/_db/data/*.json)의 labels · notes 를 관리자 화면 저장과 같은 번역으로 채운다.
// 실제 OpenAI 를 부른다(40줄에 약 10센트). 운영 DB에는 닿지 않는다 — 파일만 고친다.
// EVENT_PRICE_SEED 가 없으면 건너뛴다(재생 시험을 돌릴 때 같이 돌지 않게).
//
// 실행 (liv-clinic 폴더에서):
//   EVENT_PRICE_SEED=scripts/_db/data/event-prices-2026-12.json NODE_TLS_REJECT_UNAUTHORIZED=0 \
//     npx vitest run --config vitest.live.config.ts test/live/eventPriceLabels.live.ts
// 이미 번역이 있는 줄은 건너뛴다. 다시 만들려면 EVENT_PRICE_SEED_FORCE=1.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { translatePriceRowLabels } from '@/lib/events/priceRowLabels.server';

interface SeedRow {
  labelKo: string;
  noteKo: string | null;
  labels: Record<string, string>;
  notes: Record<string, string>;
}

function loadEnvLocal(): void {
  let raw = '';
  try {
    raw = readFileSync(path.join(process.cwd(), '.env.local'), 'utf8');
  } catch {
    return;
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = /^(OPENAI_[A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

it.skipIf(!process.env.EVENT_PRICE_SEED)('이벤트 가격 줄 씨앗 자료의 외국어 이름을 채운다', async () => {
  loadEnvLocal();
  expect(process.env.OPENAI_API_KEY, 'OPENAI_API_KEY 가 없다 (.env.local)').toBeTruthy();
  const file = path.resolve(process.cwd(), process.env.EVENT_PRICE_SEED!);
  const seed = JSON.parse(readFileSync(file, 'utf8')) as { rows: SeedRow[] };
  const force = process.env.EVENT_PRICE_SEED_FORCE === '1';
  const todo = seed.rows.filter((r) => force || Object.keys(r.labels ?? {}).length < 10);
  const translated = await translatePriceRowLabels(todo.map((r) => ({ labelKo: r.labelKo, noteKo: r.noteKo })));
  todo.forEach((row, i) => {
    // 다시 만들 때(FORCE)는 옛 번역을 남기지 않는다 — 검사에 걸려 빠진 언어가 옛 글자로 남으면 안 된다
    row.labels = force ? translated[i].labels : { ...row.labels, ...translated[i].labels };
    row.notes = force ? translated[i].notes : { ...row.notes, ...translated[i].notes };
  });
  writeFileSync(file, `${JSON.stringify(seed, null, 1)}\n`, 'utf8');
  const missing = seed.rows.map((r, i) => ({ i: i + 1, n: Object.keys(r.labels).length })).filter((x) => x.n < 10);
  console.log(`번역한 줄 ${todo.length} · 10개 언어가 다 찬 줄 ${seed.rows.length - missing.length}/${seed.rows.length}`);
  if (missing.length > 0) console.log('덜 찬 줄(번호:언어 수):', missing.map((x) => `${x.i}:${x.n}`).join(' '));
  expect(seed.rows.length).toBeGreaterThan(0);
});

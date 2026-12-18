import { NextRequest, NextResponse } from 'next/server';
import { resetEventPriceCache } from '@/lib/chat/ai/knowledge/eventRows.server';
import { translatePriceRowLabels } from '@/lib/events/priceRowLabels.server';
import { sanitizePriceRowInputs } from '@/lib/events/priceRows';
import { createAdminClient } from '@/lib/supabase-admin';
import { createServerClient } from '@/lib/supabase-server';
import type { Json } from '@/types/supabase';

// 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 chat-ai-staff-feedback §5.3).
//   GET  그 이벤트의 가격 줄
//   PUT  가격 줄 전체를 바꿔 저장한다 — 이름 · 조건이 바뀐 줄만 10개 언어로 옮긴다(번역 모델, 수 초 ~ 수십 초).
// 로그인한 직원만 쓴다. 저장한 줄은 채팅 AI 가 5분 안에 프로모션 가격 줄로 읽는다(이벤트가 발행되어 있고 기간 안일 때).

export const runtime = 'nodejs';
export const maxDuration = 60;

const COLUMNS = 'id, sort_order, label_ko, amount, unit, includes, benefit_stack, note_ko, labels, notes';

interface StoredRow {
  id: string;
  sort_order: number;
  label_ko: string;
  amount: number;
  unit: string;
  includes: string[];
  benefit_stack: string;
  note_ko: string | null;
  labels: Json;
  notes: Json;
}

const hasKeys = (v: Json): boolean => Boolean(v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0);

/** 화면에 돌려주는 꼴 */
const toClient = (r: StoredRow) => ({
  id: r.id,
  labelKo: r.label_ko,
  amount: Number(r.amount),
  unit: r.unit,
  benefitStack: r.benefit_stack,
  includes: r.includes ?? [],
  noteKo: r.note_ko,
  /** 손님 언어 이름이 준비됐는가 — 아니면 금액 줄이 한국어 이름으로 나간다 */
  translated: hasKeys(r.labels),
});

async function isSignedIn(): Promise<boolean> {
  const supabase = await createServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return Boolean(session);
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const admin = createAdminClient();
  const { data, error } = await admin.from('event_price_rows').select(COLUMNS).eq('event_id', id).order('sort_order', { ascending: true });
  if (error) {
    console.warn('[event price rows] read failed:', error.code ?? 'unknown');
    return NextResponse.json({ error: 'db_error' }, { status: 500 });
  }
  return NextResponse.json({ rows: ((data ?? []) as StoredRow[]).map(toClient) });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isSignedIn())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  const { rows, errors } = sanitizePriceRowInputs((body as { rows?: unknown } | null)?.rows);
  if (errors.length > 0) return NextResponse.json({ error: 'invalid_rows', errors }, { status: 400 });

  const admin = createAdminClient();
  const [eventRes, existingRes] = await Promise.all([
    admin.from('events').select('id').eq('id', id).maybeSingle(),
    admin.from('event_price_rows').select(COLUMNS).eq('event_id', id),
  ]);
  if (eventRes.error || existingRes.error) {
    console.warn('[event price rows] lookup failed:', (eventRes.error ?? existingRes.error)?.code ?? 'unknown');
    return NextResponse.json({ error: 'db_error' }, { status: 500 });
  }
  if (!eventRes.data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const existing = (existingRes.data ?? []) as StoredRow[];

  // 이름 · 조건이 그대로인 줄은 지난번 번역을 다시 쓴다
  const sourceKey = (labelKo: string, noteKo: string | null) => `${labelKo}\u0000${noteKo ?? ''}`;
  const known = new Map(existing.filter((r) => hasKeys(r.labels)).map((r) => [sourceKey(r.label_ko, r.note_ko), { labels: r.labels, notes: r.notes }]));
  const fresh = rows.filter((r) => !known.has(sourceKey(r.labelKo, r.noteKo)));
  const translated = await translatePriceRowLabels(fresh.map((r) => ({ labelKo: r.labelKo, noteKo: r.noteKo })));
  fresh.forEach((r, i) => known.set(sourceKey(r.labelKo, r.noteKo), { labels: translated[i].labels, notes: translated[i].notes }));

  let saved: StoredRow[] = [];
  if (rows.length > 0) {
    const { data, error } = await admin
      .from('event_price_rows')
      .insert(
        rows.map((r) => {
          const t = known.get(sourceKey(r.labelKo, r.noteKo));
          return {
            event_id: id,
            sort_order: r.sortOrder,
            label_ko: r.labelKo,
            amount: r.amount,
            unit: r.unit,
            includes: r.includes,
            benefit_stack: r.benefitStack,
            note_ko: r.noteKo,
            labels: (t?.labels ?? {}) as Json,
            notes: (t?.notes ?? {}) as Json,
          };
        })
      )
      .select(COLUMNS);
    if (error || !data) {
      console.warn('[event price rows] insert failed:', error?.code ?? 'unknown');
      return NextResponse.json({ error: 'db_error' }, { status: 500 });
    }
    saved = data as StoredRow[];
  }
  // 새 줄을 넣은 뒤에 옛 줄을 지운다 — 지우지 못하면 새 줄을 되돌려 줄이 겹치지 않게 한다
  if (existing.length > 0) {
    const { error } = await admin
      .from('event_price_rows')
      .delete()
      .in(
        'id',
        existing.map((r) => r.id)
      );
    if (error) {
      console.warn('[event price rows] delete of old rows failed:', error.code ?? 'unknown');
      if (saved.length > 0) {
        await admin
          .from('event_price_rows')
          .delete()
          .in(
            'id',
            saved.map((r) => r.id)
          );
      }
      return NextResponse.json({ error: 'db_error' }, { status: 500 });
    }
  }
  resetEventPriceCache();
  const out = saved.sort((a, b) => a.sort_order - b.sort_order).map(toClient);
  return NextResponse.json({ rows: out, untranslated: out.filter((r) => !r.translated).length });
}

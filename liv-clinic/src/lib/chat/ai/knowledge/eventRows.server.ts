import 'server-only';
import type { ChatAdminClient } from '@/lib/chat/db';
import { buildEventPriceData, EMPTY_EVENT_PRICE_DATA, type EventPriceData } from './eventRows';

// 관리자 이벤트 화면에서 넣은 가격 줄(event_price_rows, 054)을 읽는다 (스펙 2026-12-18 §5.2).
// 대화마다 읽지 않는다 — 모듈 메모리에 5분 담아 둔다(리브 CRM 금액과 같은 방식). 직원이 저장하면 5분 안에 AI가 쓴다.
// 읽지 못하면(054 적용 전, 네트워크 오류) 로그만 남기고 마지막으로 읽은 자료(처음이면 빈 자료 = 코드의 프로모션 줄)를 쓴다. 던지지 않는다.

const TTL_MS = 5 * 60_000;
const ROW_LIMIT = 2000;
const ROW_COLUMNS = 'id, event_id, sort_order, label_ko, amount, unit, includes, benefit_stack, note_ko, labels, notes';
const EVENT_COLUMNS = 'id, slug, start_date, end_date, is_published';

export interface EventPriceRecords {
  events: unknown[];
  rows: unknown[];
}

/** 가격 줄 전체와 그 줄이 달린 이벤트를 읽는다. 오류면 던진다 */
export async function readEventPriceRecords(client: ChatAdminClient): Promise<EventPriceRecords> {
  const rowsRes = await client.from('event_price_rows').select(ROW_COLUMNS).order('sort_order', { ascending: true }).limit(ROW_LIMIT);
  if (rowsRes.error) throw new Error(`event_price_rows: ${rowsRes.error.code ?? ''} ${rowsRes.error.message ?? ''}`.trim());
  const rows = (rowsRes.data ?? []) as Array<{ event_id?: unknown }>;
  const eventIds = [...new Set(rows.map((r) => r.event_id).filter((id): id is string => typeof id === 'string'))];
  if (eventIds.length === 0) return { events: [], rows: [] };
  const eventsRes = await client.from('events').select(EVENT_COLUMNS).in('id', eventIds).eq('is_published', true);
  if (eventsRes.error) throw new Error(`events: ${eventsRes.error.code ?? ''} ${eventsRes.error.message ?? ''}`.trim());
  return { events: (eventsRes.data ?? []) as unknown[], rows };
}

let cache: { at: number; data: EventPriceData } | null = null;

/** 채팅 AI 의 이벤트 가격 줄 — 5분마다 한 번 읽는다. 던지지 않는다 */
export async function loadEventPriceData(read: () => Promise<EventPriceRecords>, nowMs: number = Date.now()): Promise<EventPriceData> {
  if (cache && nowMs - cache.at < TTL_MS) return cache.data;
  let data: EventPriceData;
  try {
    const records = await read();
    data = buildEventPriceData(records.events, records.rows);
  } catch (e) {
    console.warn('[event prices] read failed — using the last known rows:', e instanceof Error ? e.message : String(e));
    data = cache?.data ?? EMPTY_EVENT_PRICE_DATA;
  }
  cache = { at: nowMs, data };
  return data;
}

/** 관리자 화면에서 가격 줄을 저장한 직후 · 시험에서 — 담아 둔 자료를 비운다 (같은 서버 인스턴스만 바로 바뀐다. 다른 인스턴스는 5분 안에) */
export function resetEventPriceCache(): void {
  cache = null;
}

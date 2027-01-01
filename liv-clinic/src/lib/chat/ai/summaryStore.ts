// AI 응대 요약을 대화에 남겨 두는 꼴 (2027-01, chat_sessions.ai_summaries — 059). 순수 함수, 서버 · 브라우저 공용.
// 요약은 대화가 10분 멈출 때마다 Slack 방에 1개 올라간다(aiSummary.ts). 같은 내용을 여기에 남겨
// 관리자 화면에서도 — 메신저로 넘어온 손님과 앞에서 무슨 이야기를 했는지 — 볼 수 있게 한다.

/** 대화 하나에 남겨 두는 요약 수 — 오래된 것부터 버린다 */
export const STORED_SUMMARY_MAX = 20;
const TEXT_MAX = 400;
const NOTES_MAX = 12;

export interface StoredAiSummary {
  /** 요약한 구간의 마지막 글 시각 */
  at: string;
  /** 요약한 구간의 첫 글 시각 */
  from: string;
  /** 그 구간의 손님 글 수 */
  visitorMessages: number;
  /** AI가 쓴 요약 — 손님이 물은 것 · 답한 것 · 직원이 할 일(없으면 ''). 요약에 실패한 구간에는 없다 */
  asked?: string;
  answered?: string;
  todo?: string;
  /** 요약에 실패한 구간: AI 차례별 요지 */
  notes?: string[];
}

const text = (v: unknown): string => (typeof v === 'string' ? Array.from(v.trim()).slice(0, TEXT_MAX).join('') : '');
const isIso = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v));

/** DB에서 읽은 값 한 개를 요약으로 — 꼴이 맞지 않으면 null */
function toStored(v: unknown): StoredAiSummary | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (!isIso(o.at)) return null;
  const base = {
    at: o.at,
    from: isIso(o.from) ? o.from : o.at,
    visitorMessages: typeof o.visitorMessages === 'number' && Number.isFinite(o.visitorMessages) ? Math.max(0, Math.floor(o.visitorMessages)) : 0,
  };
  const asked = text(o.asked);
  const answered = text(o.answered);
  if (asked && answered) return { ...base, asked, answered, todo: text(o.todo) };
  const notes = (Array.isArray(o.notes) ? o.notes : []).map(text).filter(Boolean).slice(0, NOTES_MAX);
  return notes.length > 0 ? { ...base, notes } : null;
}

/** DB에서 읽은 ai_summaries → 요약 목록(시간 순). 목록이 아니거나 꼴이 틀린 항목은 버린다 — 칸이 없던 대화는 []. */
export function readStoredSummaries(value: unknown): StoredAiSummary[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(toStored)
    .filter((s): s is StoredAiSummary => s !== null)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * 새 요약을 보탠 목록. 같은 구간(at 이 같다)의 요약이 이미 있으면 바꿔 넣고, 최근 20개만 남긴다.
 * 내용이 없는 요약(요약도 요지도 없다)은 보태지 않는다.
 */
export function appendStoredSummary(existing: unknown, entry: StoredAiSummary): StoredAiSummary[] {
  const current = readStoredSummaries(existing);
  const next = toStored(entry);
  if (!next) return current;
  return [...current.filter((s) => s.at !== next.at), next].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-STORED_SUMMARY_MAX);
}

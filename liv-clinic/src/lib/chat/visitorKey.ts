// 손님 브라우저에 두는 식별값 (스펙 2026-12-18 chat-ai-staff-feedback §4.2) — 브라우저 · 서버 공용, I/O 는 넘겨받은 저장소로만.
// 언어를 바꾸거나 30일이 지나 새 대화가 만들어져도 같은 손님의 이전 상담을 잇는 데 쓴다(chat_sessions.visitor_key).
// 무작위 UUID 이고 개인정보가 아니다. 화면에 보이지 않으며, 저장소를 쓸 수 없으면 없는 채로 대화가 시작된다.

export const VISITOR_KEY_STORAGE = 'liv-chat-visitor-v1';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isVisitorKeyShape(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

interface KeyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 저장된 식별값을 읽고, 없으면 만들어 저장한다. 저장소를 쓸 수 없거나 만든 값이 UUID 꼴이 아니면 undefined. */
export function readOrCreateVisitorKey(storage: KeyStorage | null | undefined, create: () => string): string | undefined {
  if (!storage) return undefined;
  try {
    const existing = storage.getItem(VISITOR_KEY_STORAGE);
    if (isVisitorKeyShape(existing)) return existing;
    const made = create();
    if (!isVisitorKeyShape(made)) return undefined;
    storage.setItem(VISITOR_KEY_STORAGE, made);
    return made;
  } catch {
    return undefined;
  }
}

/** 브라우저의 무작위 UUID — randomUUID 가 없는 옛 브라우저는 getRandomValues 로 만든다. 그것도 없으면 '' */
export function browserUuid(): string {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (!c || typeof c.getRandomValues !== 'function') return '';
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

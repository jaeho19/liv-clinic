import { describe, it, expect } from 'vitest';
import { readOrCreateVisitorKey, VISITOR_KEY_STORAGE } from '../visitorKey';
import { newSessionInsertAttempts } from '../visitorHistory';

// 다시 온 손님 잇기 — 브라우저에 두는 식별값과 대화 만들기 (스펙 2026-12-18 §4.2)

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e';
const storageOf = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
};

describe('readOrCreateVisitorKey', () => {
  it('없으면 새로 만들어 저장하고, 있으면 그 값을 쓴다', () => {
    const storage = storageOf();
    expect(readOrCreateVisitorKey(storage, () => KEY)).toBe(KEY);
    expect(storage.data[VISITOR_KEY_STORAGE]).toBe(KEY);
    expect(readOrCreateVisitorKey(storage, () => 'ffffffff-ffff-4fff-8fff-ffffffffffff')).toBe(KEY);
  });

  it('저장된 값이 UUID 꼴이 아니면 새로 만든다', () => {
    const storage = storageOf({ [VISITOR_KEY_STORAGE]: 'hello' });
    expect(readOrCreateVisitorKey(storage, () => KEY)).toBe(KEY);
    expect(storage.data[VISITOR_KEY_STORAGE]).toBe(KEY);
  });

  it('저장소를 쓸 수 없으면(사생활 보호 모드 등) undefined — 대화는 식별값 없이 시작된다', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {},
    };
    expect(readOrCreateVisitorKey(broken, () => KEY)).toBeUndefined();
    expect(readOrCreateVisitorKey(null, () => KEY)).toBeUndefined();
    expect(readOrCreateVisitorKey(storageOf(), () => 'not-a-uuid')).toBeUndefined();
  });
});

describe('newSessionInsertAttempts — 새 칸이 없는 DB에서도 대화는 시작된다', () => {
  const base = { visitor_locale: 'en', visitor_name: 'Emma', visitor_email: null, ip_hash: 'h', user_agent: 'ua' };
  const consent = { ad_consent: true, ad_consent_at: '2026-12-18T07:21:00.000Z' };

  it('다 넣어 보고 → 식별값(054)을 빼고 → 광고 동의(049)도 뺀다', () => {
    expect(newSessionInsertAttempts(base, consent, KEY, null)).toEqual([
      { ...base, ...consent, visitor_key: KEY },
      { ...base, ...consent },
      base,
    ]);
  });

  it('같은 브라우저의 이전 대화에 남은 연락처를 옮겨 온다 — 이번에 적은 이메일이 있으면 그것이 먼저', () => {
    const inherited = { email: 'old@example.com', messengerChannel: 'wechat', messengerHandle: 'emma_0328' };
    const attempts = newSessionInsertAttempts(base, {}, KEY, inherited);
    const [first, second] = attempts;
    // 광고 동의를 묻지 않았으면 시도는 둘이다: 식별값까지 → 식별값 없이
    expect(attempts).toHaveLength(2);
    expect(first).toEqual({
      ...base,
      visitor_email: 'old@example.com',
      visitor_messenger_channel: 'wechat',
      visitor_messenger_handle: 'emma_0328',
      visitor_key: KEY,
    });
    // 식별값 칸이 없으면 이전 대화를 찾을 수도 없었다 — 그래도 옮겨 온 연락처는 그대로 둔다
    expect(second).toEqual({ ...first, visitor_key: undefined });
    const typed = newSessionInsertAttempts({ ...base, visitor_email: 'new@example.com' }, {}, KEY, inherited);
    expect(typed[0].visitor_email).toBe('new@example.com');
  });

  it('식별값도 광고 동의도 없으면 한 번만 넣는다', () => {
    expect(newSessionInsertAttempts(base, {}, null, null)).toEqual([base]);
    expect(newSessionInsertAttempts(base, consent, 'bad-key', null)).toEqual([{ ...base, ...consent }, base]);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/chat/ai/openai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/chat/ai/openai')>()),
  callChatAi: vi.fn(),
}));

import { callChatAi, type AiMessage } from '@/lib/chat/ai/openai';
import { LABEL_CHUNK_SIZE, translatePriceRowLabels } from '../priceRowLabels.server';

// 이벤트 가격 줄의 이름 · 조건을 10개 언어로 (스펙 2026-12-18 §5.3). 모델이 틀리게 옮긴 언어는 버린다.

const callAi = vi.mocked(callChatAi);
const LOCALES = ['en', 'ja', 'zh', 'zh-TW', 'vi', 'th', 'ru', 'fr', 'mn', 'ar'];
const all = (text: string) => Object.fromEntries(LOCALES.map((l) => [l, `${text} [${l}]`]));
const reply = (items: unknown[]) => ({
  ok: true as const,
  content: JSON.stringify({ items }),
  latencyMs: 900,
  usage: { promptTokens: 1, cachedTokens: 0, completionTokens: 1 },
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.OPENAI_API_KEY = 'test-key';
});

describe('translatePriceRowLabels', () => {
  it('줄마다 이름과 조건의 번역을 돌려준다 — 번호(i)로 짝짓는다', async () => {
    callAi.mockResolvedValue(
      reply([
        { i: 1, label: all('Wrinkle Botox 3 areas'), note: all('German product') },
        { i: 0, label: all('Ultherapy Prime 300 shots + ONDA Lifting 20kJ'), note: null },
      ])
    );
    const out = await translatePriceRowLabels([
      { labelKo: '울쎄라피 프라임 300샷 + 온다리프팅 20kj', noteKo: null },
      { labelKo: '주름보톡스 3부위', noteKo: '독일산' },
    ]);
    expect(out).toHaveLength(2);
    expect(out[0].labels.en).toBe('Ultherapy Prime 300 shots + ONDA Lifting 20kJ [en]');
    expect(out[0].notes).toEqual({});
    expect(out[1].labels.ar).toBe('Wrinkle Botox 3 areas [ar]');
    expect(out[1].notes.ja).toBe('German product [ja]');
    expect(Object.keys(out[1].labels).sort()).toEqual([...LOCALES].sort());
  });

  it('모델에는 한국어 이름 목록과 "숫자를 그대로 두라"는 규칙을 준다. 출력 한도를 넉넉히 준다', async () => {
    callAi.mockResolvedValue(reply([{ i: 0, label: all('Wrinkle Botox 3 areas'), note: null }]));
    await translatePriceRowLabels([{ labelKo: '주름보톡스 3부위', noteKo: null }]);
    const [messages, , options] = callAi.mock.calls[0] as [AiMessage[], unknown, { maxOutputTokens?: number; timeoutMs?: number }];
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain('Keep every number');
    expect(messages[0].content).toContain('울쎄라피 프라임 | Ultherapy Prime');
    expect(JSON.parse(messages[1].content)).toEqual({ items: [{ i: 0, label: '주름보톡스 3부위', note: null }] });
    expect(options.maxOutputTokens).toBeGreaterThanOrEqual(4000);
    expect(options.timeoutMs).toBeGreaterThanOrEqual(30_000);
  });

  it('이름 앞의 [분류]는 직원용이다 — 떼고 옮긴다(손님에게는 구성만 보인다). (한정특가)는 구성의 일부라 그대로 옮긴다', async () => {
    callAi.mockResolvedValue(reply([{ i: 0, label: all('Rejuran Healer 2cc + LDM care 6 min'), note: null }, { i: 1, label: all('(Limited offer) Body ONDA 100kJ'), note: null }]));
    const out = await translatePriceRowLabels([
      { labelKo: '[속건조 탈출 프로젝트] 리쥬란힐러 2cc + LDM 6분', noteKo: null },
      { labelKo: '(한정특가) 바디온다 100kj', noteKo: null },
    ]);
    const sent = JSON.parse((callAi.mock.calls[0][0] as AiMessage[])[1].content) as { items: Array<{ label: string }> };
    expect(sent.items.map((it) => it.label)).toEqual(['리쥬란힐러 2cc + LDM 6분', '(한정특가) 바디온다 100kj']);
    expect(out[0].labels.en).toBe('Rejuran Healer 2cc + LDM care 6 min [en]');
    expect(out[1].labels.en).toBe('(Limited offer) Body ONDA 100kJ [en]');
  });

  it('숫자가 달라졌거나 금액 · 과장 표현이 든 언어는 버린다 — 그 언어만 빠진다', async () => {
    const label = { ...all('Ultherapy Prime 300 shots'), ja: 'ウルセラピープライム 200ショット', fr: 'Ultherapy Prime 300 tirs, meilleur prix garanti 100%', zh: '' };
    callAi.mockResolvedValue(reply([{ i: 0, label, note: null }]));
    const [row] = await translatePriceRowLabels([{ labelKo: '울쎄라피 프라임 300샷', noteKo: null }]);
    expect(row.labels.en).toBe('Ultherapy Prime 300 shots [en]');
    expect('ja' in row.labels).toBe(false);
    expect('fr' in row.labels).toBe(false);
    expect('zh' in row.labels).toBe(false);
  });

  it('여러 줄은 묶음으로 나눠 부른다. 한 묶음이 실패해도 다른 묶음은 받는다', async () => {
    const rows = Array.from({ length: LABEL_CHUNK_SIZE + 2 }, (_, i) => ({ labelKo: `시술 ${i + 1}회`, noteKo: null }));
    callAi.mockImplementation(async (messages) => {
      const items = (JSON.parse((messages as AiMessage[])[1].content) as { items: Array<{ i: number; label: string }> }).items;
      if (items.length === 2) return { ok: false as const, error: 'timeout' as const, latencyMs: 30_000 };
      return reply(items.map((it) => ({ i: it.i, label: all(`Treatment ${it.label.match(/\d+/)![0]} session`), note: null })));
    });
    const out = await translatePriceRowLabels(rows);
    expect(callAi).toHaveBeenCalledTimes(2);
    expect(out).toHaveLength(rows.length);
    expect(out[0].labels.en).toBe('Treatment 1 session [en]');
    expect(out[LABEL_CHUNK_SIZE].labels).toEqual({});
  });

  it('키가 없거나 줄이 없으면 부르지 않는다. JSON 이 아니어도 던지지 않는다', async () => {
    expect(await translatePriceRowLabels([])).toEqual([]);
    delete process.env.OPENAI_API_KEY;
    expect(await translatePriceRowLabels([{ labelKo: '주름보톡스 3부위', noteKo: null }])).toEqual([{ labels: {}, notes: {} }]);
    expect(callAi).not.toHaveBeenCalled();
    process.env.OPENAI_API_KEY = 'test-key';
    callAi.mockResolvedValue({ ...reply([]), content: 'not json' });
    expect(await translatePriceRowLabels([{ labelKo: '주름보톡스 3부위', noteKo: null }])).toEqual([{ labels: {}, notes: {} }]);
  });
});

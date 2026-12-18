import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/chat/ai/openai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/chat/ai/openai')>()),
  callChatAi: vi.fn(),
}));

import { callChatAi } from '@/lib/chat/ai/openai';
import { isReadablePosterUrl, readPosterPrices } from '../posterPrices.server';

// 포스터 한 장을 모델에 두 번 읽혀 같은 줄만 받는다 (스펙 2026-12-18 §11)

const callAi = vi.mocked(callChatAi);
const URL_OK = 'https://proj.supabase.co/storage/v1/object/public/events/2026-12-promotion/a.webp';
const R = (label: string, text: string, krw: number, extra: Record<string, unknown> = {}) => ({
  section: '속건조 탈출 프로젝트',
  label,
  variant: null,
  amount_text: text,
  amount_krw: krw,
  addon: false,
  parent: null,
  ...extra,
});
const reply = (rows: unknown[], vat = 'excluded', audience: string | null = null) => ({
  ok: true as const,
  content: JSON.stringify({ rows, vat, audience }),
  latencyMs: 5000,
  usage: { promptTokens: 1, cachedTokens: 0, completionTokens: 1 },
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co';
});

describe('isReadablePosterUrl — 우리 저장소의 공개 그림만 읽는다', () => {
  it('이벤트 저장소의 공개 주소만 받는다', () => {
    expect(isReadablePosterUrl(URL_OK)).toBe(true);
    for (const bad of [
      'https://evil.example.com/storage/v1/object/public/events/a.webp',
      'https://proj.supabase.co/storage/v1/object/sign/events/a.webp',
      'https://proj.supabase.co.evil.com/storage/v1/object/public/events/a.webp',
      'http://proj.supabase.co/storage/v1/object/public/events/a.webp',
      '',
      null,
    ]) {
      expect(isReadablePosterUrl(bad), String(bad)).toBe(false);
    }
  });
});

describe('readPosterPrices', () => {
  it('같은 그림을 두 번 읽혀(함께) 양쪽에 있는 줄을 저장할 꼴로 돌려준다', async () => {
    const rows = [R('리쥬란힐러 2cc + LDM 6분 + 수분팩', '19만 9천원', 199000), R('쥬베룩볼륨 1병 + LDM 6분 + LED', '100만원', 1000000, { variant: '2병' })];
    callAi.mockResolvedValue(reply(rows));
    const out = await readPosterPrices(URL_OK);
    expect(callAi).toHaveBeenCalledTimes(2);
    expect(out).toEqual({
      ok: true,
      vat: 'excluded',
      audience: null,
      rows: [
        { labelKo: '[속건조 탈출 프로젝트] 리쥬란힐러 2cc + LDM 6분 + 수분팩', amount: 199000, unit: 'fixed', benefitStack: 'yes', includes: ['skinbooster.rejuran.'], noteKo: null },
        { labelKo: '[속건조 탈출 프로젝트] 쥬베룩볼륨 2병 + LDM 6분 + LED', amount: 1000000, unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: null },
      ],
      skipped: [],
    });
  });

  it('모델에는 그림 주소를 주고 JSON 으로 받는다', async () => {
    callAi.mockResolvedValue(reply([]));
    await readPosterPrices(URL_OK);
    const [messages, , options] = callAi.mock.calls[0] as unknown as [Array<{ role: string; content: unknown }>, unknown, { maxOutputTokens?: number; timeoutMs?: number }];
    expect(messages[0].role).toBe('system');
    expect(String(messages[0].content)).toContain('amount_text');
    expect(String(messages[0].content)).toContain('"detail"');
    expect(String(messages[0].content)).toContain('"audience"');
    expect(messages[1].content).toEqual([{ type: 'image_url', image_url: { url: URL_OK, detail: 'high' } }]);
    expect(options.maxOutputTokens).toBeGreaterThanOrEqual(4000);
  });

  it('두 번 읽은 결과가 다른 줄 · 금액 글자와 숫자가 어긋난 줄은 넣지 않고 skipped 로 알린다', async () => {
    callAi
      .mockResolvedValueOnce(reply([R('리쥬란힐러 2cc', '19만 9천원', 199000), R('주름보톡스 3부위', '15만원', 150000), R('틀린 숫자', '35만원', 3500000)]))
      .mockResolvedValueOnce(reply([R('리쥬란힐러 2cc', '19만 9천원', 199000), R('주름보톡스 3부위', '16만원', 160000)]));
    const out = await readPosterPrices(URL_OK);
    if (!out.ok) throw new Error('expected ok');
    expect(out.rows.map((r) => r.labelKo)).toEqual(['[속건조 탈출 프로젝트] 리쥬란힐러 2cc']);
    expect(out.skipped).toEqual([
      { label: '주름보톡스 3부위', detail: '두 번 읽은 금액이 다릅니다: 150,000원 / 160,000원' },
      { label: '틀린 숫자', detail: '금액을 다시 읽은 값이 다릅니다 (35만원)' },
    ]);
  });

  it('대상이 정해진 이벤트로 읽히면(두 번 가운데 한 번이라도) 대상을 알리고, 줄마다 조건 · 5% 직원 확인을 넣는다', async () => {
    const rows = [R('주름보톡스', '1만 5천원', 15000, { section: null })];
    callAi.mockResolvedValueOnce(reply(rows, 'excluded', '수험생')).mockResolvedValueOnce(reply(rows, 'excluded', null));
    const out = await readPosterPrices(URL_OK);
    expect(out).toMatchObject({ ok: true, audience: '수험생', rows: [{ labelKo: '주름보톡스', amount: 15000, benefitStack: 'ask', noteKo: '수험생 대상' }] });
  });

  it('이름과 구성이 따로 적힌 프로그램은 `이름 (횟수): 구성`으로 돌려준다', async () => {
    const program = R('홍조 주사피부염 프로그램', '70만원', 700000, { section: null, variant: '5회', detail: '자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링' });
    callAi.mockResolvedValueOnce(reply([program])).mockResolvedValueOnce(reply([{ ...program, detail: '자가세안 + 레이저 (클라리티Ⅱ 3가지 모드) + LED + 모델링' }]));
    const out = await readPosterPrices(URL_OK);
    if (!out.ok) throw new Error('expected ok');
    expect(out.rows.map((r) => r.labelKo)).toEqual(['홍조 주사피부염 프로그램 (5회): 자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링']);
    expect(out.skipped).toEqual([]);
  });

  it('포스터에 부가세 포함이라고 적혀 있으면 그대로 알린다 — 넣을지는 호출한 쪽이 정한다', async () => {
    callAi.mockResolvedValue(reply([R('리쥬란힐러 2cc', '19만 9천원', 199000)], 'included'));
    expect(await readPosterPrices(URL_OK)).toMatchObject({ ok: true, vat: 'included' });
  });

  it('우리 저장소의 그림이 아니면 모델을 부르지 않는다. 한 번이라도 읽지 못하면 실패로 돌려준다(던지지 않는다)', async () => {
    expect(await readPosterPrices('https://evil.example.com/a.png')).toEqual({ ok: false, error: 'bad_url' });
    expect(callAi).not.toHaveBeenCalled();
    callAi.mockResolvedValueOnce(reply([])).mockResolvedValueOnce({ ok: false, error: 'timeout', latencyMs: 30000 });
    expect(await readPosterPrices(URL_OK)).toEqual({ ok: false, error: 'read_failed' });
    callAi.mockResolvedValue({ ...reply([]), content: 'not json' });
    expect(await readPosterPrices(URL_OK)).toEqual({ ok: false, error: 'read_failed' });
    delete process.env.OPENAI_API_KEY;
    expect(await readPosterPrices(URL_OK)).toEqual({ ok: false, error: 'no_api_key' });
  });
});

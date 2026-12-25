import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config as middlewareConfig } from '@/middleware';
import { GET as cardGET } from '@/app/.well-known/agent-card.json/route';
import { OPTIONS, POST } from '@/app/a2a/route';
import { resetA2aRateLimit } from '../server';

const CARD_URL = 'https://liv-clinic.net/.well-known/agent-card.json';
const headers = { 'content-type': 'application/json', 'a2a-version': '1.0' };

type Rpc = { jsonrpc: string; id: unknown; result?: { message?: { messageId: string; contextId?: string; role: string; parts: { text?: string; data?: Record<string, unknown>; mediaType?: string }[] } }; error?: { code: number; message: string } };

const raw = (body: string, extra: Record<string, string> = {}) => POST(new Request('https://liv-clinic.net/a2a', { method: 'POST', headers: { ...headers, ...extra }, body }));
const rpc = async (method: string, params: unknown, extra?: Record<string, string>) => {
  const res = await raw(JSON.stringify({ jsonrpc: '2.0', id: 7, method, params }), extra);
  return { status: res.status, headers: res.headers, body: (await res.json()) as Rpc };
};
const message = (...parts: unknown[]) => ({ message: { messageId: 'm-1', role: 'ROLE_USER', parts } });

let logged: unknown[][];
beforeEach(() => {
  logged = [];
  resetA2aRateLimit();
  for (const level of ['error', 'warn', 'info', 'log'] as const) vi.spyOn(console, level).mockImplementation((...args) => void logged.push(args));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Agent Card', () => {
  const get = (extra: Record<string, string> = {}) => cardGET(new Request(CARD_URL, { headers: extra }));

  it('A2A v1.0 필수 항목이 모두 있다', async () => {
    const res = get();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');
    const card = await res.json();
    for (const key of ['name', 'description', 'version', 'supportedInterfaces', 'capabilities', 'defaultInputModes', 'defaultOutputModes', 'skills']) expect(card, key).toHaveProperty(key);
    expect(card.supportedInterfaces).toEqual([{ url: 'https://liv-clinic.net/a2a', protocolBinding: 'JSONRPC', protocolVersion: '1.0' }]);
    expect(card.skills.map((s: { id: string }) => s.id)).toEqual(['clinic-info', 'treatment-info', 'consultation-request']);
    for (const skill of card.skills) {
      for (const key of ['name', 'description']) expect(skill[key].length, `${skill.id} ${key}`).toBeGreaterThan(5);
      expect(skill.tags.length).toBeGreaterThan(0);
      expect(skill.examples.length).toBeGreaterThan(1);
    }
    // 접수 기능이 없다는 것을 카드에서부터 알린다
    expect(card.skills[2].description).toMatch(/does not submit/i);
  });

  it('max-age 와 ETag 가 있고, 같은 ETag 로 물으면 304', async () => {
    const res = get();
    expect(res.headers.get('cache-control')).toMatch(/max-age=\d+/);
    const etag = res.headers.get('etag')!;
    expect(etag).toMatch(/^"[\w-]+"$/);
    for (const value of [etag, `W/${etag}`, `"other", ${etag}`, '*']) {
      const again = get({ 'if-none-match': value });
      expect(again.status, value).toBe(304);
      expect(again.headers.get('etag')).toBe(etag);
      expect(await again.text()).toBe('');
    }
    expect(get({ 'if-none-match': '"other"' }).status).toBe(200);
  });
});

describe('POST /a2a', () => {
  it('질문에 작업(Task) 없이 메시지로 바로 답한다', async () => {
    const { status, headers: h, body } = await rpc('SendMessage', { message: { messageId: 'm-1', contextId: 'ctx-9', role: 'ROLE_USER', parts: [{ text: '진료시간 알려줘' }] } });
    expect(status).toBe(200);
    expect(h.get('cache-control')).toBe('no-store');
    expect(body).toMatchObject({ jsonrpc: '2.0', id: 7 });
    const reply = body.result!.message!;
    expect(reply).toMatchObject({ role: 'ROLE_AGENT', contextId: 'ctx-9' });
    expect(reply.parts[0]).toMatchObject({ mediaType: 'text/plain' });
    expect(reply.parts[0].text).toContain('10:00~19:00');
    expect(reply.parts[1]).toMatchObject({ mediaType: 'application/json', data: { answers: [{ skill: 'clinic-info' }] } });
  });

  it('구조화된 입력을 받는다', async () => {
    const { body } = await rpc('SendMessage', message({ data: { skill: 'treatment-info', treatment: 'ulthera', language: 'en' } }));
    expect(body.result!.message!.parts[0].text).toContain('Ultherapy Prime');
  });

  it('받을 수 있는 형식을 정해 오면 그 형식으로만 답한다', async () => {
    const { body } = await rpc('SendMessage', { ...message({ text: '주차' }), configuration: { acceptedOutputModes: ['application/json'] } });
    expect(body.result!.message!.parts.map((p) => p.mediaType)).toEqual(['application/json']);
  });

  it('보낸 이름과 연락처를 로그에도 답에도 남기지 않는다', async () => {
    const { body } = await rpc('SendMessage', message({ text: '김리브 010-1234-5678 울쎄라 상담 예약이요' }, { data: { name: '김리브', phone: '010-1234-5678' } }));
    expect(JSON.stringify(body)).toContain('접수되지 않았습니다');
    expect(JSON.stringify(body)).not.toMatch(/김리브|1234/);
    await raw('{"name":김리브,"phone":"010-1234-5678"');
    await rpc('SendMessage', { message: { messageId: '김리브', taskId: '010-1234-5678', referenceTaskIds: ['010-1234-5678'], role: 'ROLE_USER', parts: [{ text: '김리브' }] } });
    await rpc('SendMessage', { message: { messageId: 'm', referenceTaskIds: ['010-1234-5678'], role: 'ROLE_USER', parts: [{ text: '김리브' }] } });
    expect(logged).toEqual([]);
  });

  it.each<[string, () => Promise<Response>, number]>([
    ['깨진 JSON', () => raw('{oops'), -32700],
    ['JSON-RPC 가 아닌 글', () => raw('{"hello":1}'), -32600],
    ['여러 요청 묶음', () => raw('[{"jsonrpc":"2.0","id":1,"method":"SendMessage"}]'), -32600],
    ['null', () => raw('null'), -32600],
    ['없는 기능', () => raw('{"jsonrpc":"2.0","id":7,"method":"DeleteEverything","params":{}}'), -32601],
    ['내용 없는 메시지', () => raw(JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'SendMessage', params: message() })), -32602],
    ['메시지 없음', () => raw('{"jsonrpc":"2.0","id":7,"method":"SendMessage","params":{}}'), -32602],
    ['parts 가 배열이 아님', () => raw('{"jsonrpc":"2.0","id":7,"method":"SendMessage","params":{"message":{"messageId":"m","role":"ROLE_USER","parts":"x"}}}'), -32602],
    ['없는 작업 조회', () => raw('{"jsonrpc":"2.0","id":7,"method":"GetTask","params":{"id":"nope"}}'), -32001],
    ['스트리밍', () => raw(JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'SendStreamingMessage', params: message({ text: '안녕' }) })), -32004],
    ['그림 파일', () => raw(JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'SendMessage', params: message({ url: 'https://example.com/a.png', mediaType: 'image/png' }) })), -32005],
    ['JSON 이 아닌 형식', () => raw('x', { 'content-type': 'text/plain' }), -32005],
    ['옛 버전', () => raw('{"jsonrpc":"2.0","id":7,"method":"message/send","params":{}}', { 'a2a-version': '0.3' }), -32009],
    ['버전 없음(명세상 0.3)', () => raw('{"jsonrpc":"2.0","id":7,"method":"SendMessage","params":{}}', { 'a2a-version': '' }), -32009],
  ])('%s → 정해진 오류 코드', async (_name, send, code) => {
    const res = await send();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Rpc;
    expect(body).toMatchObject({ jsonrpc: '2.0', error: { code } });
    expect(body.error!.message.length).toBeGreaterThan(0);
  });

  it('버전을 주소로 보내도 받는다(명세 3.6.1)', async () => {
    const res = await POST(new Request('https://liv-clinic.net/a2a?A2A-Version=1.0', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: message({ text: '주차' }) }) }));
    expect((await res.json()).result).toBeTruthy();
  });

  it('너무 큰 요청은 413', async () => {
    const res = await raw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: message({ text: '가'.repeat(20_000) }) }));
    expect(res.status).toBe(413);
  });

  it('한 곳에서 1분에 60번을 넘으면 429, 다른 곳은 그대로', async () => {
    const from = (ip: string) => rpc('SendMessage', message({ text: '주차' }), { 'x-nf-client-connection-ip': ip });
    for (let i = 0; i < 60; i++) expect((await from('203.0.113.1')).status).toBe(200);
    const blocked = await from('203.0.113.1');
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await from('203.0.113.2')).status).toBe(200);
  });

  it('브라우저에서 도는 에이전트도 쓸 수 있다(CORS)', async () => {
    const res = OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('a2a-version');
  });
});

describe('긴급 정지와 주소', () => {
  it('A2A_AGENT=off 면 카드와 접점이 모두 404', async () => {
    vi.stubEnv('A2A_AGENT', 'off');
    expect(cardGET(new Request(CARD_URL)).status).toBe(404);
    expect((await rpc('SendMessage', message({ text: '주차' })).catch(() => ({ status: 404 }))).status).toBe(404);
  });

  it('/a2a 만 언어 라우팅에서 빠지고 나머지 주소는 그대로다', () => {
    const matches = (path: string) => unstable_doesMiddlewareMatch({ config: middlewareConfig, url: `https://liv-clinic.net${path}` });
    expect(matches('/a2a')).toBe(false);
    expect(matches('/.well-known/agent-card.json')).toBe(false);
    for (const path of ['/', '/ko', '/ko/a2a', '/a2ab', '/about', '/staff', '/admin', '/ko/contact']) expect(matches(path), path).toBe(true);
  });
});

/**
 * /a2a — A2A v1.0 JSON-RPC 접점. 공식 SDK(@a2a-js/sdk)로 요청을 검사하고 작업(Task) 없이 메시지로 바로 답한다.
 *
 * 받은 글은 저장하지 않고 로그에도 남기지 않는다. 그래서 요청마다 처리기를 새로 만들고, 오류는 종류만 적는다.
 */
import { randomUUID } from 'node:crypto';
import { Message, type Part } from '@a2a-js/sdk';
import { A2A_ERROR_CODE, ContentTypeNotSupportedError, RequestMalformedError } from '@a2a-js/sdk/errors';
import { AgentEvent, DefaultRequestHandler, InMemoryTaskStore, JsonRpcTransportHandler, ServerCallContext, validateVersion, type AgentExecutor } from '@a2a-js/sdk/server';
import { answerMessage } from './answers';
import { AGENT_CARD } from './card';
import { readRequest } from './intent';

/** 긴급 정지: A2A_AGENT=off 로 두고 다시 배포하면 카드와 /a2a 가 404 가 된다 */
export const isA2aEnabled = (): boolean => process.env.A2A_AGENT !== 'off';

const VERSION_HEADER = 'A2A-Version';
/** 명세 3.6.2 — 버전을 적지 않은 요청은 0.3 으로 본다 */
const UNSTATED_VERSION = '0.3';
const MAX_BODY_BYTES = 16 * 1024;

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, A2A-Version, A2A-Extensions',
  'Access-Control-Max-Age': '86400',
} as const;

// ─── 요청 횟수 제한 ─────────────────────────────────
// 서버 인스턴스마다 따로 센다(대략의 방어). 주소는 메모리에서 세기만 하고 어디에도 적지 않는다.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
const MAX_TRACKED = 5_000;
const hits = new Map<string, { count: number; resetAt: number }>();

export function resetA2aRateLimit(): void {
  hits.clear();
}

/** 한도를 넘었으면 기다릴 초, 아니면 0 */
function retryAfterSeconds(ip: string, now: number): number {
  const hit = hits.get(ip);
  if (!hit || hit.resetAt <= now) {
    if (hits.size >= MAX_TRACKED) {
      for (const [key, value] of hits) if (value.resetAt <= now) hits.delete(key);
      if (hits.size >= MAX_TRACKED) hits.clear();
    }
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return 0;
  }
  hit.count += 1;
  return hit.count > MAX_PER_WINDOW ? Math.ceil((hit.resetAt - now) / 1000) : 0;
}

const clientIp = (headers: Headers): string =>
  headers.get('x-nf-client-connection-ip') ?? headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';

// ─── 답변 ─────────────────────────────────────────
type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

function replyParts(parts: readonly Part[], acceptedModes: readonly string[]): Json[] {
  const texts = parts.flatMap((part) => (part.content?.$case === 'text' ? [part.content.value] : []));
  const data = parts.flatMap((part) => (part.content?.$case === 'data' ? [part.content.value] : []));
  const answer = answerMessage(readRequest(texts, data));
  const all = [
    { text: answer.text, mediaType: 'text/plain' },
    { data: answer.data, mediaType: 'application/json' },
  ];
  const accepted = all.filter((part) => acceptedModes.includes(part.mediaType));
  return accepted.length ? accepted : all;
}

const executor: AgentExecutor = {
  async execute(context, bus) {
    const parts = replyParts(context.userMessage.parts, context.request.configuration?.acceptedOutputModes ?? []);
    bus.publish(AgentEvent.message(Message.fromJSON({ messageId: randomUUID(), role: 'ROLE_AGENT', contextId: context.contextId, parts })));
    bus.finished();
  },
  // 작업을 만들지 않으므로 취소할 것도 없다
  async cancelTask() {},
};

function json(body: unknown, init: ResponseInit = {}): Response {
  return Response.json(body, { ...init, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...init.headers } });
}

const rpcError = (code: number, message: string, id: unknown = null, init?: ResponseInit) => json({ jsonrpc: '2.0', id, error: { code, message } }, init);

/** SDK 오류는 명세의 번호와 설명으로 바꾼다. 우리 쪽 오류는 내용을 밖으로 보내지 않고 종류만 적는다 */
function failure(error: unknown, id: unknown): Response {
  const mapped = JsonRpcTransportHandler.mapToJSONRPCError(error);
  if (mapped.code !== A2A_ERROR_CODE.INTERNAL_ERROR) return json({ jsonrpc: '2.0', id, error: mapped });
  console.error('[a2a] failed:', error instanceof Error ? error.name : 'unknown');
  return rpcError(A2A_ERROR_CODE.INTERNAL_ERROR, 'Internal error', id);
}

/** 글(text)과 데이터(data)만 받는다. 빈 parts 와 파일(raw · url)은 SDK 가 막지 않아 여기서 거른다 */
function checkMessage(params: unknown): void {
  const message = isObject(params) ? params.message : undefined;
  if (!isObject(message) || !Array.isArray(message.parts) || message.parts.length === 0 || !message.parts.every(isObject)) {
    throw new RequestMalformedError('params.message.parts must contain at least one part.');
  }
  if (message.parts.some((part) => 'raw' in part || 'url' in part)) throw new ContentTypeNotSupportedError('Only text and data parts are supported.');
  // 작업을 만들지 않으므로 참고할 작업도 없다. SDK 가 받은 값을 로그에 적지 않게 지운다
  delete message.referenceTaskIds;
}

export async function handleA2aRequest(request: Request): Promise<Response> {
  if (!isA2aEnabled()) return new Response(null, { status: 404 });

  const wait = retryAfterSeconds(clientIp(request.headers), Date.now());
  if (wait > 0) return rpcError(-32000, 'Too many requests', null, { status: 429, headers: { 'Retry-After': String(wait) } });

  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType && contentType !== 'application/json') return failure(new ContentTypeNotSupportedError('Expected Content-Type application/json.'), null);

  const tooLarge = () => rpcError(-32000, 'Request too large', null, { status: 413 });
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return tooLarge();
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) return tooLarge();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return rpcError(A2A_ERROR_CODE.PARSE_ERROR, 'Invalid JSON payload');
  }
  if (!isObject(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string') return rpcError(A2A_ERROR_CODE.INVALID_REQUEST, 'Invalid JSON-RPC request');
  const id = typeof body.id === 'string' || typeof body.id === 'number' ? body.id : null;

  try {
    const requestedVersion = request.headers.get(VERSION_HEADER) || new URL(request.url).searchParams.get(VERSION_HEADER) || UNSTATED_VERSION;
    validateVersion(requestedVersion, AGENT_CARD, 'JSONRPC');
    if (body.method === 'SendMessage' || body.method === 'SendStreamingMessage') checkMessage(body.params);

    const handler = new JsonRpcTransportHandler(new DefaultRequestHandler(AGENT_CARD, new InMemoryTaskStore(), executor));
    const result = await handler.handle(body, new ServerCallContext({ requestedVersion }));
    if (!(Symbol.asyncIterator in result)) return json(result);
    // 스트리밍은 카드에서 지원하지 않는다고 적었다 — 첫 값을 꺼내면 SDK 가 그 오류를 낸다
    const first = await result.next();
    return json(first.value ?? { jsonrpc: '2.0', id, result: null });
  } catch (error) {
    return failure(error, id);
  }
}

import { createHash } from 'node:crypto';
import { AgentCard } from '@a2a-js/sdk';
import { AGENT_CARD } from '@/lib/a2a/card';
import { isA2aEnabled } from '@/lib/a2a/server';

export const runtime = 'nodejs';

const BODY = JSON.stringify(AgentCard.toJSON(AGENT_CARD));
const ETAG = `"${createHash('sha256').update(BODY).digest('base64url').slice(0, 27)}"`;

/** If-None-Match 에 같은 ETag 가 있는가. 카드는 약한 비교(W/)로 충분하다 */
const isFresh = (header: string | null) => header?.split(',').some((value) => ['*', ETAG].includes(value.trim().replace(/^W\//, ''))) ?? false;

export function GET(request: Request): Response {
  if (!isA2aEnabled()) return new Response(null, { status: 404 });
  const headers = {
    'Cache-Control': 'public, max-age=3600',
    ETag: ETAG,
    'Access-Control-Allow-Origin': '*',
    'X-Robots-Tag': 'noindex',
  };
  if (isFresh(request.headers.get('if-none-match'))) return new Response(null, { status: 304, headers });
  return new Response(BODY, { headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

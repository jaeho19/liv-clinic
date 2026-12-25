import { CORS_HEADERS, handleA2aRequest } from '@/lib/a2a/server';

// A2A 안내 에이전트의 접점. /api 아래는 robots.txt 가 막으므로 최상위 주소를 쓴다(middleware.ts 의 언어 라우팅에서 뺐다).
export const runtime = 'nodejs';

export const POST = handleA2aRequest;

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

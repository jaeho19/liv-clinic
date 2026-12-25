import { buildLlmsFull } from '@/lib/llms/full';

// 빌드할 때 한 번 만들어 정적 파일처럼 내보낸다.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(buildLlmsFull(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      // 시술 페이지와 같은 글이다 — AI 는 읽되 구글 · 네이버 검색 결과에는 따로 잡히지 않게 한다
      'X-Robots-Tag': 'noindex',
    },
  });
}

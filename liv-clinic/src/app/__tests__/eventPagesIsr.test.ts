/**
 * 이벤트 상세와 포스터 페이지가 저장해 둔 결과로 나가는 조건.
 * generateStaticParams 가 없으면 revalidate 를 적어도 방문마다 서버 함수가 돈다(응답이 no-store, 2026-12-24 확인).
 * 빈 배열이면 빌드 때는 만들지 않고 첫 방문 때 만들어 저장한다.
 */
import { describe, expect, it } from 'vitest';
import * as detail from '../[locale]/events/[eventId]/page';
import * as poster from '../(viewer)/[locale]/events/[eventId]/poster/page';

describe.each([
  ['이벤트 상세', detail],
  ['포스터 크게 보기', poster],
])('%s', (_name, page) => {
  it('첫 방문 때 만들어 저장하고 60초마다 새로 만든다', () => {
    expect((page as { generateStaticParams?: () => unknown }).generateStaticParams?.()).toEqual([]);
    expect(page.revalidate).toBe(60);
  });
});

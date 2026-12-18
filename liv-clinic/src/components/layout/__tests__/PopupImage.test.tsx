/**
 * 팝업 그림은 <img> 로 내지 않는다.
 *
 * 구글은 렌더된 화면의 <img> 를 그 페이지의 이미지로 색인하고, CSS 배경 이미지는 색인하지 않는다
 * (Google Search Central 「Image SEO best practices」). 팝업은 모든 페이지 위에 뜨므로 <img> 로 그리면
 * 칼럼·시술 페이지의 검색 썸네일이 그달 팝업으로 바뀐다(2026-12-18 확인).
 *
 * 환경은 node(jsdom 없음)라 react-dom/server 로 정적 마크업을 만들어 검사한다.
 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PopupImage from '../PopupImage';

const SRC = 'https://example.supabase.co/storage/v1/object/public/popups/new/schedule.webp';

describe('PopupImage', () => {
  const html = renderToStaticMarkup(
    <PopupImage src={SRC} title="2026년 12월 진료일정" natural={{ width: 1000, height: 1333 }} cardMaxWidth={480} />,
  );

  it('img 요소를 내지 않는다', () => {
    expect(html).not.toMatch(/<img\b/);
    expect(html).not.toMatch(/<picture\b|<source\b|\ssrc=/);
  });

  it('그림은 배경으로 들어간다', () => {
    expect(html).toContain(`background-image:url(&quot;${SRC}&quot;)`);
  });

  it('화면 낭독기에는 여전히 제목이 붙은 그림이다', () => {
    expect(html).toMatch(/role="img"/);
    expect(html).toContain('aria-label="2026년 12월 진료일정"');
  });
});

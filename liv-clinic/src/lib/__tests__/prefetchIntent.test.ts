import { describe, expect, it } from 'vitest';
import { prefetchTarget } from '../prefetchIntent';

const here = 'https://liv-clinic.net/ko';
const link = (href: string, over: Partial<{ target: string; download: boolean }> = {}) => ({ href, target: '', download: false, ...over });

describe('prefetchTarget — 마우스를 올려 둔 링크를 미리 받을 것인가', () => {
  it('우리 사이트의 다른 페이지면 주소를 돌려준다', () => {
    expect(prefetchTarget(link('https://liv-clinic.net/ko/lifting'), here)).toBe('/ko/lifting');
    expect(prefetchTarget(link('https://liv-clinic.net/ko/reviews?tab=google#top'), here)).toBe('/ko/reviews?tab=google');
  });

  it('지금 보는 페이지와 같은 페이지 안의 이동은 받지 않는다', () => {
    expect(prefetchTarget(link('https://liv-clinic.net/ko'), here)).toBeNull();
    expect(prefetchTarget(link('https://liv-clinic.net/ko#faq'), here)).toBeNull();
  });

  it('다른 사이트 · 전화 · 카카오톡은 받지 않는다', () => {
    for (const href of ['https://pf.kakao.com/x', 'tel:0212345678', 'mailto:a@b.c']) expect(prefetchTarget(link(href), here)).toBeNull();
  });

  it('관리자 화면 · API · 파일은 받지 않는다', () => {
    for (const p of ['/admin', '/admin/login', '/api/events', '/images/a.jpg', '/llms.txt']) {
      expect(prefetchTarget(link(`https://liv-clinic.net${p}`), here), p).toBeNull();
    }
  });

  it('새 탭으로 열리거나 내려받는 링크는 받지 않는다', () => {
    expect(prefetchTarget(link('https://liv-clinic.net/ko/lifting', { target: '_blank' }), here)).toBeNull();
    expect(prefetchTarget(link('https://liv-clinic.net/ko/lifting', { download: true }), here)).toBeNull();
  });
});

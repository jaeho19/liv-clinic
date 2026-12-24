import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PopupRow } from '@/types/admin';
import { hasSeenHomeNotices, markHomeNoticesSeen, shouldAutoShowPopup, visiblePopups } from '../popups';

function popup(id: string, over: Partial<PopupRow> = {}): PopupRow {
  return {
    id,
    title: id,
    image_url: `/${id}.webp`,
    image_url_en: null,
    image_url_ja: null,
    image_url_zh: null,
    show_on_mobile: true,
    ...over,
  } as PopupRow;
}

describe('visiblePopups', () => {
  const all = [popup('ko-only'), popup('with-en', { image_url_en: '/en.webp' }), popup('pc-only', { show_on_mobile: false })];

  it('한국어는 언어별 그림이 없어도 모두 센다', () => {
    expect(visiblePopups(all, { locale: 'ko', isMobile: false }).map((p) => p.id)).toEqual(['ko-only', 'with-en', 'pc-only']);
  });
  it('휴대폰에서는 휴대폰 노출을 끈 팝업을 뺀다', () => {
    expect(visiblePopups(all, { locale: 'ko', isMobile: true }).map((p) => p.id)).toEqual(['ko-only', 'with-en']);
  });
  it('외국어는 그 언어(없으면 영어) 그림이 있는 팝업만 센다', () => {
    expect(visiblePopups(all, { locale: 'ja', isMobile: false }).map((p) => p.id)).toEqual(['with-en']);
    expect(visiblePopups([popup('ko-only')], { locale: 'fr', isMobile: false })).toEqual([]);
  });
});

describe('shouldAutoShowPopup', () => {
  it('홈에서는 저절로 뜨지 않는다 — 띠의 공지 버튼이 대신한다', () => {
    expect(shouldAutoShowPopup('/', false)).toBe(false);
  });
  it('검색으로 다른 페이지에 바로 들어오면 지금처럼 뜬다', () => {
    expect(shouldAutoShowPopup('/lifting/ulthera', false)).toBe(true);
  });
  it('홈에서 공지 버튼을 본 방문에서는 다른 페이지에서도 뜨지 않는다', () => {
    expect(shouldAutoShowPopup('/lifting/ulthera', true)).toBe(false);
  });
  it('이벤트와 칼럼 페이지는 전부터 뜨지 않는다', () => {
    expect(shouldAutoShowPopup('/events/first-visit', false)).toBe(false);
    expect(shouldAutoShowPopup('/guides', false)).toBe(false);
  });
});

describe('홈에서 공지를 본 표시', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('표시한 뒤에만 true', () => {
    expect(hasSeenHomeNotices()).toBe(false);
    markHomeNoticesSeen();
    expect(hasSeenHomeNotices()).toBe(true);
  });
  it('저장소를 못 쓰는 브라우저에서도 오류를 내지 않는다', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    });
    expect(() => markHomeNoticesSeen()).not.toThrow();
    expect(hasSeenHomeNotices()).toBe(false);
  });
});

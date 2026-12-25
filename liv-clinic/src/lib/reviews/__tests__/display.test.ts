import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatReviewDate, reviewLang } from '../display';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('formatReviewDate', () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  // 서버는 UTC, 방문자 브라우저는 자기 시간대라 날짜가 갈리면 하이드레이션 오류가 난다.
  it('시간대가 달라도 한국 날짜 하나로 나온다', () => {
    for (const zone of ['UTC', 'Asia/Seoul', 'America/Los_Angeles']) {
      process.env.TZ = zone;
      expect(formatReviewDate('2026-09-24T23:46:43.477401+00:00', 'ko'), zone).toBe('2026. 9. 25.');
      expect(formatReviewDate('2026-07-30T03:00:00+00:00', 'ko'), zone).toBe('2026. 7. 30.');
    }
  });

  // 크롬에는 몽골어 날짜 자료가 없어 브라우저 언어로 바꿔 적는다. 그대로 두면 서버와 글자가 갈린다.
  it('몽골어는 브라우저 자료에 기대지 않는다', () => {
    const spy = vi.spyOn(Date.prototype, 'toLocaleDateString');
    expect(formatReviewDate('2026-09-24T23:46:43.477401+00:00', 'mn')).toBe('2026.09.25');
    expect(spy.mock.calls.map(([locale]) => locale)).not.toContain('mn');
    spy.mockRestore();
  });

  it('모르는 언어 코드면 영어로 쓴다', () => {
    expect(formatReviewDate('2026-07-30T03:00:00+00:00', 'x')).toBe('7/30/2026');
  });
});

describe('reviewLang', () => {
  it('글자로 언어를 가린다 — 저장된 값은 글을 쓴 페이지의 언어라 다를 수 있다', () => {
    expect(reviewLang('毎回剃るのが面倒で', 'ko')).toBe('ja');
    expect(reviewLang('경치가 좋아요', 'ja')).toBe('ko');
    expect(reviewLang('脂肪移植和眼袋重置之后', 'ko')).toBe('zh');
    expect(reviewLang('脂肪移植後恢復良好', 'zh-TW')).toBe('zh-TW');
  });

  it('한글 후기에 가나가 조금 섞여도 한국어다', () => {
    expect(reviewLang('일본에서 온 친구가 ありがとう 라고 했어요', 'ko')).toBe('ko');
  });

  it('한글·가나·한자가 없으면 저장된 언어를, 그것이 한·중·일이면 영어를 쓴다', () => {
    expect(reviewLang('Très bien accueillie', 'fr')).toBe('fr');
    expect(reviewLang('It was my first Botox', 'ko')).toBe('en');
  });
});

describe('후기 본문의 줄바꿈', () => {
  it.each(['src/components/reviews/ReviewsList.tsx', 'src/components/sections/ReviewsSection.tsx'])(
    '%s 는 본문에 후기의 언어를 단다',
    (path) => {
      expect(read(path)).toMatch(/lang=\{reviewLang\(review\.content, review\.locale\)\}/);
    },
  );

  it('페이지와 다른 언어로 적힌 글도 그 언어의 규칙을 따른다', () => {
    const css = read('src/app/globals.css');
    expect(css).toMatch(/body \[lang\]:is\(:lang\(ja\), :lang\(zh\)\) \{\s*word-break: normal;/);
    expect(css).toMatch(/body \[lang\]:lang\(ko\) \{\s*word-break: keep-all;/);
  });
});

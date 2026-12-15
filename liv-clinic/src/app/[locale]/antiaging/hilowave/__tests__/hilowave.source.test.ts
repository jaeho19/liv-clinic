import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const page = readFileSync(new URL('../page.tsx', import.meta.url), 'utf8');
const v2Layout = readFileSync(new URL('../../hilowave-v2/layout.tsx', import.meta.url), 'utf8');

describe('힐로웨이브 — 이미지 아래에 글자 본문이 있다', () => {
  it('큰 제목(h1)이 하나', () => {
    expect(page.match(/<h1\b/g)).toHaveLength(1);
  });
  it('글자판(hilowave-v2)과 같은 번역 키를 쓴다', () => {
    expect(page).toContain("useTranslations('treatments')");
    for (const key of ['heroTitle', 'about', 'idealFor', 'program']) expect(page).toContain(key);
  });
  it('한눈에 보기가 있다', () => {
    expect(page).toContain('<TreatmentSummary');
  });
});

describe('힐로웨이브 글자판(hilowave-v2)의 대표 주소는 본 페이지', () => {
  it('canonical 을 /antiaging/hilowave 로 돌린다', () => {
    expect(v2Layout).toMatch(/alternates/);
    expect(v2Layout).toContain("'/antiaging/hilowave'");
  });
});

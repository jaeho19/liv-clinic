import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const page = readFileSync(new URL('../page.tsx', import.meta.url), 'utf8');
const hero = readFileSync(new URL('../../../../../components/treatment/TreatmentHero.tsx', import.meta.url), 'utf8');
const v2Layout = readFileSync(new URL('../../hilowave-v2/layout.tsx', import.meta.url), 'utf8');
const v2Page = readFileSync(new URL('../../hilowave-v2/page.tsx', import.meta.url), 'utf8');

describe('힐로웨이브 — 이미지 아래에 글자 본문이 있다', () => {
  it('큰 제목(h1)이 하나', () => {
    // 큰 제목은 시술 페이지 공용 첫 화면(TreatmentHero)이 낸다
    expect(page.match(/<TreatmentHero\b/g)).toHaveLength(1);
    expect(page.match(/<h1\b/g)).toBeNull();
    expect(hero.match(/<h1\b/g)).toHaveLength(1);
  });
  it('글자판(hilowave-v2)과 같은 번역 키를 쓴다', () => {
    expect(page).toContain("useTranslations('treatments')");
    for (const key of ['heroTitle', 'about', 'idealFor', 'program']) expect(page).toContain(key);
  });
  it('한눈에 보기가 있다', () => {
    expect(page).toContain('<TreatmentSummary');
  });
});

describe('힐로웨이브 금액은 부가세 별도 정상가 — 금액 옆에 부가세 안내가 있다 (2026-12-15 병원 확인)', () => {
  it('본 페이지와 글자판 모두 가격 안내의 부가세 문구를 낸다', () => {
    for (const src of [page, v2Page]) {
      expect(src).toContain("useTranslations('pricingGuide')");
      expect(src).toContain("tGuide('notes.vat')");
    }
  });
  it('한눈에 보기의 금액에도 부가세 별도를 붙인다', () => {
    expect(page).toContain('(부가세 별도)');
  });
});

describe('힐로웨이브 글자판(hilowave-v2)의 대표 주소는 본 페이지', () => {
  it('canonical 을 /antiaging/hilowave 로 돌린다', () => {
    expect(v2Layout).toMatch(/alternates/);
    expect(v2Layout).toContain("'/antiaging/hilowave'");
  });
});

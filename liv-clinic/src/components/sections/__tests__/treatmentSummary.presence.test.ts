import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const SECTIONS = path.resolve(__dirname, '..');
const APP = path.resolve(__dirname, '..', '..', '..', 'app', '[locale]');

// 시술 상세 15종(internationalNotice.presence.test.ts 와 같은 목록). 힐로웨이브는 페이지 파일이라 따로 본다.
const FILES = [
  ...['UltheraDetail', 'ThermageDetail', 'DensityDetail', 'OndaDetail', 'ShurinkDetail', 'ThreadDetail', 'AptosDetail',
    'BotoxDetail', 'FillerDetail', 'SkinboosterDetail', 'PigmentationDetail', 'VascularDetail', 'SkinToneDetail', 'HairRemovalDetail',
  ].map((name) => path.join(SECTIONS, `${name}.tsx`)),
  path.join(APP, 'antiaging', 'skincare', 'page.tsx'),
];

describe('한눈에 보기의 가격 문장', () => {
  const block = (name: string) => {
    const src = readFileSync(path.join(SECTIONS, `${name}.tsx`), 'utf8');
    return src.slice(src.indexOf('<TreatmentSummary'), src.indexOf('/>', src.indexOf('<TreatmentSummary')));
  };
  it('필러 페이지는 가격을 적지 않는다(그 페이지 가격표에 필러 금액이 없다)', () => {
    expect(block('FillerDetail')).not.toContain('priceId');
  });
  it('색소 치료는 1회 시술 줄을 짚는다(가장 낮은 줄은 점 제거 개당 금액)', () => {
    expect(block('PigmentationDetail')).toContain('priceRow="dualToning.single"');
  });
});

describe('시술 페이지마다 한눈에 보기가 있다', () => {
  it('15곳', () => {
    expect(FILES).toHaveLength(15);
  });
  for (const file of FILES) {
    it(`${path.basename(path.dirname(file))}/${path.basename(file)}`, () => {
      const src = readFileSync(file, 'utf8');
      expect(src).toContain('<TreatmentSummary');
      // 관련 값은 그 페이지가 이미 쓰는 번역·데이터에서 넘긴다 — 한글 문장을 직접 적어 넣지 않는다
      const block = src.slice(src.indexOf('<TreatmentSummary'), src.indexOf('/>', src.indexOf('<TreatmentSummary')));
      expect(block).not.toMatch(/intro="[^"]*[가-힣]/);
    });
  }
});

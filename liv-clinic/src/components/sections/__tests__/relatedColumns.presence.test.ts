import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const SECTIONS = path.resolve(__dirname, '..');
const APP = path.resolve(__dirname, '..', '..', '..', 'app', '[locale]');

// 시술 상세 15종 — 파일 → 그 페이지의 경로(칼럼 머리말의 treatment · also 와 같은 꼴)
const FILES: Record<string, string> = {
  [path.join(SECTIONS, 'UltheraDetail.tsx')]: '/lifting/ulthera',
  [path.join(SECTIONS, 'ThermageDetail.tsx')]: '/lifting/thermage',
  [path.join(SECTIONS, 'OndaDetail.tsx')]: '/lifting/onda',
  [path.join(SECTIONS, 'DensityDetail.tsx')]: '/lifting/density',
  [path.join(SECTIONS, 'ShurinkDetail.tsx')]: '/lifting/shurink',
  [path.join(SECTIONS, 'ThreadDetail.tsx')]: '/lifting/thread',
  [path.join(SECTIONS, 'AptosDetail.tsx')]: '/lifting/aptos',
  [path.join(SECTIONS, 'BotoxDetail.tsx')]: '/antiaging/botox',
  [path.join(SECTIONS, 'FillerDetail.tsx')]: '/antiaging/filler',
  [path.join(SECTIONS, 'SkinboosterDetail.tsx')]: '/antiaging/skinbooster',
  [path.join(APP, 'antiaging', 'skincare', 'page.tsx')]: '/antiaging/skincare',
  [path.join(SECTIONS, 'PigmentationDetail.tsx')]: '/laser/pigmentation',
  [path.join(SECTIONS, 'VascularDetail.tsx')]: '/laser/vascular',
  [path.join(SECTIONS, 'SkinToneDetail.tsx')]: '/laser/skintone',
  [path.join(SECTIONS, 'HairRemovalDetail.tsx')]: '/laser/hair-removal',
};

describe('시술 페이지마다 관련 칼럼 자리가 있다', () => {
  it('15곳', () => {
    expect(Object.keys(FILES)).toHaveLength(15);
  });
  for (const [file, route] of Object.entries(FILES)) {
    it(`${path.basename(file)} → ${route}`, () => {
      expect(readFileSync(file, 'utf8')).toContain(`<RelatedColumns path="${route}" />`);
    });
  }
});

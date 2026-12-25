/** 글자와 바탕의 명암비 — 일반 글자는 4.5 이상이어야 한다(WCAG AA). */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '..', '..');
const css = fs.readFileSync(path.join(SRC, 'app', 'globals.css'), 'utf8');

function color(name: string): string {
  const hit = new RegExp(`--color-${name}: (#[0-9a-f]{6});`).exec(css);
  if (!hit) throw new Error(`--color-${name} 이 globals.css 에 없습니다`);
  return hit[1];
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function hexRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const ratio = (a: string, b: string) => hexRatio(color(a), color(b));

describe('색 변수의 명암비', () => {
  it.each([
    ['cta', 'white'],
    ['primary-ink', 'white'],
    ['primary-ink', 'background'],
    ['mono-light', 'white'],
    ['mono-light', 'background'],
    ['secondary', 'white'],
  ])('%s / %s 는 4.5 이상', (a, b) => {
    expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('4대 핵심 가치', () => {
  const source = fs.readFileSync(path.join(SRC, 'components', 'sections', 'CoreValues.tsx'), 'utf8');
  /** 반투명 글자색(text-linen/70 등)이 진갈색 바탕 위에서 실제로 보이는 색 */
  const onWalnut = (name: string, alpha: number) => {
    const [fg, bg] = [color(name), color('walnut')];
    const mixed = [1, 3, 5].map((i) => Math.round((parseInt(fg.slice(i, i + 2), 16) * alpha + parseInt(bg.slice(i, i + 2), 16) * (100 - alpha)) / 100));
    return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  };
  const used = [...new Set([...source.matchAll(/(?<![\w:-])text-(linen|lamp)(?:\/(\d+))?(?![\w/-])/g)].map((hit) => `${hit[1]}/${hit[2] ?? 100}`))];

  it('진갈색 바탕에 쓰는 글자색을 찾는다', () => {
    expect(used.length).toBeGreaterThanOrEqual(4);
  });
  it.each(used)('%s 글자는 진갈색 바탕에서 4.5 이상', (entry) => {
    const [name, alpha] = entry.split('/');
    expect(hexRatio(onWalnut(name, Number(alpha)), color('walnut'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('시그니처 카드', () => {
  it('글자를 사진 위에 얹지 않는다 — 사진 밝기에 따라 읽기 어려워지지 않게', () => {
    const source = fs.readFileSync(path.join(SRC, 'components', 'sections', 'Signature.tsx'), 'utf8');
    expect(source).not.toMatch(/text-white|bg-gradient/);
  });
});

describe('버튼 색', () => {
  const files = (fs.readdirSync(SRC, { recursive: true }) as string[])
    .filter((file) => file.endsWith('.tsx') && !file.includes('__tests__'))
    .map((file) => [file, fs.readFileSync(path.join(SRC, file), 'utf8')] as const);

  it('흰 글자를 로즈색 바탕(bg-primary)에 얹지 않는다 — bg-cta 를 쓴다', () => {
    const offenders = files.flatMap(([file, source]) =>
      source
        .split('\n')
        .filter((line) => /(?<![\w:-])bg-primary(?![\w/-])/.test(line) && /(?<![\w:-])text-white(?![\w/-])/.test(line))
        .map(() => file),
    );
    expect(offenders).toEqual([]);
  });

  it('진한 갈색 구역 안에는 같은 색 버튼(bg-cta, variant="primary")을 두지 않는다', () => {
    const offenders = files.flatMap(([file, source]) =>
      [...source.matchAll(/<section className="[^"]*\bbg-secondary\b[^"]*">[\s\S]*?<\/section>/g)]
        .filter(([block]) => /\bbg-cta\b|variant="primary"/.test(block))
        .map(() => file),
    );
    expect(offenders).toEqual([]);
  });
});

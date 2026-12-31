import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_VALUES } from '@/lib/constants';

const src = path.resolve(__dirname, '..');

function tsx(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' || e.name === 'admin' ? [] : tsx(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

const files = tsx(src).map((p) => ({ name: path.relative(src, p).split(path.sep).join('/'), body: readFileSync(p, 'utf8') }));
/** 주석을 뺀 본문 */
const code = (s: string) => s.replace(/\{?\/\*[\s\S]*?\*\/\}?/g, '').replace(/^\s*\/\/.*$/gm, '');

describe('공개 화면은 그림 원본을 그대로 내보내지 않는다', () => {
  it('<img> 는 정해 둔 곳에만 쓴다', () => {
    const used = files.filter((f) => /<img[\s>]/.test(code(f.body))).map((f) => f.name);
    expect(used.sort()).toEqual([
      'app/(viewer)/[locale]/events/[eventId]/poster/page.tsx', // 포스터 크게 보기 — 원본이어야 한다
      'components/reviews/ReviewsList.tsx', // 유튜브 표지 — 우리 전송량이 아니다
      'components/sections/FaceMap/FaceMap.tsx', // 얼굴 분석 그림 — PC와 휴대폰 크기로 미리 만든 WebP(scripts/face-scan)
    ]);
  });

  it('CSS 배경 그림은 optimizedImageUrl 을 거친다 — 이미 가벼운 것과 유튜브 표지만 예외', () => {
    const raw = files.flatMap((f) =>
      [...code(f.body).matchAll(/backgroundImage:\s*(?:[\w.]+\s*\?\s*)?['"`]url\((?!["']?data:)([^)]*)\)/g)]
        .filter((m) => !m[1].startsWith('${optimizedImageUrl('))
        // 변수에 담아 쓴 곳: const x = optimizedImageUrl(…)
        .filter((m) => !f.body.includes(`const ${/^\$\{(\w+)\}$/.exec(m[1])?.[1]} = optimizedImageUrl(`))
        .map((m) => `${f.name}: ${m[1]}`)
    );
    expect(raw.sort()).toEqual([
      'components/ui/LazyBackground.tsx: ${src}', // 늦게 받는 상자 — 넘겨받은 주소를 그대로 그린다(넘기는 쪽은 아래 테스트가 본다)
    ]);
  });

  it('늦게 받는 배경(LazyBackground)에 넘기는 주소도 optimizedImageUrl 을 거친다 — 유튜브 표지만 예외', () => {
    const raw = files.flatMap((f) =>
      [...code(f.body).matchAll(/<LazyBackground\s[^>]*?src=\{([^}]*)\}/g)]
        .filter((m) => !m[1].startsWith('optimizedImageUrl('))
        .map((m) => `${f.name}: ${m[1]}`)
    );
    expect(raw.sort()).toEqual([
      'components/sections/Doctor.tsx: FEATURED_VIDEO.thumbnail', // 유튜브 표지
    ]);
  });
});

describe('첫 화면 영상', () => {
  const hero = readFileSync(path.join(src, 'components/sections/Hero.tsx'), 'utf8');

  it('가벼운 AV1 을 먼저 주고, 못 읽는 기기에는 지금까지의 영상을 준다', () => {
    const sources = [...hero.matchAll(/<source src=\{(\w+)\} type=(?:"([^"]+)"|'([^']+)')/g)].map((m) => [m[1], m[2] ?? m[3]]);
    expect(sources).toEqual([
      ['HERO_VIDEO_AV1', 'video/webm; codecs="av01.0.08M.08"'], // 1920×1080 이라 레벨 4.0
      ['HERO_VIDEO_WEBM', 'video/webm'],
      ['HERO_VIDEO', 'video/mp4'],
    ]);
  });

  it('AV1 영상은 500KB 이하다', () => {
    const file = /SPACE_VIDEO_AV1 = '([^'?]+)/.exec(readFileSync(path.join(src, 'lib/spaceVideo.ts'), 'utf8'))?.[1] ?? '';
    expect(readFileSync(path.resolve(src, `../public${file}`)).length).toBeLessThanOrEqual(500 * 1024);
  });
});

describe('홈의 병원 사진', () => {
  const dir = path.resolve(src, '../public/images/home');

  it('4대 핵심 가치는 홈과 병원 소개가 같은 실제 사진을 쓴다', () => {
    expect(CORE_VALUES.map((v) => v.image)).toEqual(
      ['natural', 'expertise', 'safety', 'tailored'].map((id) => `/images/home/value-${id}.webp`)
    );
    // 만든 그림(가짜 의사·뒤집힌 글자)이 어느 화면에도 다시 나오지 않게
    expect(files.filter((f) => f.body.includes('/images/values/')).map((f) => f.name)).toEqual([]);
  });

  it('한 장이 120KB 를 넘지 않는다', () => {
    const names = readdirSync(dir);
    expect(names.length).toBe(8);
    for (const f of names) expect(readFileSync(path.join(dir, f)).length, f).toBeLessThanOrEqual(120 * 1024);
  });

  it('사진 자리표시 글자가 남아 있지 않다', () => {
    expect(files.filter((f) => /Doctor Photo/.test(f.body)).map((f) => f.name)).toEqual([]);
  });
});

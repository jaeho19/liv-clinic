import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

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
      'components/sections/Doctor.tsx: ${FEATURED_VIDEO.thumbnail}', // 유튜브 표지
      'components/sections/Doctor.tsx: ${doctorConfig.image}', // 40KB
      'components/sections/Signature.tsx: ${program.image}', // webp 11~40KB
    ]);
    // 다시 압축해도 줄지 않을 만큼 가벼워서 원본을 그대로 쓴다. 무거운 그림으로 바꾸면 여기서 걸린다.
    for (const f of ['doctor/doctor-main.jpg', 'signature/lifting.webp', 'signature/petit.webp', 'signature/care.webp']) {
      expect(readFileSync(path.resolve(src, '../public/images', f)).length, f).toBeLessThanOrEqual(50 * 1024);
    }
  });
});

describe('첫 화면 영상', () => {
  const hero = readFileSync(path.join(src, 'components/sections/Hero.tsx'), 'utf8');

  it('가벼운 AV1 을 먼저 주고, 못 읽는 기기에는 지금까지의 영상을 준다', () => {
    const sources = [...hero.matchAll(/<source src=\{(\w+)\} type=(?:"([^"]+)"|'([^']+)')/g)].map((m) => [m[1], m[2] ?? m[3]]);
    expect(sources).toEqual([
      ['HERO_VIDEO_AV1', 'video/webm; codecs="av01.0.05M.08"'],
      ['HERO_VIDEO_WEBM', 'video/webm'],
      ['HERO_VIDEO', 'video/mp4'],
    ]);
  });

  it('AV1 영상은 500KB 이하다', () => {
    const file = /HERO_VIDEO_AV1 = '([^'?]+)/.exec(hero)?.[1] ?? '';
    expect(readFileSync(path.resolve(src, `../public${file}`)).length).toBeLessThanOrEqual(500 * 1024);
  });
});

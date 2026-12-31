/** 서버가 보내는 HTML — 자바스크립트가 꺼져 있거나 검색 로봇이 읽어도 다섯 부위의 글과 링크가 모두 있어야 한다. */
import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let locale = 'ko';
vi.mock('next-intl', () => ({ useLocale: () => locale }));
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => createElement('img', { src, alt }) }));
vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => createElement('a', { href }, children),
}));

import type { Locale } from '@/i18n/routing';
import { FACE_ZONE_TREATMENTS } from '@/lib/data/faceZones.generated';
import { FACE_MAP_COPY } from '@/lib/faceMap/copy';
import { CLIP_3D_FRONT, CLIP_STEPS, FACE_ZONES, MEDIA_BOX, TURN_SPAN } from '@/lib/faceMap/zones';
import { STRETCH } from '../faceGl';
import FaceMap from '../FaceMap';
import FaceStudio, { ORIGINAL_JAW } from '../FaceStudio';

const copy = FACE_MAP_COPY.ko!;
// 영상을 만드는 도구는 공개 저장소에 두지 않는다. 도구가 있는 PC에서만 화면 코드와 숫자가 같은지 견준다
const itWithTools = it.skipIf(!fs.existsSync(path.join(process.cwd(), 'scripts/face-scan')));
const render = (lang: Locale) => {
  locale = lang;
  return renderToStaticMarkup(
    createElement(FaceMap, { copy: FACE_MAP_COPY[lang]!, treatments: FACE_ZONE_TREATMENTS[lang]!, heading: '강남 신사역 리브성형외과' }),
  );
};
const html = render('ko');
const read = (file: string) => fs.readFileSync(path.join(process.cwd(), 'src/components/sections/FaceMap', file), 'utf8');

describe('얼굴 지도 HTML', () => {
  it('H1은 하나이고 검색용 제목을 그대로 쓴다', () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>강남 신사역 리브성형외과<\/h1>/);
  });
  it('다섯 부위의 이름·고민·시술·링크가 모두 들어 있다', () => {
    for (const zone of FACE_ZONES) {
      expect(html).toContain(copy.zones[zone.id].ask);
      if (zone.concern) expect(html).toContain(`/consult-prep?concern=${zone.concern}`);
    }
    for (const { treatments } of FACE_ZONE_TREATMENTS.ko!) {
      for (const treatment of treatments) {
        expect(html).toContain(treatment.name);
        expect(html).toContain(treatment.reason);
        expect(html).toContain(`href="${treatment.href}"`);
      }
    }
  });
  it('프로그램 이름과 설명, 누가 만들었는지가 있다', () => {
    expect(html).toContain(copy.badge);
    expect(html).toContain(copy.badgeNote);
    expect(html).toContain(copy.credit);
  });
  it('영상 단계 이름 넷이 있다', () => {
    for (const name of copy.steps!) expect(html).toContain(`>${name}</li>`);
  });
  it('영상과 3D 얼굴은 처음 HTML에 없고 정지 그림은 첫 장만 있다', () => {
    expect(html).not.toContain('<video');
    expect(html).not.toContain('<canvas');
    expect(html.match(/\/images\/face-scan\/compact-/g)).toHaveLength(1);
  });
});

describe('페이스 스튜디오', () => {
  const studio = copy.studio!;
  const node = createElement(FaceStudio, { copy: studio });
  it('이름, 설명, 좌우 표시, 실제와 다를 수 있다는 안내가 처음 HTML에 있다', () => {
    const page = renderToStaticMarkup(node);
    for (const text of [studio.title, studio.subtitle, studio.lead, studio.original, studio.simulation, studio.note]) expect(page).toContain(text);
    expect(page).toContain('role="slider"');
    expect(page).toContain('aria-valuenow="50"');
  });
  it('처음 HTML에서는 얼굴 지도 바로 다음에 한 번만 있다', () => {
    locale = 'ko';
    const page = renderToStaticMarkup(
      createElement(FaceMap, { copy, treatments: FACE_ZONE_TREATMENTS.ko!, heading: '강남 신사역 리브성형외과', studio: node }),
    );
    expect(page.match(/id="face-studio-title"/g)).toHaveLength(1);
    expect(page.indexOf('id="face-studio-title"')).toBeGreaterThan(page.indexOf(copy.zones.texture.ask));
  });
  it('사진 두 장이 있고, 원래 턱선이 사진 안에 있다', () => {
    for (const name of ['original', 'simulation']) {
      expect(fs.statSync(path.join(process.cwd(), `public/images/face-scan/studio-${name}.webp`)).size, name).toBeLessThan(80_000);
    }
    const points = ORIGINAL_JAW.split(' ').map((point) => point.split(',').map(Number));
    expect(points.length).toBeGreaterThan(10);
    for (const value of points.flat()) expect(value).toBeGreaterThan(0);
    for (const value of points.flat()) expect(value).toBeLessThan(100);
  });
});

describe('파일끼리 맞아야 하는 값', () => {
  it('PC·휴대폰을 가르는 조건이 코드와 CSS에서 같다', () => {
    const query = read('FaceMap.tsx').match(/WIDE = '([^']+)'/)![1];
    expect(read('FaceMap.module.css')).toContain(`@media ${query} {`);
    // 첫 화면 그림을 미리 받는 조건. PC와 휴대폰 가운데 하나만 받아야 한다
    const page = fs.readFileSync(path.join(process.cwd(), 'src/app/[locale]/page.tsx'), 'utf8');
    expect(page).toContain(`media: '${query}'`);
    expect(page).toContain(`media: 'not all and ${query}'`);
  });
  it('영상 자리가 코드와 CSS에서 같다', () => {
    const css = read('FaceMap.module.css');
    expect(css).toContain(`top: ${MEDIA_BOX.top * 100}%;`);
    expect(css).toContain(`height: ${MEDIA_BOX.height * 100}%;`);
    expect(css).toContain('aspect-ratio: 4 / 5;');
    expect(MEDIA_BOX.ratio).toBe(4 / 5);
  });
  itWithTools('얼굴이 3D 로 도는 구간이 영상을 그리는 쪽과 같다', () => {
    const script = fs.readFileSync(path.join(process.cwd(), 'scripts/face-scan/render.py'), 'utf8');
    const [, names, values] = script.match(/^(T_TO3D[\w, ]+) = ([\d., ]+)$/m)!;
    const times = Object.fromEntries(names.split(', ').map((name, i) => [name, Number(values.split(', ')[i])]));
    expect([times.T_TO3D, times.T_SIM]).toEqual([...TURN_SPAN]);
    expect([times.T_TO3D, times.T_SIM, times.T_WIPE, times.T_CLEAR]).toEqual([...CLIP_STEPS]);
    expect(times.T_TURN).toBe(CLIP_3D_FRONT);
  });
  itWithTools('옆면을 옆모습 사진으로 바꾸는 기준이 영상을 만드는 계산과 같다', () => {
    const [, from, to] = fs.readFileSync(path.join(process.cwd(), 'scripts/face-scan/head3d.py'), 'utf8').match(/^STRETCH = \(([\d.]+), ([\d.]+)\)$/m)!;
    expect([Number(from), Number(to)]).toEqual([...STRETCH]);
  });
  it('부위별 3D 자세가 방문자가 돌릴 수 있는 범위 안에 있다', () => {
    const code = read('FaceMap.tsx');
    const yaw = Number(code.match(/YAW_LIMIT = (\d+)/)![1]);
    const pitch = Number(code.match(/PITCH_LIMIT = (\d+)/)![1]);
    for (const { id, pose } of FACE_ZONES) {
      expect(Math.abs(pose.yaw), id).toBeLessThanOrEqual(yaw);
      expect(Math.abs(pose.pitch), id).toBeLessThanOrEqual(pitch);
      expect(pose.zoom, id).toBeGreaterThanOrEqual(1);
      for (const value of pose.focus) expect(value, id).toBeGreaterThan(0);
    }
  });
  itWithTools('영상 속 얼굴이 도는 각도도 그 범위 안이고, 휴대폰에서 얼굴을 올려 그리는 정도가 부위별 그림과 같다', () => {
    const code = read('FaceMap.tsx');
    const script = fs.readFileSync(path.join(process.cwd(), 'scripts/face-scan/render.py'), 'utf8');
    expect(Number(script.match(/^TURN_MAX = ([\d.]+)$/m)![1])).toBeLessThanOrEqual(Number(code.match(/YAW_LIMIT = (\d+)/)![1]));
    expect(Number(script.match(/lifted = stills\(front, profile, ([\d.]+)\)/)![1])).toBe(Number(code.match(/COMPACT_LIFT = ([\d.]+)/)![1]));
  });
  // 2026-12-30 결정: 방문자가 자기 사진을 넣어 분석해 보는 기능은 홈페이지에 두지 않는다
  it('방문자의 사진이나 카메라를 받는 곳이 없다', () => {
    for (const file of ['FaceMap.tsx', 'FaceStudio.tsx', 'faceGl.ts']) {
      expect(read(file), file).not.toMatch(/type="file"|getUserMedia|FileReader|capture=|createObjectURL/);
    }
  });
  it('3D 얼굴에 입히는 사진과 부위 표시가 모두 있다', () => {
    const size = (file: string) => fs.statSync(path.join(process.cwd(), 'public', file)).size;
    expect(size('images/face-scan/head-texture.webp')).toBeLessThan(130_000);
    expect(size('images/face-scan/head-side.webp')).toBeLessThan(90_000);
    for (const zone of FACE_ZONES) expect(size(`images/face-scan/overlay-${zone.id}.webp`), zone.id).toBeLessThan(60_000);
  });
  it('부위 6장면의 정지 그림이 PC·휴대폰 모두 있다', () => {
    for (const kind of ['wide', 'compact']) {
      for (const name of ['intro', ...FACE_ZONES.map((zone) => zone.id)]) {
        const file = path.join(process.cwd(), 'public/images/face-scan', `${kind}-${name}.webp`);
        expect(fs.statSync(file).size, file).toBeLessThan(80_000);
      }
    }
  });
  it('분석 영상은 지금 첫 화면 영상(AV1 500KB)보다 무겁지 않다', () => {
    for (const [name, limit] of [['wide-av1.webm', 500_000], ['wide.mp4', 600_000], ['compact-av1.webm', 280_000], ['compact.mp4', 300_000]] as const) {
      const file = path.join(process.cwd(), 'public/videos', `face-scan-${name}`);
      expect(fs.statSync(file).size, file).toBeLessThan(limit);
    }
  });
});

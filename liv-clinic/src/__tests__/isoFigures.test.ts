import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as laser from '@/components/figures/generated/laser';
import * as onda from '@/components/figures/generated/onda';
import * as pigment from '@/components/figures/generated/pigment';
import * as shurink from '@/components/figures/generated/shurink';
import * as skintone from '@/components/figures/generated/skintone';
import { ARM, BENCH } from '@/components/figures/generated/stage';
import * as thermage from '@/components/figures/generated/thermage';
import * as thread from '@/components/figures/generated/thread';
import * as ulthera from '@/components/figures/generated/ulthera';
import { SWEEP_DWELL, SWEEP_ROWS, WAVES } from '@/components/figures/LaserLight';
import { ONDA_DWELL, ONDA_ROWS } from '@/components/figures/OndaFigure';
import { PICO_DWELL, PICO_ROWS } from '@/components/figures/PicoFigure';
import { THERMAGE_DWELL, THERMAGE_ROWS } from '@/components/figures/ThermageFigure';
import { THREAD_DWELL, THREAD_ROWS } from '@/components/figures/ThreadFigure';
import { TONING_DWELL, TONING_ROWS } from '@/components/figures/ToningFigure';
import { TRACK_DWELL, TRACK_ROWS } from '@/components/figures/TrackFigure';
import { VESSEL_DWELL, VESSEL_ROWS } from '@/components/figures/VesselFigure';
import { CARTRIDGES } from '@/lib/shurinkCartridges';
import { DEPTH_KEYS, TRANSDUCERS, stopOf } from '@/lib/ultheraTransducers';
import ko from '@/messages/ko.json';

const root = path.resolve(__dirname, '../..');
const lifting = ko.treatments.lifting;
const lasers = ko.treatments.laser;
/** 목록의 줄마다 장면이 있고, 장면마다 머무는 시간이 있다 */
const covers = (rows: readonly number[], dwell: readonly number[], lines: number) => {
  expect([...new Set(rows)]).toEqual(Array.from({ length: lines }, (_, i) => i));
  expect(dwell).toHaveLength(rows.length);
};

describe('시술 그림과 페이지의 글', () => {
  it('울쎄라 — 핸드피스가 서는 깊이와 적힌 깊이가 같고, 트랜스듀서마다 자리와 설명이 있다', () => {
    const detail = lifting.ulthera.detail;
    const written = DEPTH_KEYS.map((key) => detail.about.depths[key].title.split(' - ')[0]);
    expect(ulthera.STOPS.map((stop) => `${stop.mm.toFixed(1)}mm`)).toEqual(written);
    expect(TRANSDUCERS.filter((item) => stopOf(item.depth) < 0).map((item) => item.name)).toEqual([]);
    expect(TRANSDUCERS.map((item) => item.id).sort()).toEqual(Object.keys(detail.transducers.items).sort());
  });

  it('슈링크 — 카트리지에 적힌 깊이를 모형이 빠짐없이 보여 준다', () => {
    expect(CARTRIDGES.map((item) => `${item.stops.map((mm) => mm.toFixed(1)).join('/')}mm`)).toEqual(CARTRIDGES.map((item) => item.depth));
    expect(CARTRIDGES.flatMap((item) => [...item.stops])).toEqual(shurink.STOPS.map((stop) => stop.mm));
  });

  it('온다 — 점의 수가 적힌 비율(약 20%, 약 80%)과 같다', () => {
    const { dermis, fat } = lifting.onda.detail.mechanism.energySplit;
    const total = onda.ENERGY.dermis.length + onda.ENERGY.fat.length;
    expect([dermis.value, fat.value]).toEqual([onda.ENERGY.dermis, onda.ENERGY.fat].map((dots) => `약 ${(dots.length / total) * 100}%`));
  });

  it('써마지 세 단계, 온다 네 단계, 실리프팅 장점 네 가지마다 장면이 있다', () => {
    covers(THERMAGE_ROWS, THERMAGE_DWELL, lifting.thermage.detail.about.rfPrinciple.steps.length);
    covers(ONDA_ROWS, ONDA_DWELL, lifting.onda.detail.mechanism.steps.length);
    covers(THREAD_ROWS, THREAD_DWELL, 4);
  });

  it('제모 — 자에 적힌 두 파장이 글과 같고, 755nm 는 얕은 곳, 1064nm 는 깊은 곳에 닿는다', () => {
    const { wavelengthIllustration: hair, intellitrakFeatures } = lasers.hairRemoval.detail;
    [hair.wavelength755, hair.wavelength1064].forEach((title, i) => expect(title).toContain(WAVES[i]));
    expect(laser.REACH[0].d).toBeLessThan(laser.REACH[1].d);
    // 털뿌리는 그 파장이 닿는 깊이에 있다
    laser.FOLLICLES.forEach((hairRoot, i) => expect(Math.abs(hairRoot.root[1] - laser.REACH[i].d)).toBeLessThan(5));
    covers(SWEEP_ROWS, SWEEP_DWELL, WAVES.length);
    covers(TRACK_ROWS, TRACK_DWELL, intellitrakFeatures.length);
  });

  it('혈관 — 그림도 글도 1064nm 하나만 말한다', () => {
    const { title, subtitle, deep1064, ndyag } = lasers.vascular.detail.dualWavelength;
    [title, subtitle, deep1064, ndyag.title].forEach((text) => expect(text).toContain(WAVES[1]));
    expect(JSON.stringify(lasers.vascular.detail.dualWavelength)).not.toContain(WAVES[0]);
    covers(VESSEL_ROWS, VESSEL_DWELL, 1);
  });

  it('IntelliTrak — 이웃한 조사 원은 맞닿기만 하고, 글처럼 겹치거나 비는 곳이 없다', () => {
    const { xs, r } = pigment.SPOTS;
    expect(xs.slice(1).map((x, i) => x - xs[i])).toEqual(xs.slice(1).map(() => r * 2));
  });

  it('토닝 세 가지 효과, 나노초와 피코초마다 장면이 있다', () => {
    covers(TONING_ROWS, TONING_DWELL, lasers.skintone.detail.toningSection.effects.length);
    covers(PICO_ROWS, PICO_DWELL, 2);
  });
});

describe('그림 파일', () => {
  it('쓰는 그림이 모두 있고 쓰지 않는 그림은 없다', () => {
    const models = [ulthera, shurink, thermage, onda, thread, laser, pigment, skintone].flatMap(({ MODEL }) => [MODEL.skin, MODEL.tool]);
    // 레이저 네 페이지는 기구 그림 하나를 함께 쓴다
    const used = [...new Set([BENCH, ARM, thread.MODEL.arm, shurink.MODEL.cartridge, ...models])].map((src) => path.basename(src));
    expect(readdirSync(path.join(root, 'public/images/lifting/figures')).sort()).toEqual(used.sort());
    expect(existsSync(path.join(root, 'public', BENCH))).toBe(true);
  });

  // 그림만 손으로 고치거나 globals.css 의 색만 바꾸면 어긋난다 → npm run build:figures
  it('커밋된 그림과 좌표가 scripts/iso-figures 에서 나온 그대로다', () => {
    expect(() => execFileSync(process.execPath, ['scripts/iso-figures/build.mjs', '--check'], { cwd: root, stdio: 'pipe' })).not.toThrow();
  });
});

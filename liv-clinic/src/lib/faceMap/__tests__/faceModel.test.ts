import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { turnMatrix, turnedPoint } from '@/components/sections/FaceMap/faceGl';
import { FACE_MODEL_URL, FRAME, parseFaceModel, surfacePoint } from '../faceModel';
import { FACE_ZONES } from '../zones';

/** 꼭짓점 세 개, 삼각형 둘짜리 모형 파일. 값은 head3d.py 의 export 처럼 차이로 적는다 */
function tiny({ version = 2, extra = 0 } = {}): ArrayBuffer {
  const quant = 10;
  const vertexCount = 3;
  const levelBytes = vertexCount * 7 + 1;
  const buffer = new ArrayBuffer(40 + vertexCount * 14 + levelBytes + 12 + 2 + extra);
  const view = new DataView(buffer);
  view.setUint32(0, 0x4656494c, true);
  view.setUint32(4, version, true);
  view.setUint32(8, vertexCount, true);
  view.setUint32(12, 2, true);
  view.setUint32(16, 1, true);
  [540, 675, 100].forEach((value, i) => view.setFloat32(20 + i * 4, value, true));
  view.setFloat32(32, quant, true);
  // 옆모습 사진은 100×200
  view.setUint16(36, 100, true);
  view.setUint16(38, 200, true);
  let offset = 40;
  const write = (values: number[], scale = quant) => {
    for (const value of values) {
      view.setInt16(offset, value * scale, true);
      offset += 2;
    }
  };
  // 좌표 (100, 200, 50), (300, 200, 80), (200, 400, -20) 을 앞 꼭짓점과의 차로
  write([100, 200, 50, 200, 0, 30, -100, 200, -100]);
  // 정면 사진 자리: 셋째 꼭짓점만 좌표에서 (-50, 10) 벗어난 자리를 빌렸다
  write([0, 0, 0, 0, -50, 10]);
  // 옆모습 사진 자리 (10, 20), (60, 20), (40, 90) 을 앞 꼭짓점과의 차로
  write([10, 20, 50, 0, -20, 70]);
  const levels = [255, 255, 51, 0, 128, 255, 128, 128, 64, 128, 128, 128, 128, 128, 192];
  levels.forEach((value, i) => view.setUint8(offset + i, value));
  [0, 127, -127, 0, 90, 90].forEach((value, i) => view.setInt8(offset + vertexCount * 5 + i, value));
  offset += levelBytes;
  // 삼각형 (0, 1, 2), (1, 2, 2)
  [0, 1, 2, 1, 1, 1].forEach((value) => {
    view.setUint16(offset, value, true);
    offset += 2;
  });
  view.setUint16(offset, 1, true);
  return buffer;
}

describe('3D 얼굴 모형 파일', () => {
  it('좌표, 두 사진의 자리, 보이는 정도, 살빛, 삼각형, 기준점을 읽는다', () => {
    const model = parseFaceModel(tiny());
    expect([...model.positions]).toEqual([100, 200, 50, 300, 200, 80, 200, 400, -20]);
    expect(model.uvs[0]).toBeCloseTo(100 / FRAME.width);
    expect(model.uvs[1]).toBeCloseTo(200 / FRAME.height);
    expect(model.uvs[4]).toBeCloseTo(150 / FRAME.width);
    expect(model.uvs[5]).toBeCloseTo(410 / FRAME.height);
    expect([...model.sideUvs].map((value) => Math.round(value * 100))).toEqual([10, 10, 60, 10, 40, 45]);
    expect([...model.alphas].map((value) => Math.round(value * 100))).toEqual([100, 100, 20]);
    expect([...model.sideAlphas].map((value) => Math.round(value * 100))).toEqual([0, 50, 100]);
    expect([...model.sideGains]).toEqual([1, 1, 1, 1, 1, 1, 0.5, 1, 1.5]);
    expect([...model.sides]).toEqual([0, 127, -127, 0, 90, 90]);
    expect([...model.triangles]).toEqual([0, 1, 2, 1, 2, 2]);
    expect([...model.dots]).toEqual([1]);
    expect(model.pivot).toEqual([540, 675, 100]);
  });
  it('형식이나 길이가 다르면 읽지 않는다', () => {
    expect(() => parseFaceModel(new ArrayBuffer(8))).toThrow();
    expect(() => parseFaceModel(tiny({ version: 1 }))).toThrow();
    expect(() => parseFaceModel(tiny({ extra: 2 }))).toThrow();
  });
  it('사진의 한 점에 놓인 표면의 깊이는 정면에서 보이는 꼭짓점에서만 찾는다', () => {
    const model = parseFaceModel(tiny());
    // 세 번째 꼭짓점이 가장 가깝지만 거의 투명하다
    expect(surfacePoint(model, 200 / FRAME.width, 390 / FRAME.height)[2]).not.toBe(-20);
    expect(surfacePoint(model, 110 / FRAME.width, 200 / FRAME.height)).toEqual([110, 200, 50]);
  });

  const file = path.join(process.cwd(), 'public', FACE_MODEL_URL);
  const raw = zlib.gunzipSync(fs.readFileSync(file));
  const model = parseFaceModel(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  it('공개 폴더의 모형 파일을 읽을 수 있고 200KB 를 넘지 않는다', () => {
    expect(fs.statSync(file).size).toBeLessThan(200_000);
    expect(model.alphas.length).toBeGreaterThan(5000);
    expect(model.triangles.length % 3).toBe(0);
    expect(model.dots.length).toBeGreaterThan(300);
  });
  it('귀와 머리 옆처럼 정면 사진에 없는 곳에는 옆모습 사진이 입혀진다', () => {
    let sideOnly = 0;
    for (let i = 0; i < model.alphas.length; i++) if (model.alphas[i] < 0.05 && model.sideAlphas[i] > 0.9) sideOnly++;
    expect(sideOnly).toBeGreaterThan(1000);
    for (const value of model.sideUvs) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
    // 살빛을 맞추는 값은 사진을 뒤집을 만큼 크거나 작지 않다
    for (const value of model.sideGains) {
      expect(value).toBeGreaterThan(0.3);
      expect(value).toBeLessThan(1.8);
    }
  });
  it('얼굴을 돌리지 않으면 모든 곳에 정면 사진만 보인다', () => {
    // 정면에서는 faceGl.ts 의 늘어난 배율이 1 이하라 옆모습 사진으로 바뀌지 않는다
    for (let i = 0; i < model.sides.length; i += 2) {
      const [x, z] = [model.sides[i] / 127, model.sides[i + 1] / 127];
      expect(z).toBeGreaterThanOrEqual(0);
      expect(z / Math.max(z, 0.08)).toBeLessThanOrEqual(1);
      expect(Math.hypot(x, z)).toBeCloseTo(1, 1);
    }
  });
  it('부위마다 화면 가운데에 둘 점이 얼굴 위에 있다', () => {
    for (const { id, pose } of FACE_ZONES) {
      const [x, y, z] = surfacePoint(model, pose.focus[0], pose.focus[1]);
      expect(x, id).toBeCloseTo(pose.focus[0] * FRAME.width);
      expect(y, id).toBeCloseTo(pose.focus[1] * FRAME.height);
      // 얼굴 앞쪽 표면은 머리의 축보다 카메라 쪽에 있다
      expect(z, id).toBeGreaterThan(model.pivot[2]);
    }
  });
});

describe('얼굴을 돌리는 계산', () => {
  const pivot = [0, 0, 0] as const;
  it('돌리지 않으면 제자리다', () => {
    // -0 과 0 을 같게 본다
    expect([...turnMatrix(0, 0)].map((value) => value + 0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(turnedPoint([3, 4, 5], pivot, 0, 0)).toEqual([3, 4]);
  });
  it('좌우로 돌리면 앞쪽 점이 화면 오른쪽으로 간다', () => {
    const [x, y] = turnedPoint([0, 0, 100], pivot, 30, 0);
    expect(x).toBeCloseTo(50);
    expect(y).toBeCloseTo(0);
  });
  it('위로 들면 앞쪽 점이 화면 위로 간다', () => {
    const [x, y] = turnedPoint([0, 0, 100], pivot, 0, 30);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(-50);
  });
  it('축을 지나는 점은 돌려도 그대로다', () => {
    const [x, y] = turnedPoint([540, 675, 100], [540, 675, 100], 25, -10);
    expect([x, y]).toEqual([540, 675]);
  });
});

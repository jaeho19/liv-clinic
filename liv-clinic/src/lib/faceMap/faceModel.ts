/**
 * 브라우저가 직접 그리는 3D 얼굴의 모형 파일을 읽는다.
 * 파일은 scripts/face-scan/head3d.py 의 export 가 만든다(gzip). 가상 인물의 정면 사진과 옆모습 사진에 Google GNM Head 형상을 맞춘 것이다.
 *
 * 머리말 40바이트: 'LIVF', 판(2), 꼭짓점 수, 삼각형 수, 기준점 수, 축 x·y·z, 좌표 배율, 옆모습 사진의 너비와 높이(uint16 둘)
 * 그 뒤(모두 리틀 엔디언):
 *   좌표 int16×3           앞 꼭짓점과의 차
 *   정면 사진 자리 int16×2   좌표(x, y)와의 차
 *   옆모습 사진 자리 int16×2 앞 꼭짓점과의 차
 *   1바이트 값 일곱 줄      정면 사진이 보이는 정도, 옆모습 사진이 보이는 정도, 옆모습 사진에 곱할 색(빨강·초록·파랑) ×128,
 *                          옆으로 돌아선 정도 x·z ×127(짝수 길이로 채움)
 *   삼각형 uint16×3         (첫 꼭짓점 − 앞 삼각형의 첫 꼭짓점, 둘째 − 첫째, 셋째 − 첫째)
 *   기준점 uint16
 * 차이만 적은 것은 gzip 으로 더 잘 줄어들게 하려는 것이다.
 */

/** 좌표의 기준이 되는 화면 크기. 분석 영상을 그릴 때의 크기와 같다(scripts/face-scan/render.py 의 W, H) */
export const FRAME = { width: 1080, height: 1350 } as const;

/** 모양이 바뀌면 파일 이름의 판 번호를 올린다. 브라우저가 1년 동안 저장한다 */
export const FACE_MODEL_URL = '/models/face-head-v2.bin';
/** 얼굴에 입히는 정면 사진 */
export const FACE_PHOTO_URL = '/images/face-scan/head-texture.webp';
/** 얼굴을 돌렸을 때 귀와 머리 옆에 입히는 옆모습 사진(쓰는 부분만 자른 것) */
export const FACE_SIDE_URL = '/images/face-scan/head-side.webp';

export interface FaceModel {
  /** x, y 는 화면 좌표(FRAME 기준), z 는 깊이이고 카메라 쪽이 양수다 */
  positions: Float32Array;
  /** 정면 사진 안의 자리(0~1) */
  uvs: Float32Array;
  /** 옆모습 사진 안의 자리(0~1). 사진에 찍히지 않은 반대쪽에는 좌우 짝의 자리가 들어 있어 같은 사진이 뒤집혀 입혀진다 */
  sideUvs: Float32Array;
  /** 꼭짓점에 정면 사진이 보이는 정도(0~1). 정면 사진에 없던 옆과 뒤는 0이다 */
  alphas: Float32Array;
  /** 꼭짓점에 옆모습 사진이 보이는 정도(0~1) */
  sideAlphas: Float32Array;
  /** 옆모습 사진에 곱할 색(빨강, 초록, 파랑). 두 사진의 살빛을 맞춘다 */
  sideGains: Float32Array;
  /**
   * 꼭짓점이 머리의 세로축에서 어느 쪽에 있는지(x, z 방향에 127을 곱한 값). 정면이 (0, 127), 귀 쪽이 (±127, 0)이다.
   * 얼굴을 돌릴 때 정면 사진이 늘어나는 옆면을 옆모습 사진으로 바꾸는 데 쓴다
   */
  sides: Int8Array;
  triangles: Uint16Array;
  /** 기준점으로 찍을 꼭짓점 번호 */
  dots: Uint16Array;
  /** 얼굴을 돌리는 축이 지나는 점 */
  pivot: readonly [number, number, number];
}

const HEADER = 40;
const MAGIC = 0x4656494c; // 'LIVF'
const VERSION = 2;
/** 꼭짓점마다 1바이트씩 적는 값의 수 */
const LEVELS = 7;

export function parseFaceModel(buffer: ArrayBuffer): FaceModel {
  if (buffer.byteLength < HEADER) throw new Error('모형 파일이 너무 짧다');
  const head = new DataView(buffer, 0, HEADER);
  if (head.getUint32(0, true) !== MAGIC || head.getUint32(4, true) !== VERSION) throw new Error('모형 파일의 형식이나 판이 다르다');
  const vertexCount = head.getUint32(8, true);
  const triangleCount = head.getUint32(12, true);
  const dotCount = head.getUint32(16, true);
  const pivot = [head.getFloat32(20, true), head.getFloat32(24, true), head.getFloat32(28, true)] as const;
  const quant = head.getFloat32(32, true);
  const sideWidth = head.getUint16(36, true);
  const sideHeight = head.getUint16(38, true);
  const levelBytes = vertexCount * LEVELS + ((vertexCount * LEVELS) % 2);
  const need = HEADER + vertexCount * 14 + levelBytes + triangleCount * 6 + dotCount * 2;
  if (!(quant > 0) || !sideWidth || !sideHeight || buffer.byteLength !== need) throw new Error('모형 파일의 길이가 맞지 않는다');

  const data = new DataView(buffer);
  let offset = HEADER;
  // 좌표: 앞 꼭짓점과의 차를 더해 간다. 정면 사진 자리는 좌표에서 벗어난 만큼만 적혀 있다
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const at = [0, 0, 0];
  for (let i = 0; i < vertexCount; i++) {
    for (let k = 0; k < 3; k++) {
      at[k] += data.getInt16(offset + (i * 3 + k) * 2, true);
      positions[i * 3 + k] = at[k] / quant;
    }
    const shift = offset + vertexCount * 6 + i * 4;
    uvs[i * 2] = (at[0] + data.getInt16(shift, true)) / quant / FRAME.width;
    uvs[i * 2 + 1] = (at[1] + data.getInt16(shift + 2, true)) / quant / FRAME.height;
  }
  offset += vertexCount * 10;
  const sideUvs = new Float32Array(vertexCount * 2);
  const beside = [0, 0];
  for (let i = 0; i < vertexCount; i++) {
    beside[0] += data.getInt16(offset + i * 4, true);
    beside[1] += data.getInt16(offset + i * 4 + 2, true);
    sideUvs[i * 2] = beside[0] / quant / sideWidth;
    sideUvs[i * 2 + 1] = beside[1] / quant / sideHeight;
  }
  offset += vertexCount * 4;
  const levels = new Uint8Array(buffer, offset, vertexCount * LEVELS);
  const alphas = new Float32Array(vertexCount);
  const sideAlphas = new Float32Array(vertexCount);
  const sideGains = new Float32Array(vertexCount * 3);
  for (let i = 0; i < vertexCount; i++) {
    alphas[i] = levels[i] / 255;
    sideAlphas[i] = levels[vertexCount + i] / 255;
    for (let k = 0; k < 3; k++) sideGains[i * 3 + k] = levels[vertexCount * (2 + k) + i] / 128;
  }
  const sides = new Int8Array(buffer.slice(offset + vertexCount * 5, offset + vertexCount * 7));
  offset += levelBytes;
  const triangles = new Uint16Array(triangleCount * 3);
  let first = 0;
  for (let i = 0; i < triangleCount; i++) {
    first += data.getUint16(offset + i * 6, true);
    triangles[i * 3] = first;
    triangles[i * 3 + 1] = first + data.getUint16(offset + i * 6 + 2, true);
    triangles[i * 3 + 2] = first + data.getUint16(offset + i * 6 + 4, true);
  }
  offset += triangleCount * 6;
  const dots = new Uint16Array(dotCount);
  for (let i = 0; i < dotCount; i++) dots[i] = data.getUint16(offset + i * 2, true);
  for (const index of triangles) if (index >= vertexCount) throw new Error('삼각형이 없는 꼭짓점을 가리킨다');
  for (const index of dots) if (index >= vertexCount) throw new Error('기준점이 없는 꼭짓점을 가리킨다');

  return { positions, uvs, sideUvs, alphas, sideAlphas, sideGains, sides, triangles, dots, pivot };
}

/** 모형 파일을 받아 gzip 을 풀고 읽는다 */
export async function loadFaceModel(signal?: AbortSignal): Promise<FaceModel> {
  const response = await fetch(FACE_MODEL_URL, { signal });
  if (!response.ok || !response.body) throw new Error(`모형 파일을 받지 못했다: ${response.status}`);
  const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
  return parseFaceModel(await new Response(plain).arrayBuffer());
}

/** 사진의 한 점(비율 x, y)에 놓인 얼굴 표면의 3D 자리. 정면에서 보이는 꼭짓점 가운데 가장 가까운 것을 쓴다 */
export function surfacePoint(model: FaceModel, x: number, y: number): [number, number, number] {
  const px = x * FRAME.width;
  const py = y * FRAME.height;
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < model.alphas.length; i++) {
    if (model.alphas[i] <= 0.5) continue;
    const distance = (model.positions[i * 3] - px) ** 2 + (model.positions[i * 3 + 1] - py) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best < 0 ? [px, py, model.pivot[2]] : [px, py, model.positions[best * 3 + 2]];
}

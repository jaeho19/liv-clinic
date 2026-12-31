/**
 * 3D 얼굴을 WebGL2 로 직접 그린다. React 를 모른다.
 * 분석 영상 속 3D 장면(scripts/face-scan/head3d.py)과 같은 계산이라 영상에서 이쪽으로 넘어가도 얼굴이 같은 자리에 있다:
 * 호두색 바탕, 정면 사진을 입힌 얼굴, 깊이 등고선, 기준점. 부위를 고르면 그 부위의 표시를 얼굴 위에 겹친다.
 * 얼굴을 돌리면 정면 사진이 늘어나는 옆면(귀, 머리 옆, 목 옆)은 옆모습 사진으로 바뀐다.
 */
import { FRAME, type FaceModel } from '@/lib/faceMap/faceModel';

export interface FaceView {
  /** 좌우(도). 양수면 얼굴이 화면 오른쪽을 본다 */
  yaw: number;
  /** 위아래(도). 양수면 위를 본다 */
  pitch: number;
  zoom: number;
  /** 화면 가운데에 둘 얼굴 표면의 점. 없으면 머리의 축을 중심으로 그 자리에서 돈다 */
  focus: readonly [number, number, number] | null;
  /** 등고선과 기준점의 세기(0~1) */
  lines: number;
  /** 초점을 화면 가운데보다 위에 두는 정도(화면 높이에 대한 비율). 휴대폰은 화면 아래쪽을 글이 덮어 얼굴을 올려 그린다 */
  lift?: number;
}

export interface FaceGl {
  /** 목표 자세를 정한다. 부드럽게 따라가고, quick 이면 손가락을 바로 따라간다 */
  aim(view: FaceView, quick?: boolean): void;
  /** 얼굴 위에 겹칠 부위 표시. null 이면 지운다 */
  mark(image: TexImageSource | null): void;
  resize(): void;
  dispose(): void;
}

export interface FaceColors {
  walnut: readonly [number, number, number];
  linen: readonly [number, number, number];
  lamp: readonly [number, number, number];
}

/**
 * 정면 사진에서 비스듬히 찍힌 옆면(귀, 머리 옆)은 카메라 쪽으로 돌아올수록 사진이 늘어난다.
 * 늘어난 배율이 앞의 값을 넘으면 옆모습 사진으로 바뀌기 시작하고 뒤의 값이면 다 바뀐다. head3d.py 의 STRETCH 와 같아야 한다
 */
export const STRETCH = [1.3, 1.8] as const;
/** 등고선 사이의 깊이(영상 픽셀). head3d.py 의 contours 와 같다 */
const CONTOUR_GAP = 22;

const VERTEX = `#version 300 es
in vec3 aPos;
in vec2 aUv;
in vec2 aUv2;
in vec2 aLevel;
in vec3 aGain;
in vec2 aSide;
uniform mat3 uTurn;
uniform vec2 uYaw;
uniform vec3 uPivot;
uniform vec2 uCentre;
uniform vec2 uHalf;
uniform float uZoom;
uniform float uLift;
uniform float uPoint;
out vec2 vUv;
out vec2 vUv2;
out float vFront;
out float vOther;
out vec3 vGain;
out float vDepth;
void main() {
  vec3 p = uTurn * (aPos - uPivot) + uPivot;
  vec2 q = (p.xy - uCentre) * uZoom + uHalf - vec2(0.0, uLift);
  // 기준점은 얼굴 표면보다 살짝 앞에 찍는다
  float near = uPoint > 0.0 ? 0.004 : 0.0;
  gl_Position = vec4(q.x / uHalf.x - 1.0, 1.0 - q.y / uHalf.y, -(p.z - uPivot.z) / 900.0 - near, 1.0);
  gl_PointSize = uPoint;
  // 좌우로 돌렸을 때 이 자리의 정면 사진이 얼마나 늘어나는가(uYaw 는 좌우 각도의 sin, cos). 많이 늘어나면 옆모습 사진을 쓴다
  float stretch = (uYaw.y * aSide.y - uYaw.x * aSide.x) / max(aSide.y, 0.08);
  float turn = smoothstep(${STRETCH[0].toFixed(2)}, ${STRETCH[1].toFixed(2)}, stretch);
  vUv = aUv;
  vUv2 = aUv2;
  vFront = aLevel.x * (1.0 - turn);
  vOther = aLevel.y * turn;
  vGain = aGain;
  vDepth = p.z;
}`;

const FACE = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vUv2;
in float vFront;
in float vOther;
in vec3 vGain;
in float vDepth;
uniform sampler2D uPhoto;
uniform sampler2D uSide;
uniform sampler2D uMark;
uniform float uMarkMix;
uniform float uLines;
uniform float uScale;
uniform vec3 uLamp;
out vec4 outColor;
void main() {
  // 사진과 부위 표시는 색에 덮는 정도를 미리 곱해서 올린 것이다
  vec4 photo = texture(uPhoto, vUv) * vFront;
  vec4 other = texture(uSide, vUv2);
  // 옆모습 사진은 살빛을 정면 사진에 맞춰 곱한다
  other = vec4(min(other.rgb * vGain, vec3(other.a)), other.a) * vOther;
  float cover = photo.a + other.a;
  if (cover < 0.004) discard;
  vec3 color = photo.rgb + other.rgb;
  // 같은 깊이를 잇는 등고선. uScale 은 영상 1픽셀이 화면에서 몇 픽셀인지다.
  // 영상은 크게 그린 뒤 줄여서 선이 가늘고 옅다. 여기서는 선의 반 굵기를 영상 0.5픽셀로 잡아 그 굵기에 맞춘다
  float d = vDepth / ${CONTOUR_GAP.toFixed(1)};
  float slope = max(fwidth(d), 0.0001);
  float away = abs(fract(d - 0.5) - 0.5) / slope;
  float reach = 0.5 * uScale;
  float line = max(0.0, min(away + 0.5, reach) - max(away - 0.5, -reach));
  // 아주 가파른 곳(윤곽 끝)은 선이 뭉치므로 덜어 낸다
  line *= clamp(1.6 - slope * uScale * 2.2, 0.0, 1.0) * clamp(cover * 1.4 - 0.2, 0.0, 1.0);
  color = mix(color, uLamp * cover, line * 0.5 * uLines);
  // 부위 표시는 정면 사진의 좌표로 그린 것이라 옆모습 사진으로 바뀐 곳에서는 걷는다
  float share = uMarkMix * photo.a / cover;
  vec4 mark = texture(uMark, vUv);
  color = color * (1.0 - mark.a * share) + mark.rgb * (share * cover);
  outColor = vec4(color, cover);
}`;

const DOT = `#version 300 es
precision highp float;
in float vFront;
in float vOther;
uniform vec3 uLinen;
uniform float uLines;
out vec4 outColor;
void main() {
  float cover = (1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5))) * 0.8 * uLines * smoothstep(0.35, 0.65, vFront + vOther);
  outColor = vec4(uLinen * cover, cover);
}`;

const BACK_VERTEX = `#version 300 es
out vec2 vAt;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vAt = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// scripts/face-scan/matte.py 의 backdrop 과 같은 바탕
const BACK = `#version 300 es
precision highp float;
in vec2 vAt;
uniform vec3 uWalnut;
out vec4 outColor;
void main() {
  vec2 d = (vAt - vec2(0.5, 0.38)) / vec2(0.55, 0.5);
  outColor = vec4(uWalnut * (0.55 + 0.95 * exp(-dot(d, d))), 1.0);
}`;

/** 꼭짓점 입력의 자리. 얼굴과 기준점이 같은 꼭짓점 묶음을 쓴다 */
const INPUTS = ['aPos', 'aUv', 'aUv2', 'aLevel', 'aGain', 'aSide'] as const;

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    gl.attachShader(made, shader);
  }
  INPUTS.forEach((name, index) => gl.bindAttribLocation(made, index, name));
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? 'program');
  return made;
}

function uniforms<Name extends string>(gl: WebGL2RenderingContext, of: WebGLProgram, names: readonly Name[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(of, name)])) as Record<Name, WebGLUniformLocation | null>;
}

function texture(gl: WebGL2RenderingContext, image: TexImageSource | null): WebGLTexture {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  // 가장자리에서 투명한 점의 색이 번지지 않게 덮는 정도를 미리 곱해서 올린다
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  if (image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return made;
}

/** 얼굴을 돌리는 행렬(위아래 × 좌우). 셰이더에 넘기려고 열 순서로 적는다 */
export function turnMatrix(yaw: number, pitch: number): Float32Array {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  const [cy, sy, cp, sp] = [Math.cos(y), Math.sin(y), Math.cos(p), Math.sin(p)];
  // 행으로 쓰면 [cy, 0, sy], [sp·sy, cp, -sp·cy], [-cp·sy, sp, cp·cy]
  return new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
}

/** 돌린 뒤 화면에서 그 점이 놓이는 자리(x, y) */
export function turnedPoint(point: readonly [number, number, number], pivot: readonly [number, number, number], yaw: number, pitch: number): [number, number] {
  const m = turnMatrix(yaw, pitch);
  const [x, y, z] = [point[0] - pivot[0], point[1] - pivot[1], point[2] - pivot[2]];
  return [m[0] * x + m[3] * y + m[6] * z + pivot[0], m[1] * x + m[4] * y + m[7] * z + pivot[1]];
}

/** 그릴 수 없으면(WebGL2 없음 등) null */
export function createFaceGl(
  canvas: HTMLCanvasElement,
  model: FaceModel,
  photo: TexImageSource,
  side: TexImageSource,
  colors: FaceColors,
  onLost: () => void,
): FaceGl | null {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;

  let face: WebGLProgram;
  let dot: WebGLProgram;
  let back: WebGLProgram;
  try {
    face = program(gl, VERTEX, FACE);
    dot = program(gl, VERTEX, DOT);
    back = program(gl, BACK_VERTEX, BACK);
  } catch {
    return null;
  }
  const shared = ['uTurn', 'uYaw', 'uPivot', 'uCentre', 'uHalf', 'uZoom', 'uLift', 'uPoint', 'uLines'] as const;
  const faceAt = uniforms(gl, face, [...shared, 'uPhoto', 'uSide', 'uMark', 'uMarkMix', 'uScale', 'uLamp']);
  const dotAt = uniforms(gl, dot, [...shared, 'uLinen']);
  const backAt = uniforms(gl, back, ['uWalnut']);

  const buffer = (target: number, data: ArrayBufferView) => {
    const made = gl.createBuffer();
    gl.bindBuffer(target, made);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return made;
  };
  // 꼭짓점마다 정면 사진과 옆모습 사진이 보이는 정도를 한 쌍으로 넘긴다
  const levelPairs = new Float32Array(model.alphas.length * 2);
  for (let i = 0; i < model.alphas.length; i++) {
    levelPairs[i * 2] = model.alphas[i];
    levelPairs[i * 2 + 1] = model.sideAlphas[i];
  }
  const positions = buffer(gl.ARRAY_BUFFER, model.positions);
  const uvs = buffer(gl.ARRAY_BUFFER, model.uvs);
  const sideUvs = buffer(gl.ARRAY_BUFFER, model.sideUvs);
  const levels = buffer(gl.ARRAY_BUFFER, levelPairs);
  const gains = buffer(gl.ARRAY_BUFFER, model.sideGains);
  const sides = buffer(gl.ARRAY_BUFFER, model.sides);

  /** 꼭짓점 묶음: 같은 꼭짓점 자료에 삼각형 또는 기준점 번호를 붙인다 */
  const bundle = (indices: Uint16Array) => {
    const made = gl.createVertexArray();
    gl.bindVertexArray(made);
    const inputs: readonly (readonly [WebGLBuffer | null, number, number, boolean])[] = [
      [positions, 3, gl.FLOAT, false],
      [uvs, 2, gl.FLOAT, false],
      [sideUvs, 2, gl.FLOAT, false],
      [levels, 2, gl.FLOAT, false],
      [gains, 3, gl.FLOAT, false],
      [sides, 2, gl.BYTE, true],
    ];
    inputs.forEach(([source, size, type, normalized], index) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, source);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, type, normalized, 0, 0);
    });
    const index = buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bindVertexArray(null);
    return [made, index] as const;
  };
  const [mesh, triangles] = bundle(model.triangles);
  const [points, dots] = bundle(model.dots);

  const photoTexture = texture(gl, photo);
  const sideTexture = texture(gl, side);
  let markTexture = texture(gl, null);

  const half = [FRAME.width / 2, FRAME.height / 2] as const;
  // 지금 값과 목표 값: 좌우, 위아래, 배율, 초점(x, y, z), 초점을 따르는 정도, 선의 세기, 위로 올리는 정도
  const now = [0, 0, 1, half[0], half[1], model.pivot[2], 0, 1, 0];
  let goal = [...now];
  let pace = 0.16;
  let markNow = 0;
  let markGoal = 0;
  let pending: TexImageSource | null | undefined;
  let frame = 0;
  let last = 0;
  let disposed = false;

  const draw = () => {
    const [yaw, pitch, zoom, fx, fy, fz, follow, lines, lift] = now;
    const [tx, ty] = turnedPoint([fx, fy, fz], model.pivot, yaw, pitch);
    const centre = [half[0] + (tx - half[0]) * follow, half[1] + (ty - half[1]) * follow];
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(back);
    gl.uniform3f(backAt.uWalnut, ...colors.walnut);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const turn = turnMatrix(yaw, pitch);
    const radians = (yaw * Math.PI) / 180;
    const scale = canvas.width / FRAME.width;
    for (const [each, at, point] of [
      [face, faceAt, 0],
      [dot, dotAt, Math.max(1.6, scale * 4.6 * Math.sqrt(zoom))],
    ] as const) {
      gl.useProgram(each);
      gl.uniformMatrix3fv(at.uTurn, false, turn);
      gl.uniform2f(at.uYaw, Math.sin(radians), Math.cos(radians));
      gl.uniform3f(at.uPivot, ...model.pivot);
      gl.uniform2f(at.uCentre, centre[0], centre[1]);
      gl.uniform2f(at.uHalf, half[0], half[1]);
      gl.uniform1f(at.uZoom, zoom);
      gl.uniform1f(at.uLift, lift * FRAME.height);
      gl.uniform1f(at.uPoint, point);
      gl.uniform1f(at.uLines, lines);
    }
    gl.useProgram(face);
    gl.uniform3f(faceAt.uLamp, ...colors.lamp);
    gl.uniform1f(faceAt.uMarkMix, markNow);
    gl.uniform1f(faceAt.uScale, scale);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, photoTexture);
    gl.uniform1i(faceAt.uPhoto, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, markTexture);
    gl.uniform1i(faceAt.uMark, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sideTexture);
    gl.uniform1i(faceAt.uSide, 2);
    gl.bindVertexArray(mesh);
    gl.drawElements(gl.TRIANGLES, model.triangles.length, gl.UNSIGNED_SHORT, 0);

    gl.useProgram(dot);
    gl.uniform3f(dotAt.uLinen, ...colors.linen);
    gl.bindVertexArray(points);
    gl.drawElements(gl.POINTS, model.dots.length, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  };

  const step = (time: number) => {
    frame = 0;
    if (disposed) return;
    const elapsed = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
    last = time;
    const ease = 1 - Math.exp(-elapsed / pace);
    let moving = false;
    for (let i = 0; i < now.length; i++) {
      const gap = goal[i] - now[i];
      if (Math.abs(gap) > 0.0005) {
        now[i] += gap * ease;
        moving = true;
      } else now[i] = goal[i];
    }
    // 부위 표시는 먼저 걷고 새 그림으로 바꾼 뒤 다시 드러낸다
    if (pending !== undefined) {
      markNow = Math.max(0, markNow - elapsed / 0.18);
      if (markNow === 0) {
        gl.deleteTexture(markTexture);
        gl.activeTexture(gl.TEXTURE1);
        markTexture = texture(gl, pending);
        markGoal = pending ? 1 : 0;
        pending = undefined;
      }
      moving = true;
    } else if (markNow !== markGoal) {
      markNow = markGoal > markNow ? Math.min(markGoal, markNow + elapsed / 0.3) : Math.max(markGoal, markNow - elapsed / 0.18);
      moving = true;
    }
    draw();
    if (moving) wake();
    else last = 0;
  };
  const wake = () => {
    if (!frame && !disposed) frame = requestAnimationFrame(step);
  };

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    wake();
  };

  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener('webglcontextlost', lost);
  resize();

  return {
    aim(view, quick = false) {
      const focus = view.focus ?? [now[3], now[4], now[5]];
      goal = [view.yaw, view.pitch, view.zoom, focus[0], focus[1], focus[2], view.focus ? 1 : 0, view.lines, view.focus ? (view.lift ?? 0) : 0];
      pace = quick ? 0.045 : 0.16;
      wake();
    },
    mark(image) {
      pending = image;
      wake();
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', lost);
      for (const each of [positions, uvs, sideUvs, levels, gains, sides, triangles, dots]) gl.deleteBuffer(each);
      gl.deleteTexture(photoTexture);
      gl.deleteTexture(sideTexture);
      gl.deleteTexture(markTexture);
      gl.deleteVertexArray(mesh);
      gl.deleteVertexArray(points);
      for (const each of [face, dot, back]) gl.deleteProgram(each);
    },
  };
}

// 피부 단면 모형 — 시술 페이지들이 함께 쓰는 받침(스탠드), 층마다 다른 피부 블록, 시술마다 다른 핸드피스.
// 그리는 도구는 kit/iso-kit.mjs(MIT, kit/LICENSE). 세계 단위로 짓고 한 카메라로 옮겨 그린다: x 는 오른쪽 아래, y 는 왼쪽 아래, z 는 위.
import * as k from './kit/iso-kit.mjs';

/** 피부 블록의 높이. 깊이(d)는 모두 살갗에서 아래로 잰 세계 단위다. */
export const DEEP = 84;

const FOOT = 5;
const BASE_H = 11;
const TRAY_H = 10;
export const Z0 = TRAY_H;
export const ZT = Z0 + DEEP;
const zAt = (d) => ZT - d;
export const RAIL_Z = ZT + 39;
/** 핸드피스가 놓이는 자리의 y */
export const HEAD_Y = 14;
/** 핸드피스가 서는 자리(x). 가로대 윗면의 점과 같다. */
export const STOPS = [-36, -5, 26];

/** 시술 한 가지를 보여 주는 받침과 카메라 */
export const STAND = {
  P: { origin: [300, 420], scale: 1.93, azimuth: 60, elevation: 27 },
  BLK: { x0: -60, x1: 60, y0: -28, y1: 28 },
  SET: {
    w: 640, h: 570,
    base: { x: -96, y: -51, w: 172, d: 97, r: 9 },
    tray: { x: -66, y: -34, w: 132, d: 68, r: 3 },
    rail: { x: -76, y: -44, w: 130, d: 6, r: 0.8 },
    column: [-84, -41],
    prop: null,
    feet: [-76, 56],
    screws: [[-88, 38], [68, 38], [68, -43]],
    stops: STOPS,
    plate: 8,
  },
};
export const P = { ...STAND.P };
/** 피부 블록의 앞뒤와 양옆 */
export const BLK = { ...STAND.BLK };
/** 받침의 크기와 부품 자리, 그림의 크기 */
export const SET = { ...STAND.SET };
/** 여섯 시술을 나란히 놓는 긴 받침. 길이가 화면에서 덜 내려가게 카메라를 더 앞으로 돌린다. */
export const LINEUP = {
  P: { origin: [476, 389], scale: 1.66, azimuth: 74, elevation: 27 },
  BLK: { x0: -186, x1: 186, y0: -28, y1: 28 },
  SET: {
    w: 1040, h: 552,
    base: { x: -222, y: -51, w: 424, d: 97, r: 9 },
    tray: { x: -192, y: -34, w: 384, d: 68, r: 3 },
    rail: { x: -202, y: -44, w: 386, d: 6, r: 0.8 },
    column: [-210, -41],
    /** 블록 뒤에서 긴 가로대를 받치는 기둥 */
    prop: [124, -41],
    feet: [-202, -10, 182],
    screws: [[-214, 38], [194, 38], [194, -43]],
    stops: [-155, -93, -31, 31, 93, 155],
    plate: -24,
  },
};
/** 가로대가 없는 낮은 받침 — 피부 블록이 아닌 것을 올려놓는다 */
export const LOW = {
  P: { ...STAND.P, origin: [344, 380], scale: 2.5 },
  BLK: STAND.BLK,
  SET: { ...STAND.SET, h: 566 },
};
/** draw 를 하는 동안만 다른 받침과 카메라로 그린다 */
export function using(view, draw) {
  const wear = (v) => { Object.assign(P, v.P); Object.assign(BLK, v.BLK); Object.assign(SET, v.SET); };
  wear(view);
  try { return draw(); } finally { wear(STAND); }
}
export const at = (p) => k.iso(p, P);

const S = (paths, style) => k.solidSvg(paths, style);
export const L = (d, style) => k.lineSvg(d, style);
export const D = (pts, style) => k.dotsSvg(pts, style);
const mat = (name, inner) => `<g class="m-${name}">${inner}</g>`;
export const plan = (x, y, w, d, r) => ({ x, y, w, d, r });

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => `#${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
const num = (v) => { const t = v.toFixed(1).replace(/\.0$/, ''); return t === '-0' ? '0' : t; };
export const poly = (pts, close = true) => `M${pts.map((p) => p.map(num).join(' ')).join('L')}${close ? 'Z' : ''}`;
export const steps = (from, to, step) => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n); };
/** 매번 같은 그림이 나오게 씨앗이 정해진 난수 */
export const random = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/**
 * 부품 하나 = 그림(svg) + 실제 모양(shape). 모양은 --audit 때 부품끼리 겹치거나 떠 있지 않은지 재는 데 쓴다.
 * shape 는 ['slab', plan, z, h] 또는 ['cylinder', cx, cy, r, z, h].
 */
export function partsList() {
  const parts = [];
  const add = (layer, name, svg, shapes, extra = {}) => parts.push({ layer, name, svg, shapes, ...extra });
  const slab = (layer, name, material, p, z, h, { bevel = 0.5, seg = 4, tone = 'mid', inner = '', over = '', ...extra } = {}) =>
    add(layer, name, mat(material, S(k.slabOf(p, z, h, P, seg, bevel), { tone, inner }) + over), [['slab', p, z, h]], extra);
  const cylinder = (layer, name, material, [cx, cy], r, z, h, { bevel = 0, seg = 32, tone = 'mid', crease, inner = '', over = '', ...extra } = {}) =>
    add(layer, name, mat(material, S(k.cylinder(cx, cy, r, z, h, P, seg, bevel), { tone, inner, ...(crease ? { crease } : {}) }) + over), [['cylinder', cx, cy, r, z, h]], extra);
  return { parts, add, slab, cylinder };
}

/** 나사 — 테두리와 홈 */
export const screw = (x, y, z, r = 1.7) => L(k.ring(x, y, r, z, P, 16), { tone: 'mid' }) + L(k.lineOnTop([x - r * 0.7, y - r * 0.7], [x + r * 0.7, y + r * 0.7], z, P), { tone: 'mid' });

// 이름판 글자 — 사이트의 영문 글꼴(Cormorant Garamond, OFL) 윤곽선. 그림 파일 안에서는 웹 글꼴을 쓸 수 없다.
const PLATE_LETTERS = [
  [0, 'M203 543V85Q203 60 208 47Q213 34 227 30Q241 26 268 26H328Q399 26 448 66Q497 106 513 172Q514 175 519 174Q524 173 524 170Q521 139 518 96Q515 52 515 15Q515 0 500 0H32Q30 0 30 6Q30 12 32 12Q64 12 81 17Q97 22 103 37Q108 52 108 81V544Q108 573 103 588Q97 602 81 608Q64 613 32 613Q30 613 30 619Q30 625 32 625Q56 625 88 624Q120 622 155 622Q192 622 224 624Q255 625 279 625Q282 625 282 619Q282 613 279 613Q247 613 231 608Q214 602 209 587Q203 572 203 543Z'],
  [640, 'M217 81Q217 52 223 37Q228 22 244 17Q260 12 293 12Q296 12 296 6Q296 0 293 0Q268 0 237 1Q206 2 168 2Q133 2 101 1Q69 0 44 0Q41 0 41 6Q41 12 44 12Q76 12 93 17Q110 22 116 37Q121 52 121 81V544Q121 573 116 588Q110 602 93 608Q76 613 44 613Q41 613 41 619Q41 625 44 625Q69 625 101 624Q133 622 168 622Q206 622 237 624Q269 625 293 625Q296 625 296 619Q296 613 293 613Q261 613 245 607Q228 601 223 586Q217 571 217 542Z'],
  [1060, 'M666 625Q669 625 669 619Q669 613 666 613Q631 613 601 586Q571 559 552 508L357 1Q356 -3 346 -3Q337 -3 335 1L82 542Q65 578 47 596Q29 613 3 613Q0 613 0 619Q0 625 3 625Q16 625 24 624Q33 623 45 623Q58 622 79 622Q127 622 157 623Q188 623 209 624Q229 625 245 625Q248 625 248 619Q248 613 245 613Q203 613 189 592Q174 571 193 532L386 114L345 45L525 512Q542 557 527 585Q512 613 461 613Q458 613 458 619Q458 625 461 625Q488 625 513 624Q538 622 578 622Q606 622 624 624Q641 625 666 625Z'],
];

/** 뒤쪽 기둥 — 조임쇠가 감싸는 자리에서 나눠 그린다 */
function column({ slab, cylinder }, [cx, cy], layer) {
  slab(layer, 'stand.column-flange', 'steel', plan(cx - 9, cy - 8, 18, 14, 2.4), 0, 4, { over: [[-6, -5.4], [6, -5.4]].map(([a, b]) => screw(cx + a, cy + b, 4, 1.4)).join('') });
  cylinder(layer, 'stand.column-collar', 'steel', [cx, cy], 5, 4, 5);
  cylinder(layer, 'stand.column', 'steel', [cx, cy], 3.4, 9, RAIL_Z - 2 - 9, { crease: 'none' });
  const clamp = plan(cx - 7.6, cy - 7.4, 15.6, 14.8, 2.4);
  slab(layer, 'stand.clamp', 'steel', clamp, RAIL_Z - 2, 12.4, {
    bevel: 0.7,
    inner: L(k.sideSeam(clamp, RAIL_Z + 7.6, P, 4), { tone: 'lo' }),
  });
  slab(layer, 'stand.clamp-stem', 'dark', plan(cx - 1.3, clamp.y + clamp.d, 2.6, 2, 0.5), RAIL_Z + 1.6, 2.6, { bevel: 0, seg: 2 });
  slab(layer, 'stand.clamp-wing', 'brass', plan(cx - 4.6, clamp.y + clamp.d + 2, 9.2, 2.2, 1), RAIL_Z + 0.4, 5, { bevel: 0.3, seg: 3 });
  cylinder(layer, 'stand.column-top', 'steel', [cx, cy], 3.4, RAIL_Z + 10.4, 5, { crease: 'none' });
  cylinder(layer, 'stand.column-cap', 'dark', [cx, cy], 4.4, RAIL_Z + 15.4, 2.6, { bevel: 0.6 });
}

/** 나무 바닥판과 발 */
export function floor({ slab, cylinder }, layer = 'bench') {
  const BASE = SET.base;
  for (const [x, y] of [-32, 26].flatMap((y) => SET.feet.map((x) => [x, y]))) {
    cylinder(layer, 'stand.foot-pad', 'dark', [x, y], 7, -BASE_H - FOOT, 1.6);
    cylinder(layer, 'stand.foot', 'dark', [x, y], 5.4, -BASE_H - FOOT + 1.6, FOOT - 1.6);
  }
  const inset = k.insetPlan(BASE, 4.5);
  let grain = '';
  for (let i = 1; i < 14; i++) {
    const y = inset.y + (inset.d * i) / 14;
    grain += poly(steps(inset.x, inset.x + inset.w, 6).map((x) => at([x, y + 1.1 * Math.sin(x / 27 + i) * Math.sin(((x - inset.x) / inset.w) * Math.PI), 0])), false);
  }
  slab(layer, 'stand.base', 'wood', BASE, -BASE_H, BASE_H, {
    bevel: 1.4,
    seg: 8,
    inner: L(k.sideSeam(BASE, -BASE_H + 3, P, 8), { tone: 'lo' }),
    over: `<path class="grain" d="${grain}"/>${L(k.planOutline(inset, 0, P), { tone: 'lo' })}`,
  });
  for (const [x, y] of SET.screws) {
    cylinder(layer, 'stand.base-screw', 'brass', [x, y], 2.6, 0, 0.8, { seg: 20, over: L(k.lineOnTop([x - 1.8, y - 1], [x + 1.8, y + 1], 0.8, P), { tone: 'hi' }) });
  }
}

/** 받침 — 바닥판, 뒤쪽 기둥, 가로대. 어느 시술 페이지에서나 같다. */
export function bench(list, layer = 'bench') {
  const { slab, cylinder } = list;
  const RAIL = SET.rail;
  floor(list, layer);
  column(list, SET.column, layer);
  if (SET.prop) {
    const [x, y] = SET.prop;
    slab(layer, 'stand.prop-flange', 'steel', plan(x - 9, y - 8, 18, 14, 2.4), 0, 4);
    cylinder(layer, 'stand.prop', 'steel', [x, y], 3.4, 4, RAIL_Z - 2 - 4, { crease: 'none' });
    slab(layer, 'stand.prop-saddle', 'dark', plan(x - 6, y - 4.4, 12, 8.8, 1.6), RAIL_Z - 2, 2, { bevel: 0.3, seg: 3 });
  }

  // 가로대 — 윗면의 홈, 핸드피스가 서는 자리마다 멈춤 표시
  const mid = RAIL.y + RAIL.d / 2;
  slab(layer, 'stand.rail', 'steel', RAIL, RAIL_Z, 8, {
    bevel: 0.4,
    seg: 3,
    inner: L(k.sideSeam(RAIL, RAIL_Z + 2.6, P, 3), { tone: 'lo' }),
    over: D(SET.stops.map((x) => at([x, mid, RAIL_Z + 8])), { size: 1.5, tone: 'hi' }),
  });
  const stop = plan(RAIL.x + RAIL.w, RAIL.y - 1.8, 5, RAIL.d + 3.6, 1.2);
  slab(layer, 'stand.rail-stop', 'dark', stop, RAIL_Z - 1.6, 11.2, { bevel: 0.6, over: D([[2.5, 2], [2.5, stop.d - 2]].map(([a, b]) => at([stop.x + a, stop.y + b, RAIL_Z + 9.6])), { size: 0.8, tone: 'hi' }) });
}

/** 블록을 받치는 쟁반과 이름판. 왼쪽의 자보다 앞에 있어서 블록과 같은 그림에 그린다. */
export function tray({ slab }, layer = 'block') {
  const TRAY = SET.tray;
  slab(layer, 'stand.plinth', 'dark', TRAY, 0, TRAY_H - 4, { bevel: 0.6, inner: L(k.sideSeam(TRAY, 1.4, P, 4), { tone: 'lo' }) });
  slab(layer, 'stand.plinth-band', 'brass', k.insetPlan(TRAY, 1.6), TRAY_H - 4, 1.2, { bevel: 0, seg: 3 });
  slab(layer, 'stand.tray', 'dark', k.insetPlan(TRAY, 1), TRAY_H - 2.8, 2.8, { bevel: 0.5, seg: 3, over: L(k.planOutline(k.insetPlan(TRAY, 3.4), TRAY_H, P, 3), { tone: 'lo' }) });
  // 이름판은 쟁반보다 앞에 있다
  const plate = plan(SET.plate, 34.6, 48, 9.6, 1.4);
  const letter = 5.2 / 625;
  const letters = PLATE_LETTERS.map(([x, d]) => `<path transform="${k.topMatrix([plate.x + 24 + (x - 860) * letter, plate.y + 7.4], 1, P, 'x')} scale(${letter.toFixed(5)} ${(-letter).toFixed(5)})" d="${d}"/>`).join('');
  slab(layer, 'stand.name-plate', 'brass', plate, 0, 1, {
    bevel: 0.3,
    seg: 3,
    over: `${screw(plate.x + 3.6, plate.y + 4.8, 1, 1.3)}${screw(plate.x + plate.w - 3.6, plate.y + 4.8, 1, 1.3)}<g class="letters">${letters}</g>`,
  });
}

// ── 피부 블록 ───────────────────────────────────────────────

const frontWidth = () => BLK.x1 - BLK.x0;
const sideWidth = () => BLK.y1 - BLK.y0;
/** 앞면(y = y1)과 옆면(x = x1)을 이어진 한 줄 u 로 본다: 앞면의 폭까지는 앞면, 그 뒤는 옆면 */
const wall = (u, z) => (u <= frontWidth() ? [BLK.x0 + u, BLK.y1, z] : [BLK.x1, BLK.y1 - (u - frontWidth()), z]);

/** 층 경계 — 표피와 진피 사이는 잔물결, 아래로 갈수록 느슨하다. 자와 만나는 왼쪽 끝과 뒤쪽 끝에서는 눈금 높이와 같다. */
const edgeOf = (d, index) => (u) => {
  if (d === 0 || d >= DEEP) return zAt(d);
  const settle = Math.min(1, u / 14, (frontWidth() + sideWidth() - u) / 10);
  const [amp, period] = index === 1 ? [1.35, 7.1] : [1.2, 34 + index * 8];
  return zAt(d) + settle * amp * Math.sin((u / period) * Math.PI * 2 + index);
};

const SIDE = '#4a2f24';

/** 지방세포 — 층 안에 엇갈려 놓은 동그라미. [벽을 따라 잰 자리 u, 깊이 d, 반지름] */
export function fatCells(top, low, from, to, seed = 5, size = 5.2) {
  const r = random(seed);
  const rows = Math.max(1, Math.floor((low - top - 3) / (size * 2.18)));
  const pitch = (low - top - 3) / rows;
  const cells = [];
  for (let row = 0; row < rows; row++) {
    for (let u = from + size * 1.42 + (row % 2) * size * 1.23; u < to - size * 1.23; u += size * 2.48) {
      cells.push([u + (r() - 0.5) * size * 0.2, top + 1.5 + pitch * (row + 0.5) + (r() - 0.5) * size * 0.2, size * (0.94 + r() * 0.13)]);
    }
  }
  return cells;
}

/**
 * 층마다 다른 결을 가진 피부 블록. layers: [{ to(깊이), fill, kind }] 위에서 아래로.
 * live: 앞면의 결을 화면 코드가 움직이며 그리는 층 — 옆면에만 결을 넣는다.
 */
export function skinBlock({ add }, layers, layer = 'block') {
  const [WF, DF] = [frontWidth(), sideWidth()];
  const out = [];
  const tops = [0, ...layers.map((l) => l.to)];
  for (const [from, to, side] of [[0, WF, false], [WF, WF + DF, true]]) {
    layers.forEach((it, i) => {
      const top = edgeOf(tops[i], i);
      const low = edgeOf(tops[i + 1], i + 1);
      const us = steps(from, to, i === 0 || i === 1 ? 0.8 : 3);
      const fill = side ? mix(it.fill, SIDE, 0.17) : it.fill;
      out.push(`<path d="${poly([...us.map((u) => at(wall(u, top(u)))), ...[...us].reverse().map((u) => at(wall(u, low(u))))])}" fill="${fill}" stroke="${fill}" stroke-width=".6"/>`);
    });
  }
  layers.forEach((it, i) => {
    const r = random(37 + i * 101);
    const [top, low] = [tops[i], tops[i + 1]];
    const from = it.live ? WF : 0;
    const ink = mix(it.fill, '#6d4e42', it.ink ?? 0.4);
    let lines = '';
    if (it.kind === 'cells') {
      // 표피 — 위에는 납작하게 눌린 각질 결, 아래로 갈수록 둥근 세포
      for (const d of [1.8, 3.8, 5.7].filter((v) => v < low - 5)) lines += poly(steps(0, WF + DF, 3).map((u) => at(wall(u, zAt(d) + 0.35 * Math.sin(u / 5 + d * 2.9)))), false);
      let cells = '';
      const first = Math.min(8.4, low - 5);
      for (let row = 0; first + row * 2.5 < low - 3.6; row++) {
        for (let u = 2.6 + (row % 2) * 2.1; u < WF + DF - 2; u += 4.2) {
          if (Math.abs(u - WF) < 1.8) continue;
          const [a, b] = [1.55, 0.62 + row * 0.16];
          cells += poly(steps(0, Math.PI * 2 - 0.7, 0.7).map((t) => at(wall(u + a * Math.cos(t), zAt(first + row * 2.5) + b * Math.sin(t)))));
        }
      }
      if (cells) out.push(`<path d="${cells}" fill="none" stroke="${ink}" stroke-width=".55" opacity=".75"/>`);
    }
    if (it.kind === 'fiber' || it.kind === 'bundle') {
      // 진피 — 위는 가늘고 짧은 결, 아래는 굵고 긴 콜라겐 다발
      const coarse = it.kind === 'bundle';
      for (let d = top + (i === 1 ? 4.2 : 3.4); d < low - 2.2; d += coarse ? 3.2 : 2.8) {
        for (let u = from + 2 + r() * 8; u < WF + DF - 10; u += (coarse ? 21 : 13) + r() * 12) {
          const len = (coarse ? 13 : 7) + r() * 8;
          const p = r() * 6;
          const end = Math.min(u + len, WF + DF - 2);
          if (u < WF && end > WF - 0.8) continue;
          const wave = (v) => zAt(d) + (coarse ? 0.95 : 0.7) * Math.sin(v / (coarse ? 2.9 : 2.1) + p);
          lines += poly(steps(u, end, 1.7).map((v) => at(wall(v, wave(v)))), false);
          if (coarse) lines += poly(steps(u + 1.5, end - 1.5, 1.7).map((v) => at(wall(v, wave(v) - 1))), false);
        }
      }
    }
    if (it.kind === 'sheet') {
      // SMAS, 근막 — 넓게 이어지는 얇은 막
      for (let d = top + 3.6; d < low - 1.1; d += 2.4) {
        const p = r() * 1.6 + d * 0.064;
        const wave = (v) => zAt(d) + 0.9 * Math.sin(v / 11 + p);
        lines += poly(steps(0, WF, 3).map((v) => at(wall(v, wave(v)))), false) + poly(steps(WF, WF + DF, 3).map((v) => at(wall(v, wave(v)))), false);
      }
    }
    if (it.kind === 'fat') {
      for (const [a, b, side] of [[0, WF, false], [WF, WF + DF, true]]) {
        if (it.live && !side) continue;
        const round = fatCells(top, low, a, b, side ? 11 : 5, it.size).map(([u, d, rad]) => poly(steps(0, Math.PI * 2 - 0.45, 0.45).map((t) => at(wall(u + rad * Math.cos(t), zAt(d) + rad * Math.sin(t)))))).join('');
        const cell = it.cell ?? mix(it.fill, '#ffffff', 0.42);
        out.push(`<path d="${round}" fill="${side ? mix(cell, SIDE, 0.15) : cell}" stroke="${ink}" stroke-width=".9"/>`);
      }
    }
    if (lines) out.push(`<path d="${lines}" fill="none" stroke="${ink}" stroke-width="${it.kind === 'bundle' ? 0.8 : 0.65}" stroke-linecap="round" opacity=".72"/>`);
  });
  // 층 경계선
  const edges = layers.slice(0, -1).map((it, i) => { const e = edgeOf(it.to, i + 1); return poly(steps(0, WF, i === 0 ? 0.8 : 3).map((u) => at(wall(u, e(u)))), false) + poly(steps(WF, WF + DF, i === 0 ? 0.8 : 3).map((u) => at(wall(u, e(u)))), false); }).join('');
  out.push(`<path d="${edges}" fill="none" stroke="#8a6656" stroke-width="1"/>`);

  // 윗면 — 살결과 모공
  const ring = [[BLK.x0, BLK.y0], [BLK.x1, BLK.y0], [BLK.x1, BLK.y1], [BLK.x0, BLK.y1]].map(([x, y]) => at([x, y, ZT]));
  out.push(`<path d="${poly(ring)}" fill="#fdf5f0"/>`);
  const r = random(911);
  let creases = '';
  for (const lean of [0.62, -0.62]) {
    for (let x0 = BLK.x0 - DF; x0 < BLK.x1 + DF; x0 += 9.5) {
      // 윗면을 비스듬히 건너는 잔주름. 가장자리에서 정확히 끝난다.
      const xOf = (y) => x0 + (y - BLK.y0) * lean;
      const inside = steps(BLK.y0, BLK.y1, 2).filter((y) => xOf(y) > BLK.x0 && xOf(y) < BLK.x1);
      if (inside.length < 3) continue;
      const line = inside.map((y) => { const x = xOf(y); const near = Math.min(1, (x - BLK.x0) / 6, (BLK.x1 - x) / 6, (y - BLK.y0) / 6, (BLK.y1 - y) / 6); return [x + near * 0.8 * Math.sin(y / 5.3 + x0 * 1.7), y]; });
      const clamp = (x) => Math.max(BLK.x0, Math.min(BLK.x1, x));
      const edge = (x) => [x, BLK.y0 + (x - x0) / lean];
      const [first, last] = [line[0], line[line.length - 1]];
      if (first[1] > BLK.y0) line.unshift(edge(clamp(xOf(first[1] - 2))));
      if (last[1] < BLK.y1) line.push(edge(clamp(xOf(last[1] + 2))));
      creases += poly(line.map(([x, y]) => at([x, y, ZT])), false);
    }
  }
  out.push(`<path d="${creases}" fill="none" stroke="#ecd9cd" stroke-width=".7"/>`);
  const pores = [];
  for (let x = BLK.x0 + 6; x < BLK.x1 - 3; x += 8.6) for (let y = BLK.y0 + 5; y < BLK.y1 - 3; y += 7) pores.push(at([x + r() * 3 - 1.5, y + r() * 3 - 1.5, ZT]));
  out.push(D(pores, { size: 0.75, tone: 'mid' }));

  // 바깥 테두리
  const c = [[BLK.x0, BLK.y1], [BLK.x1, BLK.y1], [BLK.x1, BLK.y0]];
  out.push(`<path d="${poly(ring)}${poly([...c.map(([x, y]) => at([x, y, ZT])), ...[...c].reverse().map(([x, y]) => at([x, y, Z0]))])}${poly([at([BLK.x1, BLK.y1, ZT]), at([BLK.x1, BLK.y1, Z0])], false)}" fill="none" stroke="#6d4e42" stroke-width="1.1" stroke-linejoin="round"/>`);
  add(layer, 'skin.block', out.join(''), [['slab', plan(BLK.x0, BLK.y0, WF, DF, 0), Z0, ZT - Z0]]);
  /** 옆면 뒤쪽 모서리에서 층의 가운데 — 층 이름을 그 오른쪽에 둔다 */
  return layers.map((it, i) => at([BLK.x1, BLK.y0, zAt((tops[i] + it.to) / 2)]));
}

// ── 앞면 ────────────────────────────────────────────────────

/**
 * 블록 앞면의 좌표계. 화면 코드가 이 행렬을 건 그룹 안에 (x, 깊이 d)로 그리면 앞면에 그대로 붙는다.
 * 자와 온도계의 앞면도 같은 평면이다.
 */
export function faces() {
  const [O, X, D1] = [[0, BLK.y1, ZT], [1, BLK.y1, ZT], [0, BLK.y1, ZT - 1]].map(at);
  const [T, TX, TY] = [[0, 0, ZT], [1, 0, ZT], [0, 1, ZT]].map(at);
  const from = (o, p) => [p[0] - o[0], p[1] - o[1]];
  return {
    front: [...from(O, X), ...from(O, D1), ...O],
    /** 블록 윗면의 좌표계 — 이 행렬을 건 그룹 안에 (x, y)로 그리면 살갗에 붙는다 */
    top: [...from(T, TX), ...from(T, TY), ...T],
    /** x 로 1, 깊이로 1 움직일 때 화면에서 움직이는 거리 */
    alongX: from(O, X),
    down: from(O, D1),
  };
}
/** 앞면에서 층 하나의 모양(위아래 경계의 물결까지) — 그 층을 벗어나면 안 되는 효과를 자를 때 쓴다 */
export const bandOf = (layers, i) => {
  const [top, low] = [edgeOf(i ? layers[i - 1].to : 0, i), edgeOf(layers[i].to, i + 1)];
  const us = steps(0, frontWidth(), 1.6);
  return poly([...us.map((u) => [BLK.x0 + u, ZT - top(u)]), ...[...us].reverse().map((u) => [BLK.x0 + u, ZT - low(u)])]);
};

export const halo = () => k.haloOf(SET.base, -BASE_H - FOOT, BASE_H, P);

/** 그림 파일에 넣는 색. 사이트 색 토큰(globals.css)에서 가져온 것은 tokens 로 받는다. used 를 주면 그 그림에 나오는 재질만 넣는다. */
export const css = (tokens, used = null) => {
  const set = (name, paper, top, shades, edges) => `.m-${name} .f{fill:${paper}}.m-${name} .t{fill:${top}}${shades.map((c, i) => `.m-${name} .s${i}{fill:${c}}`).join('')}${edges.map((c, i) => `.m-${name} .${['hi', 'mid', 'lo'][i]}{stroke:${c}}`).join('')}`;
  const { cta, walnut, ink, lamp } = tokens;
  const rules = [
    'path{stroke-linejoin:round;stroke-linecap:round}.l{fill:none;stroke-width:1}.mark{stroke-width:1.8}.hi.l.mark{stroke:#5b3a1c}',
    set('wood', cta, mix(cta, '#ffffff', 0.1), [mix(cta, walnut, 0.8), mix(cta, walnut, 0.64), mix(cta, walnut, 0.44), mix(cta, walnut, 0.24)], [walnut, walnut, mix(cta, '#ffffff', 0.3)]),
    set('dark', '#4a342b', '#5e4439', ['#2b1a13', '#34211a', '#3e2a21', '#4a342b'], ['#22130d', '#22130d', '#8a6c60']),
    set('brass', '#e7c48c', '#f5dcae', ['#c39a5c', '#d0a96c', '#dcb97f', '#e9cb98'], ['#5b3a1c', '#8a6233', '#b18a55']),
    set('steel', '#efeae7', '#fbf8f6', ['#b9aca5', '#cabfba', '#d9d0cb', '#e9e3df'], [cta, '#8d7469', '#b8a59b']),
    set('amber', '#dfa55c', '#f0c283', ['#b47a35', '#c58a43', '#d39a52', '#e3ad68'], ['#7c4a17', '#9a6428', '#a8641c']),
    set('shell', '#ffffff', '#ffffff', ['#d6c8c0', '#e3d8d2', '#eee6e1', '#f7f2ee'], [cta, '#8d7469', '#c9b7ad']),
    set('glass', '#fff8ec', '#fffdf8', ['#efdcbd', '#f5e6cc', '#faf0de', '#fff8ec'], [cta, '#a88467', '#d8bd98']),
    `.grain{fill:none;stroke:${mix(cta, '#ffffff', 0.17)};stroke-width:.7}.letters{fill:${walnut}}`,
    `.frame{fill:#d9cac1;stroke:#8d7469;stroke-width:.8}.window{fill:${walnut}}.glint{fill:${mix(walnut, lamp, 0.55)}}`,
    `.tip{fill:${lamp};stroke:${ink};stroke-width:1}.glass{fill:#fffaf3;stroke:#8a6233;stroke-width:1}`,
    `.d{fill:${cta}}.d.hi{opacity:.85;stroke:none}.d.mid{opacity:.4;stroke:none}`,
  ];
  return rules.filter((rule) => !used || !rule.startsWith('.m-') || used.has(/^\.m-(\w+)/.exec(rule)[1])).join('');
};

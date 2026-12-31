// 시술마다 다른 내용 — 층, 기구, 왼쪽에 세우는 것, 그리고 화면 코드가 움직이는 부분의 자리.
// 층 이름과 깊이와 온도와 비율은 페이지에 적힌 것만 쓴다. 이름은 번역 파일에 있고 여기에는 자리만 있다.
import * as B from './bench.mjs';
import * as T from './tools.mjs';
import * as U from './subjects.mjs';

const [LEFT, MIDDLE, RIGHT] = B.STOPS;
/** 시술하지 않는 단계에서 기구가 물러나는 거리 — 맨 오른쪽 자리에서 더 */
export const PARK = 13;
const round = (v) => Math.round(v * 100) / 100;

/** 앞면에 그리는 콜라겐 한 올: 가운데(x, d)를 중심으로 한 물결 */
const strand = (length, amp, period, phase) =>
  B.poly(B.steps(-length / 2, length / 2, period / 9).map((v) => [v, amp * Math.sin((v / period) * Math.PI * 2 + phase)]), false);

/** 진피를 채우는 콜라겐 결. 줄마다 어긋나게 놓고, 양 끝은 블록 안에서 끝난다. */
function strands(top, low, { rows, length, gap, seed, inset = 3 }) {
  const r = B.random(seed);
  const out = [];
  const pitch = (low - top) / rows;
  for (let row = 0; row < rows; row++) {
    const d = top + pitch * (row + 0.5);
    let x = B.BLK.x0 + inset + r() * 3 + (row % 2) * (length * 0.3);
    while (x < B.BLK.x1 - inset - 9) {
      const len = Math.min(length * (0.8 + r() * 0.4), B.BLK.x1 - inset - x);
      if (len > 9) out.push({ x: round(x + len / 2), d: round(d + (r() - 0.5) * 1.2), path: strand(len, 1, 6.4, r() * 6) });
      x += len + gap;
    }
  }
  return out;
}

const EPIDERMIS = '#f9eae2';

// ── 울쎄라: 표피, 진피 상층, 진피 하층, SMAS층 / 1.5, 3.0, 4.5mm ─────────────
function ulthera() {
  const mm = 14;
  const depths = [1.5, 3, 4.5];
  return {
    layers: [
      { to: 21, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
      { to: 42, fill: '#eedbcf', kind: 'fiber' },
      { to: 63, fill: '#dec3b4', kind: 'bundle' },
      { to: 84, fill: '#c2a396', kind: 'sheet', ink: 0.55 },
    ],
    tool: 'hifu',
    /** 바늘이 자를 타고 내려가는 거리 */
    travel: (depths[2] - depths[0]) * mm,
    side: (list) => { const marks = T.ruler(list, depths.map((v) => v * mm)); T.cursor(list, depths[0] * mm); return { marks }; },
    data: ({ side }) => ({
      STOPS: depths.map((v, i) => ({ mm: v, x: B.STOPS[i], d: v * mm, label: side.marks[i] })),
    }),
  };
}

// ── 슈링크: 표피층 1.5, 진피층 3.0, SMAS층 4.5, 심부층 6.0과 9.0mm ─────────────
function shurink() {
  const mm = 8.75;
  const depths = [1.5, 3, 4.5, 6, 9];
  const xs = [-36, -20.5, -5, 10.5, 26];
  return {
    layers: [
      { to: 2.25 * mm, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
      { to: 3.75 * mm, fill: '#ead3c6', kind: 'fiber' },
      { to: 5.25 * mm, fill: '#d6b8a9', kind: 'sheet', ink: 0.5 },
      { to: 84, fill: '#bd9d90', kind: 'bundle', ink: 0.5 },
    ],
    tool: 'shooter',
    travel: (depths[4] - depths[0]) * mm,
    extra: (list) => T.cartridge(list, LEFT),
    side: (list) => { const marks = T.ruler(list, depths.map((v) => v * mm)); T.cursor(list, depths[0] * mm); return { marks }; },
    data: ({ side }) => ({
      STOPS: depths.map((v, i) => ({ mm: v, x: xs[i], d: v * mm, label: side.marks[i] })),
    }),
  };
}

// ── 써마지: 표피, 진피, 피하지방, 근막 / 65-75°C ─────────────────────────
function thermage() {
  const layers = [
    { to: 13, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 45, fill: '#efdacd', kind: 'bundle', live: true },
    { to: 67, fill: '#e3c5ad', kind: 'fat', size: 3.9 },
    { to: 84, fill: '#c2a396', kind: 'sheet', ink: 0.55 },
  ];
  return {
    layers,
    tool: 'radio',
    side: (list) => T.thermometer(list, 29),
    data: ({ side }) => ({
      STOPS: B.STOPS,
      TEMPERATURE: { label: side.label, column: side.column },
      DERMIS: { top: 13, low: 45, clip: B.bandOf(layers, 1) },
      /** 원래 있던 콜라겐 */
      FIBERS: strands(16, 42.5, { rows: 4, length: 30, gap: 5, seed: 17 }),
      /** 새로 생기는 콜라겐 — 원래 결 사이 줄에 놓는다 */
      NEW_FIBERS: strands(19.4, 39, { rows: 3, length: 25, gap: 8, seed: 71 }),
    }),
  };
}

// ── 덴서티: 표피, 진피, 피하지방, SMAS ───────────────────────────────────
function density() {
  const layers = [
    { to: 13, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 47, fill: '#efdacd', kind: 'bundle', live: true },
    { to: 68, fill: '#e3c5ad', kind: 'fat', size: 3.9 },
    { to: 84, fill: '#c2a396', kind: 'sheet', ink: 0.55 },
  ];
  return {
    layers,
    tool: 'density',
    side: () => ({}),
    data: () => ({
      STOPS: B.STOPS,
      DERMIS: { top: 13, low: 47, clip: B.bandOf(layers, 1) },
      FIBERS: strands(16, 44.5, { rows: 4, length: 30, gap: 5, seed: 37 }),
      NEW_FIBERS: strands(19.4, 41, { rows: 3, length: 25, gap: 8, seed: 59 }),
      /** 에너지가 닿는 자리 — 같은 간격, 같은 크기. 기구가 서는 자리마다 여섯 */
      SPOTS: B.STOPS.map((x) => [-10.33, 0, 10.33].flatMap((dx) => [23.5, 36.5].map((d) => [round(x + dx), d]))),
    }),
  };
}

// ── 온다: 표피(접촉 냉각), 진피층 약 20%, 피하지방층 약 80% ──────────────────
function onda() {
  const layers = [
    { to: 11, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 35, fill: '#ead3c6', kind: 'bundle', live: true },
    { to: 84, fill: '#e2c3a6', kind: 'fat', live: true, cell: '#f8ead2' },
  ];
  const cells = B.fatCells(35, 84, 0, B.BLK.x1 - B.BLK.x0).map(([u, d, r]) => [round(u + B.BLK.x0), round(d), round(r)]);
  return {
    layers,
    tool: 'wave',
    side: () => ({}),
    data: () => ({
      STOPS: B.STOPS,
      FAT: { top: 35, low: 84 },
      CELLS: cells,
      FIBERS: strands(13.6, 33, { rows: 3, length: 28, gap: 5, seed: 23 }),
      NEW_FIBERS: strands(17, 30, { rows: 2, length: 24, gap: 8, seed: 83 }),
      /** 점 하나가 에너지의 약 10% — 진피에 둘, 피하지방에 여덟 */
      ENERGY: { dermis: [[-6, 23], [6, 23]], fat: [[-11, 47], [0, 45], [11, 47], [-5.5, 58], [5.5, 58], [-11, 70], [0, 72], [11, 70]] },
    }),
  };
}

/** 삽입점에서 피하지방을 지나 SMAS 바로 위까지 내려가는 실. 오른쪽으로 한 번 부풀었다 돌아온다. */
function suture(size = 1) {
  const [p0, p1, p2] = [[0, 0], [24, 32], [6, 62]].map((p) => p.map((v) => v * size));
  const point = (t) => [0, 1].map((i) => (1 - t) ** 2 * p0[i] + 2 * (1 - t) * t * p1[i] + t ** 2 * p2[i]);
  const slope = (t) => { const [a, b] = [0, 1].map((i) => 2 * (1 - t) * (p1[i] - p0[i]) + 2 * t * (p2[i] - p1[i])); return Math.atan2(b, a); };
  const cogs = [0.34, 0.45, 0.56, 0.67, 0.78, 0.89].map((t) => {
    const [cx, cy] = point(t);
    const back = slope(t) + Math.PI;
    // 돌기는 실에서 삽입점 쪽으로 비스듬히 선다
    return [-0.6, 0.6].map((turn) => B.poly([[cx, cy], [cx + 5.4 * Math.cos(back + turn), cy + 5.4 * Math.sin(back + turn)]], false)).join('');
  });
  return { path: B.poly(B.steps(0, 1, 0.05).map(point), false), cogs: cogs.join('') };
}

// ── 실리프팅: 표피, 진피, 피하지방, SMAS ─────────────────────────────────
function thread() {
  const layers = [
    { to: 10, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 30, fill: '#ead3c6', kind: 'bundle' },
    { to: 64, fill: '#e6cab0', kind: 'fat', size: 4.5 },
    { to: 84, fill: '#c2a396', kind: 'sheet', ink: 0.55 },
  ];
  const threads = [LEFT - 8, MIDDLE - 6, RIGHT - 4].map((x) => ({ x, ...suture() }));
  const r = B.random(41);
  /** 실을 따라 새로 생기는 콜라겐 */
  const collagen = [0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92].flatMap((t, i) => {
    const [cx, cy] = [2 * (1 - t) * t * 24 + t ** 2 * 6, 2 * (1 - t) * t * 32 + t ** 2 * 62];
    const side = i % 2 ? 1 : -1;
    return [{ x: round(cx + side * (4.6 + r() * 2)), d: round(cy + (r() - 0.5) * 3), path: strand(9 + r() * 4, 0.9, 4.8, r() * 6) }];
  });
  return {
    layers,
    tool: 'needle',
    toolY: B.BLK.y1,
    stops: threads.map((t) => t.x),
    side: (list) => T.spool(list) ?? {},
    data: () => ({ THREADS: threads, COLLAGEN: collagen }),
  };
}

// ── 레이저 ─────────────────────────────────────────────────
// 네 페이지가 기구 하나를 함께 쓴다. 깊이는 숫자로 적힌 곳이 없어 얕음과 깊음의 차이만 나타낸다.

/** 두 파장이 닿는 깊이 — 755nm 는 얕게, 1064nm 는 깊게 */
const REACH = { shallow: 36, deep: 66 };
const DEEP_DERMIS = '#ddc2b2';

/** 모낭 하나. 살갗의 구멍에서 털뿌리까지 (x, 깊이)로 그린다. */
function follicle(depth, lean, size) {
  const axis = (t) => [lean * t * t, depth * t];
  const half = (t) => size * (t < 0.1 ? 2.3 - t * 9 : t < 0.7 ? 1.4 : t < 0.9 ? 1.4 + ((t - 0.7) / 0.2) ** 1.6 * 2.4 : 3.8 * Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.11) ** 2)));
  const side = (sign, from, to, inset = 0) => B.steps(from, to, 0.03).map((t) => { const [x, d] = axis(t); return [x + sign * Math.max(0, half(t) - inset), d]; });
  const [bx, bd] = axis(0.93);
  return {
    sheath: B.poly([...side(-1, 0, 0.99), ...side(1, 0, 0.99).reverse()]),
    bulb: B.poly([...side(-1, 0.8, 0.98, 0.9 * size), ...side(1, 0.8, 0.98, 0.9 * size).reverse()]),
    shaft: B.poly(B.steps(0, 0.9, 0.06).map(axis), false),
    /** 털뿌리 가운데의 유두 */
    papilla: B.poly([[bx - 1.1 * size, axis(1)[1]], [bx - 0.9 * size, bd], [bx, bd - 1.5 * size], [bx + 0.9 * size, bd], [bx + 1.1 * size, axis(1)[1]]], false),
    gland: (() => { const [gx, gd] = axis(0.3); const s = lean > 0 ? -1 : 1; return B.poly(B.steps(0, Math.PI * 2, 0.22).slice(0, -1).map((a) => { const r = (2.5 + 0.5 * Math.cos(a * 5)) * size; return [gx + s * 3.7 * size + r * Math.cos(a), gd + 1.25 * r * Math.sin(a)]; })); })(),
    root: [round(bx), round(axis(0.94)[1])],
  };
}

/** 제모와 혈관 — 표피, 진피. 왼쪽 자의 두 눈금이 두 파장이 닿는 깊이다. */
function laser() {
  const depths = [REACH.shallow, REACH.deep];
  const level = (x) => 33 + 1.5 * Math.sin(x / 12);
  const deep = (x) => 66 + 2.6 * Math.sin(x / 19 + 0.8);
  const trace = (from, to, step, f) => B.poly(B.steps(from, to, step).map((x) => [x, f(x)]), false);
  const curve = (p, q, r, s) => B.poly(B.steps(0, 1, 0.07).map((t) => [0, 1].map((i) => (1 - t) ** 3 * p[i] + 3 * (1 - t) ** 2 * t * q[i] + 3 * (1 - t) * t * t * r[i] + t ** 3 * s[i])), false);
  // 표피 바로 아래까지 올라왔다 내려가는 모세혈관 고리
  const loops = B.steps(-54, 54, 9).map((x, i) => { const top = 18.4 + (i % 3) * 1.1; return curve([x - 1.8, level(x - 1.8)], [x - 2.4, top - 3.6], [x + 3.4, top - 3.6], [x + 2.6, level(x + 2.6)]); }).join('');
  const branches = [[-52, -47], [-22, -19], [8, 12], [39, 43], [52, 56]].map(([a, b]) => curve([a, deep(a)], [a + 5, 55], [b - 7, 46], [b, level(b)])).join('');
  return {
    layers: [{ to: 14, fill: EPIDERMIS, kind: 'cells', ink: 0.3 }, { to: 84, fill: '#ead3c6', kind: 'bundle', ink: 0.3 }],
    tool: 'laser',
    toolFile: 'laser',
    travel: depths[1] - depths[0],
    side: (list) => { const marks = T.ruler(list, depths); T.cursor(list, depths[0]); return { marks }; },
    data: ({ side }) => ({
      STOPS: B.STOPS,
      /** 파장마다 닿는 깊이와 자의 눈금 */
      REACH: depths.map((d, i) => ({ d, label: side.marks[i] })),
      /** 얕은 모낭과 깊은 모낭 — 기구가 서는 자리마다 하나씩 */
      FOLLICLES: [
        { dx: -6, ...follicle(REACH.shallow, 2.4, 0.92) },
        { dx: 5, ...follicle(REACH.deep, -2.8, 1.12) },
      ],
      VESSELS: { shallow: trace(-60, 60, 2.5, level), loops, deep: trace(-60, 60, 2.5, deep), branches },
    }),
  };
}

/** 색소와 제모의 위치 추적 — 자가 없는 같은 블록 */
function pigment() {
  // 색소 덩어리 — 벌집처럼 채운 알갱이. 두 덩어리의 모양은 같고, 나뉘는 크기만 다르다.
  const r = B.random(29);
  const cells = [];
  for (let row = -3; row <= 3; row++) for (let col = -4; col <= 4; col++) {
    const [x, d] = [(col + (row % 2 ? 0.5 : 0)) * 3.1, row * 2.68];
    if (Math.hypot(x, d * 1.06) < 9) cells.push([x, d]);
  }
  const seeds = [[-5.4, -3.6], [4.2, -5.2], [6, 3.4], [-1.6, 6.4], [-6.4, 3.2], [0.4, -0.4]];
  const near = ([x, d]) => seeds.reduce((best, s, i) => (Math.hypot(x - s[0], d - s[1]) < Math.hypot(x - seeds[best][0], d - seeds[best][1]) ? i : best), 0);
  return {
    layers: [{ to: 14, fill: EPIDERMIS, kind: 'cells', ink: 0.3 }, { to: 84, fill: '#ead3c6', kind: 'bundle', ink: 0.3 }],
    tool: 'laser',
    toolFile: 'laser',
    side: () => ({}),
    data: () => ({
      /** 덩어리의 가운데 깊이와 림프관의 깊이 */
      CLUMP: { d: 34, r: 1.95 },
      LYMPH: { d: 70, half: 5 },
      /** 알갱이: 자리(x, d), 큰 조각의 번호(g), 잘게 나뉠 때 흩어지는 자리(sx, sd), 림프관에 들어가는 자리(vx) */
      CELLS: cells.map(([x, d]) => ({ x: round(x), d: round(d), g: near([x, d]), sx: round(x * 1.5 + (r() - 0.5) * 3.4), sd: round(d * 1.5 + (r() - 0.5) * 3.4), vx: round((r() - 0.5) * 34), vd: round((r() - 0.5) * 5) })),
      /** 큰 조각이 벌어지는 자리 */
      CHUNKS: seeds.map(([x, d]) => ({ x: round(x * 0.72), d: round(d * 0.72) })),
      /** 위치 추적 — 조사 원의 가운데(x)와 반지름. 이웃한 원은 맞닿기만 하고 겹치지 않는다. */
      SPOTS: { xs: [-45, -29, -13, 3, 19, 35], y: B.HEAD_Y, r: 8 },
    }),
  };
}

/** 피부톤 — 표피, 진피, 심부진피와 그 안의 멜라닌 */
function skintone() {
  const layers = [
    { to: 14, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 50, fill: '#ecd7ca', kind: 'fiber' },
    { to: 84, fill: DEEP_DERMIS, kind: 'bundle' },
  ];
  const r = B.random(61);
  const melanin = [
    [-50, 8.4, 2.1], [-31, 6.8, 2.4], [-7, 8.6, 1.9], [24, 7, 2.3], [38, 9, 1.9],
    [-44, 27, 2.7], [-8, 33, 3.1], [25, 25, 2.5], [36, 38, 2.6],
    [-33, 62, 2.6], [2, 69, 2.8], [45, 64, 2.4],
  ].map(([x, d, size]) => ({
    x, d,
    bits: Array.from({ length: 7 }, (_, i) => { const a = (i * Math.PI) / 3 + r() * 0.5; return i === 6 ? [0, 0, round(size * 0.62)] : [round(size * Math.cos(a)), round(size * Math.sin(a)), round(size * (0.5 + r() * 0.18))]; }),
  }));
  // 모공 — 살갗의 구멍, 좁은 길, 그 옆의 피지선
  const funnel = (t) => (t < 0.3 ? 3.1 - t * 6 : 1.3 + 0.25 * Math.sin(t * 9));
  const wall = (sign) => B.steps(0, 1, 0.05).map((t) => [sign * funnel(t), t * 21]);
  const gland = B.poly(B.steps(0, Math.PI * 2, 0.16).slice(0, -1).map((a) => { const q = 4.4 + 0.8 * Math.cos(a * 6); return [q * Math.cos(a), 24 + 1.12 * q * Math.sin(a)]; }));
  return {
    layers,
    tool: 'laser',
    toolFile: 'laser',
    side: () => ({}),
    data: () => ({
      STOPS: B.STOPS,
      MELANIN: melanin,
      PORES: { xs: [-20.5, 11, 51], duct: B.poly([...wall(-1), ...wall(1).reverse()]), gland },
      NEW_FIBERS: strands(17, 80, { rows: 9, length: 26, gap: 9, seed: 47 }),
    }),
  };
}

// ── 여섯 시술 비교 ────────────────────────────────────────────
// 표피, 진피, 피하지방, SMAS, 심부층. 1.5mm 와 3.0mm 는 진피의 위와 아래, 4.5mm 는 SMAS, 6.0mm 와 9.0mm 는 심부층에 놓는다(두 HIFU 페이지에 적힌 대로).
const DEEP_AT = { 1.5: 17, 3: 28, 4.5: 60, 6: 70.5, 9: 79 };

function lineup() {
  const layers = [
    { to: 10, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 34, fill: '#ecd7ca', kind: 'bundle', ink: 0.3 },
    { to: 54, fill: '#e6cab0', kind: 'fat', size: 4 },
    { to: 66, fill: '#c9ab9d', kind: 'sheet', ink: 0.5 },
    { to: 84, fill: '#b4978b', kind: 'bundle', ink: 0.4 },
  ];
  const drawn = [['ulthera', T.hifu], ['thermage', T.radio], ['onda', T.wave], ['density', T.density], ['shurink', (list, x) => { T.cartridge(list, x); return T.shooter(list, x); }], ['thread', (list, x) => T.needle(list, x)]];
  return {
    view: B.LINEUP,
    layers,
    files: { bench: 'lineup-bench', block: 'lineup-skin', arm: 'lineup-arms', ...Object.fromEntries(drawn.map(([id]) => [`tool-${id}`, `lineup-${id}`])) },
    compose(list) {
      B.bench(list);
      B.tray(list);
      const names = B.skinBlock(list, layers);
      const lamps = drawn.map(([id, tool], i) => {
        const layer = `tool-${id}`;
        const x = B.SET.stops[i];
        const lamp = tool({ ...list, slab: (_, ...rest) => list.slab(layer, ...rest), cylinder: (_, ...rest) => list.cylinder(layer, ...rest) }, x);
        T.arm(list, x, id === 'thread' ? B.BLK.y1 : undefined);
        return lamp;
      });
      const mids = layers.map((it, i) => ((i ? layers[i - 1].to : 0) + it.to) / 2);
      return {
        data: {
          ...stageOf(),
          /** 시술마다 기구가 서는 자리(x)와 표시창 */
          PLACES: drawn.map(([id], i) => ({ id, x: B.SET.stops[i], lamp: lamps[i] })),
          NAMES: names.map((p) => ({ label: p })),
          PAN: pan(mids),
          DERMIS: { top: 10, low: 34, clip: B.bandOf(layers, 1) },
          FAT: { top: 34, low: 54 },
          FOCI: { ulthera: [1.5, 3, 4.5].map((mm) => DEEP_AT[mm]), shurink: [1.5, 3, 4.5, 6, 9].map((mm) => DEEP_AT[mm]) },
          ENERGY: { dermis: [[-6, 22], [6, 22]], fat: [[-15, 40], [-5, 39.4], [5, 40], [15, 39.4], [-10, 48.4], [0, 47.8], [10, 48.4], [20, 47.8]].map(([x, d]) => [x - 2.5, d]) },
          THREAD: suture(52 / 62),
        },
      };
    },
  };
}

/** 긴 그림의 좌표계 — 짧은 받침의 것은 stage.ts 에 있다 */
const stageOf = () => {
  const { front, alongX, down } = B.faces();
  return { VIEW: { width: B.SET.w, height: B.SET.h }, FRONT: `matrix(${front.map((v) => Number(v.toFixed(4))).join(' ')})`, RAIL: [(alongX[0] / B.SET.w) * 100, (alongX[1] / B.SET.h) * 100].map((v) => Number(v.toFixed(4))), DEPTH: Number(down[1].toFixed(4)) };
};

/**
 * 휴대폰에서는 긴 그림을 ZOOM 배로 키워 두고, 고른 시술이 보이게 블록이 놓인 방향을 따라 옮긴다.
 * 그 방향으로 옮기면 층의 높이가 화면에서 그대로라 층 이름은 오른쪽 끝에 붙박아 둘 수 있다.
 */
const ZOOM = 1.95;
/** 층 이름을 두는 자리(창 너비에 대한 비율) — 블록은 그 앞에서 옅어진다 */
const GUTTER = 0.75;
function pan(mids) {
  const { front, alongX } = B.faces();
  const { w } = B.SET;
  const slope = alongX[1] / alongX[0];
  const open = w / ZOOM;
  const [left, right] = [B.at([B.SET.base.x, B.SET.base.y + B.SET.base.d, 0])[0] - 8, B.at([B.BLK.x1, B.BLK.y1, 0])[0] - open * (GUTTER - 0.06)];
  const shifts = B.SET.stops.map((x) => Math.min(Math.max(B.at([x, B.BLK.y1, 0])[0] - open * 0.4, left), right));
  // 창의 위아래 — 가로대 위 손잡이와 받침 앞쪽 바닥이 들어오게
  const line = ([x, y]) => y - slope * x;
  const top = line(B.at([0, -41, B.RAIL_Z + 16])) - 4;
  const low = line(B.at([0, B.SET.base.y + B.SET.base.d, -16])) + slope * open + 8;
  const frontAt = front[5] - slope * front[4];
  const pct = (v, of) => Number(((v / of) * 100).toFixed(2));
  return {
    zoom: ZOOM,
    gutter: GUTTER * 100,
    /** 창의 세로(가로에 대한 %) */
    tall: pct(low - top, open),
    /** 시술마다 옮기는 거리(창의 가로에 대한 %) */
    shifts: shifts.map((x) => [pct(-x, open), pct(-(slope * x + top), open)]),
    /** 층 이름의 높이(창의 세로에 대한 %) */
    names: mids.map((d) => pct(frontAt + slope * open * GUTTER + d * B.faces().down[1] - top, low - top)),
  };
}

// ── 압토스 나미카: 크기가 다른 세 입자 ────────────────────────────────
function namica() {
  return {
    view: B.LOW,
    files: { bench: 'namica-bench' },
    compose(list) {
      const flat = { ...list, slab: (_, ...rest) => list.slab('bench', ...rest), cylinder: (_, ...rest) => list.cylinder('bench', ...rest), add: (_, ...rest) => list.add('bench', ...rest) };
      B.floor(flat);
      B.tray(flat);
      const names = U.suture(flat);
      U.jars(flat);
      return { data: { VIEW: { width: B.SET.w, height: B.SET.h }, NAMES: names.map((p) => ({ label: p })), ...U.jarShape(), PARTICLES: U.particles() } };
    },
  };
}

// ── 필러: 같은 무게로 누른 세 가지 젤 ─────────────────────────────────
function filler() {
  return {
    view: B.LOW,
    files: { bench: 'filler-bench', tool: 'filler-weight' },
    compose(list) {
      const flat = { ...list, slab: (_, ...rest) => list.slab('bench', ...rest), cylinder: (_, ...rest) => list.cylinder('bench', ...rest) };
      B.floor(flat);
      B.tray(flat);
      U.gauge(flat);
      U.weight(list);
      const { alongX } = B.faces();
      return { data: { VIEW: { width: B.SET.w, height: B.SET.h }, ...U.gelShape(), ACROSS: U.GELS.map((x) => [(alongX[0] * x * 100) / B.SET.w, (alongX[1] * x * 100) / B.SET.h].map((v) => Number(v.toFixed(3)))) } };
    },
  };
}

export const FIGURES = { ulthera, shurink, thermage, onda, density, thread, laser, pigment, skintone, lineup, namica, filler };

/** 기구 하나와 피부 블록 하나 */
function single(spec, list, name) {
  const x = (spec.stops ?? B.STOPS)[0];
  B.bench(list);
  B.tray(list);
  const names = B.skinBlock(list, spec.layers);
  const side = spec.side(list);
  spec.extra?.(list);
  const lamp = T[spec.tool](list, x, spec.toolY);
  T.arm(list, x, spec.toolY);
  return { names, lamp, x, files: { block: `skin-${name}`, tool: `tool-${spec.toolFile ?? name}` }, data: spec.data({ side, names }) };
}

/** 부품을 모두 만든다. 그림 파일은 겹(layer)별로 나뉜다. draw 는 그 그림의 받침과 카메라가 걸려 있는 동안 불린다. */
export function assemble(name, draw = (made) => made) {
  const spec = FIGURES[name]();
  return B.using(spec.view ?? B.STAND, () => {
    const list = B.partsList();
    return draw({ spec, list, files: spec.files, ...(spec.compose ? spec.compose(list) : single(spec, list, name)) });
  });
}

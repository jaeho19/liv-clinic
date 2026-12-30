// 시술마다 다른 내용 — 층, 기구, 왼쪽에 세우는 것, 그리고 화면 코드가 움직이는 부분의 자리.
// 층 이름과 깊이와 온도와 비율은 페이지에 적힌 것만 쓴다. 이름은 번역 파일에 있고 여기에는 자리만 있다.
import * as B from './bench.mjs';
import * as T from './tools.mjs';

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

// ── 실리프팅: 표피, 진피, 피하지방, SMAS ─────────────────────────────────
function thread() {
  const layers = [
    { to: 10, fill: EPIDERMIS, kind: 'cells', ink: 0.3 },
    { to: 30, fill: '#ead3c6', kind: 'bundle' },
    { to: 64, fill: '#e6cab0', kind: 'fat', size: 4.5 },
    { to: 84, fill: '#c2a396', kind: 'sheet', ink: 0.55 },
  ];
  // 삽입점에서 피하지방을 지나 SMAS 바로 위까지 내려가는 실. 오른쪽으로 한 번 부풀었다 돌아온다.
  const threads = [LEFT - 8, MIDDLE - 6, RIGHT - 4].map((x) => {
    const [p0, p1, p2] = [[0, 0], [24, 32], [6, 62]];
    const point = (t) => [0, 1].map((i) => (1 - t) ** 2 * p0[i] + 2 * (1 - t) * t * p1[i] + t ** 2 * p2[i]);
    const slope = (t) => { const [a, b] = [0, 1].map((i) => 2 * (1 - t) * (p1[i] - p0[i]) + 2 * t * (p2[i] - p1[i])); return Math.atan2(b, a); };
    const cogs = [0.34, 0.45, 0.56, 0.67, 0.78, 0.89].map((t) => {
      const [cx, cy] = point(t);
      const back = slope(t) + Math.PI;
      // 돌기는 실에서 삽입점 쪽으로 비스듬히 선다
      return [-0.6, 0.6].map((turn) => B.poly([[cx, cy], [cx + 5.4 * Math.cos(back + turn), cy + 5.4 * Math.sin(back + turn)]], false)).join('');
    });
    return { x, path: B.poly(B.steps(0, 1, 0.05).map(point), false), cogs: cogs.join('') };
  });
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

export const FIGURES = { ulthera, shurink, thermage, onda, thread };

/** 부품을 모두 만든다. 그림 파일은 겹(layer)별로 나뉜다. */
export function assemble(name) {
  const spec = FIGURES[name]();
  const list = B.partsList();
  const x = (spec.stops ?? B.STOPS)[0];
  B.bench(list);
  B.tray(list);
  const names = B.skinBlock(list, spec.layers);
  const side = spec.side(list);
  spec.extra?.(list);
  const lamp = T[spec.tool](list, x, spec.toolY);
  T.arm(list, x, spec.toolY);
  return { spec, list, names, lamp, x, data: spec.data({ side, names }) };
}

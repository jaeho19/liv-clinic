// 시술마다 다른 부품 — 가로대를 타는 팔, 그 끝의 기구, 블록 왼쪽에 세우는 자와 온도계와 실감개.
// 기구는 특정 회사 장비를 닮지 않게 지어낸 모양이다. 실제 장비는 페이지의 사진으로 보여 준다.
import * as k from './kit/iso-kit.mjs';
import { BLK, D, DEEP, HEAD_Y, L, P, RAIL_Z, ZT, at, plan, poly, screw } from './bench.mjs';

const RAIL_FRONT = -38;
const ARM_Z = RAIL_Z + 0.6;
/** 기구 몸통의 윗면 */
const TOP = ZT + 28.8;

// ── 팔과 기구 ────────────────────────────────────────────────

/** 이동대와 팔. y 는 기구를 매다는 자리. 어느 기구에나 같은 팔을 쓴다. */
export function arm({ slab, cylinder }, x, y = HEAD_Y, layer = 'arm') {
  const o = { piece: 'head' };
  const railTop = RAIL_Z + 8;
  // 이동대 — 가로대를 앞과 위에서 감싼다(뒤판은 가로대에 가려 보이지 않아 그리지 않는다)
  slab(layer, 'arm.carriage-front', 'steel', plan(x - 12, RAIL_FRONT, 24, 3.2, 0.8), RAIL_Z - 2, 10, { ...o, seg: 2 });
  const top = plan(x - 13, RAIL_FRONT - 10, 26, 14, 1.6);
  slab(layer, 'arm.carriage-top', 'steel', top, railTop, 3.6, { ...o, over: [[2.8, 2.8], [23.2, 2.8], [2.8, top.d - 2.8], [23.2, top.d - 2.8]].map(([a, b]) => screw(top.x + a, top.y + b, railTop + 3.6, 1.3)).join('') });
  cylinder(layer, 'arm.carriage-knob', 'brass', [x, RAIL_FRONT - 3], 3.6, railTop + 3.6, 4, { ...o, bevel: 0.5, over: L(k.knurl(x, RAIL_FRONT - 3, 3.6, railTop + 3.6, railTop + 7.1, 26, P), { tone: 'lo' }) });
  // 팔 — 이동대 앞면에서 기구 위까지. 기구의 목은 이 팔 속으로 미끄러져 올라간다.
  const bar = plan(x - 5.4, RAIL_FRONT + 3.2, 10.8, y + 9 - (RAIL_FRONT + 3.2), 3);
  slab(layer, 'arm.bar', 'steel', bar, ARM_Z, 5, {
    ...o,
    over: L(k.planOutline(plan(x - 2.4, bar.y + 5, 4.8, bar.d - 26, 2.2), ARM_Z + 5, P, 4), { tone: 'lo' }),
  });
  cylinder(layer, 'arm.knob', 'brass', [x, y], 4.8, ARM_Z + 5, 4.4, { ...o, bevel: 0.5, over: L(k.knurl(x, y, 4.8, ARM_Z + 5, ARM_Z + 8.9, 30, P), { tone: 'lo' }) + D([at([x, y, ARM_Z + 9.4])], { size: 0.8, tone: 'hi' }) });
}

/** 기구 위의 고리와 목 */
function neck({ cylinder }, x, y, o, r = 8.4) {
  cylinder('tool', 'tool.ring', 'dark', [x, y], r, TOP, 2.6, { ...o, bevel: 0.4 });
  cylinder('tool', 'tool.neck', 'steel', [x, y], 4.2, TOP + 2.6, ARM_Z - TOP - 2.6, { ...o, seg: 32 });
}

const O = { piece: 'head' };
/** 몸통 앞면의 표시창. 반환값은 창 안쪽 — 화면 코드가 여기에 불을 켠다. */
const pane = (x, y, z0) => (a, b, c, d) => poly([[a, d], [b, d], [b, c], [a, c]].map(([u, z]) => at([x + u, y, z0 + z])));
const windowOn = (q, [a, b, c, d]) => `<path class="frame" d="${q(a - 1.2, b + 1.2, c - 1, d + 1)}"/><path class="window" d="${q(a, b, c, d)}"/><path class="glint" d="${q(a + 1, a + 8.6, d - 1.6, d - 0.9)}"/>`;

/** 집속 초음파(울쎄라) — 네모난 끝과 표시창이 있는 몸통 */
export function hifu(list, x, y = HEAD_Y) {
  const { slab } = list;
  const tip = plan(x - 14, y - 12, 28, 24, 3);
  slab('tool', 'tool.tip', 'dark', tip, ZT, 8, { ...O, tone: 'hi', inner: L(k.sideSeam(tip, ZT + 2, P, 4) + k.sideSeam(tip, ZT + 5.6, P, 4), { tone: 'lo' }) });
  slab('tool', 'tool.coupling', 'brass', plan(x - 12.4, y - 10.4, 24.8, 20.8, 3), ZT + 8, 1.8, { ...O, bevel: 0.2 });
  const body = plan(x - 16.5, y - 14, 33, 28, 7);
  const zb = ZT + 9.8;
  const q = pane(x, body.y + body.d, zb);
  slab('tool', 'tool.body', 'shell', body, zb, 19, { ...O, bevel: 1.5, seg: 7, inner: L(k.sideSeam(body, zb + 4.4, P, 7) + k.sideSeam(body, zb + 15.4, P, 7), { tone: 'lo' }), over: windowOn(q, [-7.4, 7.4, 7.4, 12.6]) });
  neck(list, x, y, O);
  return q(-7.4, 7.4, 7.4, 12.6);
}

/** 카트리지를 갈아 끼우는 집속 초음파(슈링크) — 카트리지만 따로 그려 빼고 끼울 수 있게 한다 */
export function cartridge({ slab }, x, y = HEAD_Y) {
  const body = plan(x - 15, y - 10, 30, 20, 2.4);
  slab('cartridge', 'cartridge.film', 'dark', plan(x - 13.4, y - 8.4, 26.8, 16.8, 2), ZT, 1.4, { ...O, seg: 3, bevel: 0.2 });
  slab('cartridge', 'cartridge.body', 'steel', body, ZT + 1.4, 6.6, { ...O, seg: 4, inner: L(k.sideSeam(body, ZT + 3.2, P, 4), { tone: 'lo' }), over: D([[-11.6, 0], [11.6, 0]].map(([a]) => at([x + a, body.y + body.d, ZT + 5.4])), { size: 0.9, tone: 'hi' }) });
  slab('cartridge', 'cartridge.collar', 'brass', plan(x - 12, y - 8, 24, 16, 2), ZT + 8, 1.4, { ...O, seg: 3, bevel: 0.2 });
}
export function shooter(list, x, y = HEAD_Y) {
  const { slab } = list;
  const shoe = plan(x - 15.6, y - 12, 31.2, 24, 6);
  slab('tool', 'tool.shoe', 'dark', shoe, ZT + 9.4, 4, { ...O, seg: 6 });
  const body = plan(x - 14, y - 13, 28, 26, 9);
  const zb = ZT + 13.4;
  const q = pane(x, body.y + body.d, zb);
  slab('tool', 'tool.body', 'shell', body, zb, 15.4, {
    ...O, bevel: 1.5, seg: 8,
    inner: L(k.sideSeam(body, zb + 12, P, 8), { tone: 'lo' }),
    over: `<path class="frame" d="${q(-5.2, 5.2, 3, 9)}"/><path class="window" d="${q(-4.2, 4.2, 3.9, 8.1)}"/>`,
  });
  neck(list, x, y, O);
  return q(-4.2, 4.2, 3.9, 8.1);
}

/** 고주파(써마지) — 넓고 평평한 면이 피부에 닿는다 */
export function radio(list, x, y = HEAD_Y) {
  const { slab } = list;
  slab('tool', 'tool.membrane', 'brass', plan(x - 17, y - 12.6, 34, 25.2, 2.4), ZT, 1.4, { ...O, seg: 4, bevel: 0.2 });
  const frame = plan(x - 18, y - 13.6, 36, 27.2, 3);
  slab('tool', 'tool.frame', 'dark', frame, ZT + 1.4, 4.4, { ...O, tone: 'hi', inner: L(k.sideSeam(frame, ZT + 3.4, P, 4), { tone: 'lo' }) });
  const skirt = plan(x - 15.6, y - 12.4, 31.2, 24.8, 4.4);
  slab('tool', 'tool.skirt', 'shell', skirt, ZT + 5.8, 5, { ...O, seg: 5, bevel: 1.2 });
  const body = plan(x - 12.4, y - 11, 24.8, 22, 5.4);
  const zb = ZT + 10.8;
  const q = pane(x, body.y + body.d, zb);
  slab('tool', 'tool.body', 'shell', body, zb, 18, { ...O, bevel: 1.4, seg: 6, inner: L(k.sideSeam(body, zb + 14.4, P, 6), { tone: 'lo' }), over: windowOn(q, [-6, 6, 5, 10.4]) });
  neck(list, x, y, O, 7.6);
  return q(-6, 6, 5, 10.4);
}

/** 고주파(덴서티) — 모서리가 둥근 네모난 끝, 그 위의 냉각 통과 곧은 몸통 */
export function density(list, x, y = HEAD_Y) {
  const { slab, cylinder } = list;
  slab('tool', 'tool.electrode', 'steel', plan(x - 14, y - 11.4, 28, 22.8, 5), ZT, 1.4, { ...O, seg: 5, bevel: 0.2 });
  const frame = plan(x - 15, y - 12.4, 30, 24.8, 5.6);
  slab('tool', 'tool.frame', 'dark', frame, ZT + 1.4, 3.2, { ...O, seg: 6, tone: 'hi' });
  const chamber = plan(x - 13.2, y - 10.6, 26.4, 21.2, 5);
  slab('tool', 'tool.chamber', 'glass', chamber, ZT + 4.6, 4.6, { ...O, seg: 6, bevel: 0.2 });
  slab('tool', 'tool.collar', 'brass', plan(x - 14.2, y - 11.6, 28.4, 23.2, 5.4), ZT + 9.2, 1.8, { ...O, seg: 6, bevel: 0.2 });
  const body = plan(x - 13.4, y - 10.8, 26.8, 21.6, 5);
  const zb = ZT + 11;
  const q = pane(x, body.y + body.d, zb);
  slab('tool', 'tool.body', 'shell', body, zb, 11, { ...O, bevel: 1, seg: 6, inner: L(k.sideSeam(body, zb + 2.4, P, 6), { tone: 'lo' }), over: windowOn(q, [-6, 6, 4.2, 8.2]) });
  cylinder('tool', 'tool.shoulder', 'shell', [x, y], 9.4, ZT + 22, 6.8, { ...O, seg: 40, bevel: 1.2 });
  neck(list, x, y, O, 7.6);
  return q(-6, 6, 4.2, 8.2);
}

/** 마이크로웨이브(온다) — 둥근 냉각판이 피부에 닿는다 */
export function wave(list, x, y = HEAD_Y) {
  const { cylinder } = list;
  const c = [x, y];
  cylinder('tool', 'tool.cold-plate', 'steel', c, 13.4, ZT, 2.4, { ...O, seg: 48 });
  cylinder('tool', 'tool.collar', 'dark', c, 13.9, ZT + 2.4, 4, { ...O, seg: 48, bevel: 0.3 });
  cylinder('tool', 'tool.body', 'shell', c, 13, ZT + 6.4, 13, { ...O, seg: 48, bevel: 1.2 });
  cylinder('tool', 'tool.band', 'brass', c, 10.6, ZT + 19.4, 1.6, { ...O, seg: 40 });
  cylinder('tool', 'tool.shoulder', 'shell', c, 10, ZT + 21, 7.8, { ...O, seg: 40, bevel: 1.2 });
  neck(list, x, y, O, 7.6);
  return null;
}

/** 가는 관(실리프팅) — 손잡이 아래 바늘이 앞면의 선 위로 내려온다 */
export function needle(list, x, y = BLK.y1) {
  const { slab, cylinder } = list;
  cylinder('tool', 'tool.needle', 'steel', [x, y], 0.95, ZT, 9.6, { ...O, seg: 14 });
  cylinder('tool', 'tool.hub', 'amber', [x, y], 3, ZT + 9.6, 5.4, { ...O, seg: 26, bevel: 0.5, over: L(k.knurl(x, y, 3, ZT + 9.6, ZT + 14.5, 18, P), { tone: 'lo' }) });
  cylinder('tool', 'tool.collar', 'brass', [x, y], 4.4, ZT + 15, 1.8, { ...O, seg: 28 });
  const body = plan(x - 7.4, y - 6.6, 14.8, 13.2, 4);
  slab('tool', 'tool.body', 'shell', body, ZT + 16.8, 12, { ...O, bevel: 1.1, seg: 6, inner: L(k.sideSeam(body, ZT + 19.6, P, 6) + k.sideSeam(body, ZT + 26, P, 6), { tone: 'lo' }) });
  neck(list, x, y, O, 6.4);
  return null;
}

/** 레이저(제모, 혈관, 토닝, 색소가 함께 쓴다) — 살갗에 대는 고리와 유리 통, 그 위의 둥근 몸통. 옆에는 냉각 가스가 나오는 관. */
export function laser(list, x, y = HEAD_Y) {
  const { slab, cylinder } = list;
  const c = [x, y];
  cylinder('tool', 'tool.foot-ring', 'dark', c, 12.4, ZT, 2, { ...O, seg: 48, bevel: 0.3 });
  cylinder('tool', 'tool.glass', 'glass', c, 10.4, ZT + 2, 8.4, { ...O, seg: 48 });
  const collar = plan(x - 12.8, y - 12.6, 32.4, 25.2, 10);
  slab('tool', 'tool.collar', 'steel', collar, ZT + 10.4, 3.2, { ...O, seg: 9, bevel: 0.4 });
  const round = plan(x - 12, y - 12, 24, 24, 12);
  cylinder('tool', 'tool.body', 'shell', c, 12, ZT + 13.6, 10.4, { ...O, seg: 48, bevel: 1.2, inner: L(k.sideSeam(round, ZT + 16.4, P, 12) + k.sideSeam(round, ZT + 21, P, 12), { tone: 'lo' }) });
  cylinder('tool', 'tool.band', 'brass', c, 9.8, ZT + 24, 1.4, { ...O, seg: 40 });
  cylinder('tool', 'tool.shoulder', 'shell', c, 9.2, ZT + 25.4, 3.4, { ...O, seg: 40, bevel: 0.6 });
  const n = [x + 15.6, y];
  cylinder('tool', 'tool.cool-nozzle', 'steel', n, 1.5, ZT + 5.2, 5.2, { ...O, seg: 18 });
  cylinder('tool', 'tool.cool-valve', 'brass', n, 2.7, ZT + 13.6, 5, { ...O, seg: 24, bevel: 0.5, over: L(k.knurl(n[0], n[1], 2.7, ZT + 13.2, ZT + 19, 12, P), { tone: 'lo' }) });
  cylinder('tool', 'tool.cool-line', 'dark', n, 1.3, ZT + 18.6, 4.4, { ...O, seg: 18, bevel: 0.3 });
  neck(list, x, y, O, 7);
  // 유리 통의 앞면 — 빛이 나갈 때 화면 코드가 여기에 불을 켠다
  const rim = (z) => Array.from({ length: 96 }, (_, i) => at([x + 10.4 * Math.cos((i * Math.PI) / 48), y + 10.4 * Math.sin((i * Math.PI) / 48), z]));
  const [low, high] = [rim(ZT + 2), rim(ZT + 10.4)];
  const ends = [Math.min, Math.max].map((pick) => low.findIndex((p) => p[0] === pick(...low.map((q) => q[0]))));
  const front = [];
  for (let i = ends[1]; ; i = (i + 1) % 96) { front.push(i); if (i === ends[0]) break; }
  const lower = front.reduce((s, i) => s + low[i][1], 0) / front.length > at([x, y, ZT + 2])[1] ? front : Array.from({ length: 97 - front.length + 1 }, (_, n2) => (ends[0] + n2) % 96);
  return poly([...lower.map((i) => low[i]), ...[...lower].reverse().map((i) => high[i])]);
}

// ── 블록 왼쪽 ────────────────────────────────────────────────

const STRIP = plan(-82.6, 23, 12, 5, 0.6);
const FACE = STRIP.y + STRIP.d;
/** 자와 온도계를 꽂는 받침 — 쟁반보다 뒤에 있다 */
const foot = ({ slab }, layer) => slab(layer, 'side.foot', 'steel', plan(-86, 17, 18, 15, 2), 0, 4, { over: `${screw(-83, 29.6, 4, 1.3)}${screw(-71, 29.6, 4, 1.3)}` });
const cap = ({ slab }, layer) => slab(layer, 'side.cap', 'dark', plan(STRIP.x - 0.8, STRIP.y - 0.8, STRIP.w + 1.6, STRIP.d + 0.8, 0.8), ZT + 5, 2.2, { seg: 2 });
/** 앞면 좌표(x, 깊이)를 화면으로 */
const onFace = (pts, close) => poly(pts.map(([x, d]) => at([x, FACE, ZT - d])), close);

/** 깊이 자. 앞면이 블록 앞면과 같은 평면이라 눈금을 이으면 그 깊이가 된다. depths 는 세계 단위. */
export function ruler(list, depths, layer = 'block') {
  foot(list, layer);
  // 눈금은 숫자가 붙는 왼쪽 모서리에서 시작한다
  list.slab(layer, 'side.ruler', 'brass', STRIP, 4, ZT + 5 - 4, { bevel: 0.3, seg: 2, over: L(depths.map((d) => onFace([[STRIP.x, d], [STRIP.x + 7, d]], false)).join(''), { tone: 'hi', free: 'end', className: 'mark' }) });
  cap(list, layer);
  /** 눈금 왼쪽 — 숫자를 둘 자리 */
  return depths.map((d) => at([STRIP.x - 6.4, FACE, ZT - d]));
}

/** 자 앞면을 타는 바늘. 깊이 d 에서 그린다. */
export function cursor({ slab, add }, d, layer = 'cursor') {
  const z = ZT - d;
  const body = plan(STRIP.x - 1.4, FACE, STRIP.w + 2.8, 2.6, 0.7);
  slab(layer, 'cursor.body', 'dark', body, z - 2.6, 5.2, { bevel: 0.4, seg: 3, piece: 'cursor', over: L(poly([at([body.x + 2.2, body.y + body.d, z]), at([body.x + body.w - 2.2, body.y + body.d, z])], false), { tone: 'lo', free: 'both' }) });
  const x = body.x + body.w;
  add(layer, 'cursor.tip', `<path class="tip" d="${poly([at([x, FACE + 0.9, z + 2]), at([BLK.x0 - 0.6, FACE + 0.9, z]), at([x, FACE + 0.9, z - 2])])}"/>`, [['slab', plan(x, FACE, BLK.x0 - 0.6 - x, 1.8, 0), z - 0.5, 1]], { piece: 'cursor' });
}

/** 온도계 — 유리관만 그려 두고 기둥은 화면 코드가 올린다. level 은 온도를 적는 높이(깊이로 잰 자리). */
export function thermometer(list, level, layer = 'block') {
  foot(list, layer);
  const x = -75.2;
  const [top, bulb] = [level - 12, DEEP - 9];
  const r = 1.9;
  const arc = (cx, cy, rad, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + rad * Math.cos(t), cy + rad * Math.sin(t)]; });
  const lean = Math.asin(r / 3.6);
  const glass = [...arc(x, top, r, Math.PI, Math.PI * 2), ...arc(x, bulb, 3.6, -Math.PI / 2 + lean, Math.PI * 1.5 - lean, 20)];
  const ticks = [];
  for (let d = level; d < bulb - 8; d += 5.6) ticks.push(onFace([[STRIP.x, d], [STRIP.x + (d === level ? 5 : 3), d]], false));
  list.slab(layer, 'side.thermometer', 'brass', STRIP, 4, ZT + 5 - 4, {
    bevel: 0.3, seg: 2,
    over: `<path class="glass" d="${onFace(glass)}"/>${L(ticks[0], { tone: 'hi', free: 'end', className: 'mark' })}${L(ticks.slice(1).join(''), { tone: 'hi', free: 'end' })}`,
  });
  cap(list, layer);
  return { label: at([STRIP.x - 2.4, FACE, ZT - level]), column: { x: -75.2, top: level, bulb, width: 2 } };
}

/** 실감개 — 녹는 실이 감겨 있다 */
export function spool({ cylinder }, layer = 'block') {
  const c = [-80, 20];
  cylinder(layer, 'side.spool-foot', 'brass', c, 9.4, 0, 1.8, { seg: 40, bevel: 0.3 });
  const round = plan(c[0] - 6.6, c[1] - 6.6, 13.2, 13.2, 6.6);
  const turns = [3.4, 5, 6.6, 8.2, 9.8, 11.4, 13].map((z) => k.sideSeam(round, z, P, 12)).join('');
  cylinder(layer, 'side.spool-thread', 'amber', c, 6.6, 1.8, 12.8, { seg: 36, inner: L(turns, { tone: 'lo' }) });
  cylinder(layer, 'side.spool-top', 'brass', c, 9.4, 14.6, 1.8, { seg: 40, bevel: 0.3 });
  cylinder(layer, 'side.spool-pin', 'steel', c, 1.8, 16.4, 5, { seg: 18, bevel: 0.4 });
}

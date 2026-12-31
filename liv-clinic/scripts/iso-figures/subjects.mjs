// 피부 블록이 아닌 것 — 압토스 나미카의 실과 유리통, 필러의 젤을 누르는 추.
// 화면 코드가 움직이는 알갱이와 젤은 여기서 자리만 재고 그리지 않는다.
import * as k from './kit/iso-kit.mjs';
import { L, P, at, plan, poly, random, screw, steps } from './bench.mjs';

/** 쟁반 윗면 */
const DECK = 10;
const round = (v) => Math.round(v * 100) / 100;
/** 세계 단위 1 이 화면에서 몇 px 인가 */
export const pixels = () => k.cameraOf(P).k;
/** 눕힌 원(수평 원)이 화면에서 그리는 타원 */
export const oval = (x, y, z, r) => { const [cx, cy] = at([x, y, z]); const { sinE, k: size } = k.cameraOf(P); return { cx: round(cx), cy: round(cy), rx: round(r * size), ry: round(r * size * sinE) }; };

// ── 압토스 나미카 ─────────────────────────────────────────────

export const JARS = [-38, 0, 38];
const JAR = { y: 12, r: 15, z: DECK + 2, h: 46 };
const THREAD = { y: -20, z: 90, r: 4.2, ends: [-76, 76] };
const POSTS = [-63, 63];
const AMBER = { light: '#f6d29b', body: '#dfa55c', dark: '#a86f2c', line: '#7c4a17' };

/** x 를 따라 눕힌 실 한 토막. 오른쪽 끝의 단면이 보인다. under 와 over 는 실의 뒤와 앞에 붙은 것. */
function rod({ add }, layer, name, x0, x1, { under = '', over = '' } = {}) {
  const { y, z, r } = THREAD;
  const { sinA, cosA, sinE, k: size } = k.cameraOf(P);
  const slope = Math.hypot(sinA, cosA * sinE);
  const [nx, ny] = [(-cosA * sinE / slope) * r * size, (sinA / slope) * r * size];
  const [a, b] = [at([x0, y, z]), at([x1, y, z])];
  const cap = steps(0, Math.PI * 2, 0.2).slice(0, -1).map((t) => at([x1, y + r * Math.cos(t), z + r * Math.sin(t)]));
  const id = `rod${Math.round(x1) + 100}`;
  add(layer, name, [
    under,
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(a[0] - nx)}" y1="${round(a[1] - ny)}" x2="${round(a[0] + nx)}" y2="${round(a[1] + ny)}"><stop offset="0" stop-color="${AMBER.body}"/><stop offset=".28" stop-color="${AMBER.light}"/><stop offset=".6" stop-color="${AMBER.body}"/><stop offset="1" stop-color="${AMBER.dark}"/></linearGradient>`,
    `<path d="${poly([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]])}" fill="url(#${id})" stroke="${AMBER.line}" stroke-width="1"/>`,
    `<path d="${poly(cap)}" fill="${AMBER.light}" stroke="${AMBER.line}" stroke-width="1"/>`,
    over,
  ].join(''), [['slab', plan(x0, y - r, x1 - x0, r * 2, 0), z - r, r * 2]]);
}

/** 실에 선 돌기. angle 은 실의 둘레에서 잰 방향(0 은 앞, 90 은 위) */
function cogs(angle, from, to, step) {
  const { y, z, r } = THREAD;
  const t = (angle * Math.PI) / 180;
  const p = (x, out) => at([x, y + out * Math.cos(t), z + out * Math.sin(t)]);
  return `<path d="${steps(from, to, step).map((x) => poly([p(x, r * 0.96), p(x + 8, r + 5), p(x + 4.6, r * 0.96)])).join('')}" fill="${AMBER.body}" stroke="${AMBER.line}" stroke-width="1"/>`;
}

/** 두 기둥에 걸어 둔, 크게 키운 실. 유리통 위쪽 구간마다 그 통에 든 것과 같은 크기 순서의 입자가 붙어 있다. */
export function suture(list, layer = 'block') {
  const { slab, cylinder } = list;
  const { y, z, r, ends } = THREAD;
  for (const [i, x] of POSTS.entries()) {
    cylinder(layer, 'thread.post-foot', 'steel', [x, y], 7, DECK, 2.4, { bevel: 0.4 });
    cylinder(layer, 'thread.post', 'steel', [x, y], 2.8, DECK + 2.4, z - 8 - DECK - 2.4, { crease: 'none' });
    if (i === 0) rod(list, layer, 'thread.tail', ends[0], x - 5.4);
    const clamp = plan(x - 5.4, y - 7.4, 10.8, 14.8, 2);
    slab(layer, 'thread.clamp', 'steel', clamp, z - 8, 15, { bevel: 0.6, inner: L(k.sideSeam(clamp, z, P, 4), { tone: 'lo' }) });
    cylinder(layer, 'thread.clamp-knob', 'brass', [x, y], 3.4, z + 7, 4, { bevel: 0.5, over: L(k.knurl(x, y, 3.4, z + 7, z + 10.5, 22, P), { tone: 'lo' }) });
  }
  const [a, b] = [POSTS[0] + 5.4, POSTS[1] - 5.4];
  const { k: size } = k.cameraOf(P);
  const ball = random(53);
  const coat = JARS.flatMap((x, i) => {
    const [radius, count] = [[2.5, 4], [1.6, 8], [0.95, 15]][i];
    return Array.from({ length: count }, (_, n) => {
      const t = ((n * 47) % 100) - 22;
      const w = (t * Math.PI) / 180;
      const [cx, cy] = at([x - 15 + (30 * (n + 0.5)) / count + (ball() - 0.5) * 2, y + r * Math.cos(w), z + r * Math.sin(w)]);
      return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(radius * size).toFixed(1)}"/>`;
    });
  });
  rod(list, layer, 'thread.body', a, b, {
    under: cogs(-78, a + 4, b - 12, 11.3),
    over: `${cogs(90, a + 9, b - 9, 11.3)}<g fill="#fff0d2" stroke="${AMBER.line}" stroke-width=".8">${coat.join('')}</g>`,
  });
  rod(list, layer, 'thread.end', POSTS[1] + 5.4, ends[1]);
  /** 구간 이름을 둘 자리 */
  return JARS.map((x) => at([x, y, z + 17]));
}

/** 유리통 셋. 앞쪽 유리는 알갱이 위에 화면 코드가 그린다. */
export function jars(list, layer = 'block') {
  for (const x of JARS) {
    list.cylinder(layer, 'jar.saucer', 'brass', [x, JAR.y], JAR.r + 2.4, DECK, 2, { bevel: 0.4, seg: 48 });
    const { y, r, z, h } = JAR;
    const back = (level) => steps(Math.PI, Math.PI * 2, 0.1).map((t) => at([x + r * Math.cos(t), y + r * Math.sin(t), level]));
    const [floor, mouth] = [oval(x, y, z, r), oval(x, y, z + h, r)];
    list.add(layer, 'jar.glass', [
      `<path d="M${mouth.cx - mouth.rx} ${mouth.cy}V${floor.cy}A${floor.rx} ${floor.ry} 0 0 0 ${floor.cx + floor.rx} ${floor.cy}V${mouth.cy}Z" fill="#fff8ec"/>`,
      `<ellipse cx="${floor.cx}" cy="${floor.cy}" rx="${floor.rx}" ry="${floor.ry}" fill="#f5e6cc"/>`,
      `<ellipse cx="${mouth.cx}" cy="${mouth.cy}" rx="${mouth.rx}" ry="${mouth.ry}" fill="#fffdf8"/>`,
      `<path d="${poly(back(z), false)}" fill="none" stroke="#d8bd98" stroke-width=".8"/>`,
      `<path d="M${mouth.cx - mouth.rx} ${mouth.cy}A${mouth.rx} ${mouth.ry} 0 0 1 ${mouth.cx + mouth.rx} ${mouth.cy}" fill="none" stroke="#a88467"/>`,
    ].join(''), [['cylinder', x, y, r, z, h]]);
  }
}

/** 통마다 든 히알루론산 입자 — 큰 것 몇 개, 중간, 작은 것 여럿. 화면에서의 자리와 크기, 뒤에서 앞으로. */
export function particles() {
  const size = pixels();
  const { y, r, z } = JAR;
  return JARS.map((x, i) => {
    const [radius, count, fill] = [[5.4, 7, 34], [2.9, 19, 34], [1.5, 46, 34]][i];
    const next = random(101 + i * 37);
    const balls = [];
    for (let tries = 0; balls.length < count && tries < 9000; tries++) {
      const [a, q] = [next() * Math.PI * 2, Math.sqrt(next()) * (r - radius - 1)];
      const p = [q * Math.cos(a), q * Math.sin(a), radius + 0.8 + next() * (fill - radius * 2)];
      const gap = radius * (tries < 5000 ? 2.35 : 2.05);
      if (balls.every((b) => Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) > gap)) balls.push(p);
    }
    return balls
      .sort((a, b) => k.depthOf(a, P) - k.depthOf(b, P))
      .map((p) => { const [cx, cy] = at([x + p[0], y + p[1], z + p[2]]); return [round(cx), round(cy), round(radius * size), round(p[2] / fill)]; });
  });
}

export const jarShape = () => ({
  /** 통마다 바닥과 입구의 타원 */
  GLASS: JARS.map((x) => ({ floor: oval(x, JAR.y, JAR.z, JAR.r), mouth: oval(x, JAR.y, JAR.z + JAR.h, JAR.r) })),
  /** 통 입구에서 실까지 */
  RISE: (() => { const [a, b] = [at([0, JAR.y, JAR.z + JAR.h]), at([0, THREAD.y, THREAD.z])]; return [round(b[0] - a[0]), round(b[1] - a[1])]; })(),
});

// ── 필러 ─────────────────────────────────────────────────────

export const GELS = [-38, 0, 38];
const GEL = { y: 8, r: 11.6, h: 34, z: DECK + 1.6 };
/** 젤을 누르는 얇은 판과 그 위의 추. 판이 젤보다 넓어야 병뚜껑이 아니라 누르는 판으로 보인다. */
const PLATE = { r: 17, h: 2.2 };
const WEIGHT = { r: 9.4, h: 8 };

const RULER = { y: -17, half: 5.4, top: 80 };
/** 바늘이 추에 붙은 높이(젤 윗면에서) */
const POINTER = PLATE.h + WEIGHT.h + 0.4;

/** 젤마다 뒤에 세운 눈금자. 굵은 눈금이 누르기 전 바늘의 높이다. */
export function gauge(list, layer = 'block') {
  const { slab, cylinder } = list;
  const start = GEL.z + GEL.h + POINTER + 0.8;
  for (const x of GELS) {
    const strip = plan(x - RULER.half, RULER.y - 3.4, RULER.half * 2, 3.4, 0.5);
    const tick = (z, length) => poly([at([strip.x, RULER.y, z]), at([strip.x + length, RULER.y, z])], false);
    slab(layer, 'gauge.foot', 'steel', plan(x - 9, RULER.y - 7, 18, 11, 2), DECK, 3, { bevel: 0.4, over: [-6.4, 6.4].map((dx) => screw(x + dx, RULER.y + 1.8, DECK + 3, 1.2)).join('') });
    slab(layer, 'gauge.ruler', 'brass', strip, DECK + 3, RULER.top - DECK - 3, {
      bevel: 0.3, seg: 2,
      over: L(steps(start - 32, start + 8, 4).filter((z) => Math.abs(z - start) > 1).map((z) => tick(z, 4)).join(''), { tone: 'hi', free: 'end' }) + L(tick(start, RULER.half * 2), { tone: 'hi', className: 'mark' }),
    });
    slab(layer, 'gauge.cap', 'dark', plan(strip.x - 0.8, strip.y - 0.4, strip.w + 1.6, strip.d + 0.8, 0.8), RULER.top, 2, { seg: 2 });
    cylinder(layer, 'gel.plate', 'brass', [x, GEL.y], PLATE.r + 0.8, DECK, GEL.z - DECK, { bevel: 0.3, seg: 48 });
    // 젤은 화면 코드가 그린다. 추가 떠 있지 않은지 재도록 모양만 적어 둔다.
    list.add(layer, 'gel.body', '', [['cylinder', x, GEL.y, GEL.r, GEL.z, GEL.h]]);
  }
}

/** 추 하나. 가운데 젤 위, 누르기 전 높이에 그려 두고 화면 코드가 옮긴다. */
export function weight({ slab, cylinder }, layer = 'tool') {
  const c = [GELS[1], GEL.y];
  cylinder(layer, 'weight.plate', 'brass', c, PLATE.r, GEL.z + GEL.h, PLATE.h, { bevel: 0.5, seg: 48 });
  const z = GEL.z + GEL.h + PLATE.h;
  cylinder(layer, 'weight.body', 'steel', c, WEIGHT.r, z, WEIGHT.h, { bevel: 0.8, seg: 48 });
  // 눈금자를 가리키는 바늘
  slab(layer, 'weight.pointer', 'dark', plan(c[0] - 1.3, RULER.y, 2.6, GEL.y - 5 - RULER.y, 0.3), z + WEIGHT.h, 1.6, { seg: 2, bevel: 0.2 });
  cylinder(layer, 'weight.step', 'brass', c, 5, z + WEIGHT.h, 2, { bevel: 0.4, seg: 40 });
  cylinder(layer, 'weight.stem', 'steel', c, 2.2, z + WEIGHT.h + 2, 3, { seg: 24 });
  cylinder(layer, 'weight.knob', 'dark', c, 4.6, z + WEIGHT.h + 5, 4, { bevel: 0.8, seg: 32 });
}

export const gelShape = () => ({
  /** 눈금자 위에 적는 이름 자리 */
  NAMES: GELS.map((x) => ({ label: at([x, RULER.y, RULER.top + 7]) })),
  GELS: GELS.map((x) => ({ floor: oval(x, GEL.y, GEL.z, GEL.r), mouth: oval(x, GEL.y, GEL.z + GEL.h, GEL.r) })),
});

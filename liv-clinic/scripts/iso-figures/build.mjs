// 시술 페이지의 입체 도해를 만든다. 그림 파일(public/images)과 움직이는 부분의 좌표(*.generated.ts)를 함께 낸다.
//   npm run build:figures            만들기 (그림이 달라지면 VERSION 을 올리고 npm run assets:record)
//   npm run build:figures -- --check 커밋된 파일이 이 코드에서 나온 것인지 확인
//   ANATOMY_DIR=<anatomy 폴더> node scripts/iso-figures/build.mjs --audit=thermage   부품 겹침과 앞뒤 순서 검사(개발용)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as B from './bench.mjs';
import { FIGURES, PARK, assemble } from './figures.mjs';

/** 기구가 팔 속으로 올라가는 거리(세계 단위) */
const LIFT = 7;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** 그림 주소에 붙는 번호. 방문자의 브라우저가 1년 동안 들고 있으므로 그림이 바뀌면 올린다. */
const VERSION = 2;
const IMAGES = '/images/lifting/figures';
const OUT = 'src/components/figures/generated';

const tokenCss = readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
const token = (name) => new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokenCss)[1].toLowerCase();
const TOKENS = { cta: token('cta'), walnut: token('walnut'), ink: token('primary-ink'), lamp: token('lamp') };

// ── 앞뒤 순서 ─────────────────────────────────────────────────
// 그림은 아래에서 위로 겹친다: 받침, 블록(왼쪽의 자나 온도계까지), 화면 코드, 기구, 팔.
const ORDER = ['bench', 'block', 'cursor', 'cartridge', 'tool', 'arm'];
/** 나란히 놓은 기구는 'tool-ulthera' 처럼 시술마다 겹이 따로 있다 */
const tier = (layer) => ORDER.indexOf(layer.split('-')[0]);
/** 받침과 짧은 팔은 이 그림의 것을 다른 그림도 함께 쓴다 */
const FIRST = 'ulthera';
const orderFile = (name) => path.join(ROOT, `scripts/iso-figures/order/${name}.json`);
const readOrder = (name) => JSON.parse(readFileSync(orderFile(name), 'utf8'));

/** 이름이 같은 부품에 번호를 붙인다 */
const numbered = (parts) => {
  const seen = new Map();
  for (const part of parts) { const n = seen.get(part.name) ?? 0; seen.set(part.name, n + 1); if (n) part.name = `${part.name}#${n + 1}`; }
};

const audited = process.argv.find((arg) => arg.startsWith('--audit='))?.slice(8);
if (audited) {
  const dir = process.env.ANATOMY_DIR;
  if (!dir) throw new Error('ANATOMY_DIR 에 anatomy 폴더를 적어 주세요.');
  const A = await import(pathToFileURL(path.join(dir, 'kit/audit.mjs')).href);
  assemble(audited, ({ spec, list, x }) => {
    // 기구가 팔 속으로 오르내리는 움직임은 넣지 않는다 — 목이 팔을 지나는 것이 맞는 모양이다
    const MOVES = { head: [spec.compose ? 0 : B.STOPS[2] + PARK - x, 0, 0], cursor: [0, 0, -(spec.travel ?? 0)] };
    const R = A.recorder(B.P, { order: ['head', 'cursor'], spring: { stagger: 0.035 } });
    for (const part of list.parts) {
      const shapes = part.shapes.map(([kind, ...a]) => R.solid(kind === 'slab' ? A.slab(a[0], a[1], a[2], { name: part.name }) : A.cylinder(a[0], a[1], a[2], a[3], a[4], { name: part.name })));
      R.put({ piece: part.piece ?? 'still', name: part.name, move: MOVES[part.piece] ?? [0, 0, 0], at: [0, 0, 0], svg: part.svg, shapes, part });
    }
    A.settle(R, B.P);
    // 한 겹 안에서는 잰 순서대로, 겹끼리는 ORDER 대로 — 그 순서가 어느 자리에서도 맞는지 검사한다
    const shared = audited === FIRST || spec.compose ? [] : readOrder(FIRST);
    const rank = (item) => { const at = shared.indexOf(item.part.name); return ['bench', 'arm'].includes(item.part.layer) && at >= 0 ? at : item.key; };
    numbered(list.parts);
    const ranked = [...R.items].sort((a, b) => tier(a.part.layer) - tier(b.part.layer) || rank(a) - rank(b));
    ranked.forEach((item, i) => { item.key = tier(item.part.layer) * 1e5 + i * 1e3; });
    mkdirSync(path.dirname(orderFile(audited)), { recursive: true });
    writeFileSync(orderFile(audited), `${JSON.stringify(ranked.map((item) => item.part.name))}\n`);
    A.auditOrExit(R, B.P, { argv: ['--audit'] });
  });
  process.exit();
}

// ── 줄이기 ───────────────────────────────────────────────────
const SHORT = [
  [/<g class="iso-solid"(?: data-lit="")?(?: data-seamless="")?>/g, '<g>'],
  [/class="iso-fill"/g, 'class="f"'],
  [/class="iso-top"/g, 'class="t"'],
  [/class="iso-shade" data-shade="(\d)"/g, 'class="s$1"'],
  [/class="iso-line(?: iso-(?:crease|bevel|edge))?( mark)?" data-tone="(?:faint|lo)"/g, 'class="l lo$1"'],
  [/class="iso-line(?: iso-(?:crease|bevel|edge))?( mark)?" data-tone="(\w+)"/g, 'class="l $2$1"'],
  [/<g class="iso-dots" data-tone="(\w+)">/g, '<g class="d $1">'],
  [/ data-free="\w*"/g, ''],
];
/** 'M10 20L12 23…' 를 앞 점에서 얼마나 움직였는지로 바꿔 적는다(파일이 3분의 1쯤 준다) */
const relative = (d) => {
  if (!/^[MLZ\d.\s-]+$/.test(d)) return d;
  const round = (v) => Math.round(v * 10) / 10;
  const join = (a, b) => `${a}${b < 0 ? '' : ' '}${b}`;
  let out = '';
  let [x, y] = [0, 0];
  for (const [, run, close] of d.matchAll(/M([^MZ]+)(Z?)/g)) {
    const points = run.split('L').map((p) => p.trim().split(/\s+/).map(Number));
    out += points.map(([px, py], i) => { const step = i === 0 ? [px, py] : [round(px - x), round(py - y)]; [x, y] = [px, py]; return (i === 0 ? 'M' : i === 1 ? 'l' : step[0] < 0 ? '' : ' ') + join(...step); }).join('') + close.toLowerCase();
  }
  return out;
};
const shorten = (svg) => SHORT.reduce((text, [from, to]) => text.replace(from, to), svg).replace(/ d="([^"]+)"/g, (_, d) => ` d="${relative(d)}"`);
const materials = (body) => new Set([...body.matchAll(/class="m-(\w+)"/g)].map(([, name]) => name));
const file = (body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B.SET.w} ${B.SET.h}" width="${B.SET.w}" height="${B.SET.h}">${defs}<style>${B.css(TOKENS, materials(body))}</style>${shorten(body)}</svg>\n`;
/** 받침은 바닥 그림자와 함께 */
const standing = (body) => file(
  `<path d="${B.halo()}" fill="${TOKENS.cta}" opacity=".3" filter="url(#b)" transform="translate(0 6)"/>${body}`,
  '<filter id="b" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="9"/></filter>',
);
const srcOf = (name) => `${IMAGES}/${name}-${VERSION}.svg`;

const pct = ([x, y]) => [Number(((x / B.SET.w) * 100).toFixed(3)), Number(((y / B.SET.h) * 100).toFixed(3))];
/** 화면 코드에 바로 들어가는 조각은 그림 파일의 <style> 을 못 쓴다 — 색을 속성으로 적는다 */
const painted = (svg) => {
  const rules = new Map([...B.css(TOKENS).matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector, body]) => [selector, body]));
  const material = /class="m-(\w+)"/.exec(svg)[1];
  const attributes = (names) =>
    names.split(' ').flatMap((name) => [rules.get(`.${name}`), rules.get(`.m-${material} .${name}`)]).filter(Boolean).join(';').split(';')
      .map((rule) => { const [key, value] = rule.split(':'); return `${key}="${value}"`; }).join(' ');
  return svg.replace(/<path class="([^"]+)"/g, (_, names) => `<path ${attributes(names)}`).replace(/<g class="m-\w+">/g, '<g>');
};
const HEAD = '// scripts/iso-figures/build.mjs 가 만든다. 직접 고치지 않는다.\n';
/** 긴 배열은 한 원소를 한 줄로 */
const literal = (value) => (Array.isArray(value) && typeof value[0] === 'object' ? `[\n${value.map((item) => `  ${JSON.stringify(item)},`).join('\n')}\n]` : JSON.stringify(value));
const round = (v) => Number(v.toFixed(4));

const { front, top, alongX, down } = B.faces();
const stage = `${HEAD}
/** 그림의 좌표계 */
export const VIEW = { width: ${B.SET.w}, height: ${B.SET.h} } as const;

/** 이 행렬을 건 그룹 안에 (x, 깊이)로 그리면 블록 앞면에 붙는다 */
export const FRONT = 'matrix(${front.map(round).join(' ')})';

/** 이 행렬을 건 그룹 안에 (x, y)로 그리면 살갗(블록 윗면)에 붙는다 */
export const TOP = 'matrix(${top.map(round).join(' ')})';

/** 가로대를 따라 x 로 1 옮길 때 화면에서 움직이는 거리(그림 크기에 대한 %) */
export const RAIL = [${round((alongX[0] / B.SET.w) * 100)}, ${round((alongX[1] / B.SET.h) * 100)}] as const;
/** 깊이 1 이 화면에서 차지하는 높이(좌표) */
export const DEPTH = ${round(down[1])};
/** 기구를 다 들어 올렸을 때의 높이(그림 높이에 대한 %)와 쉬는 자리(x) */
export const LIFT = ${round(((LIFT * down[1]) / B.SET.h) * 100)};
export const PARKED = ${B.STOPS[2] + PARK};

export const BENCH = '${srcOf('bench')}';
export const ARM = '${srcOf('arm')}';
`;

/** 화면 코드가 쓰는 자리. 좌표 이름이 label 인 것은 그림 크기에 대한 % 로 바꾼다. */
const forScreen = (value) =>
  Array.isArray(value) ? value.map(forScreen)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, key === 'label' ? pct(v) : forScreen(v)]))
      : typeof value === 'string' && /^M/.test(value) ? relative(value) : value;

/** 그림 하나에서 나오는 파일들 */
const outputs = (name) => assemble(name, ({ spec, list, names, lamp, x, data, files }) => {
  numbered(list.parts);
  const order = readOrder(name);
  const parts = new Map(list.parts.map((part) => [part.name, part]));
  if (order.length !== parts.size || order.some((part) => !parts.has(part))) throw new Error(`${name}: 부품이 바뀌었습니다. --audit=${name} 으로 순서를 다시 재 주세요.`);
  const markup = (layer) => order.map((part) => parts.get(part)).filter((part) => part.layer === layer).map((part) => part.svg).join('');
  const draw = (layer) => (layer === 'bench' ? standing : file)(markup(layer));

  // 피부 블록 하나짜리 그림은 받침과 짧은 팔을 첫 그림의 것으로 함께 쓴다
  const own = { ...files, ...(name === FIRST ? { bench: 'bench', arm: 'arm' } : {}), ...(name === 'thread' ? { arm: 'arm-long' } : {}), ...(name === 'shurink' ? { cartridge: 'cartridge' } : {}) };
  const pictures = Object.fromEntries(Object.entries(own).map(([layer, title]) => [`public${srcOf(title)}`, draw(layer)]));
  const cursor = markup('cursor');
  const model = spec.compose
    ? `/** 그림 파일 */\nexport const FILES = ${JSON.stringify(Object.fromEntries(Object.entries(files).map(([layer, title]) => [layer.replace(/^tool-/, ''), srcOf(title)])), null, 2)} as const;\n`
    : `/** 그림 파일, 기구를 그려 둔 자리(x), 표시창의 불, 층 이름을 두는 자리(위에서 아래로, %) */\nexport const MODEL = ${JSON.stringify({
      skin: srcOf(files.block), tool: srcOf(files.tool), ...(own.arm && name !== FIRST ? { arm: srcOf(own.arm) } : {}), ...(own.cartridge ? { cartridge: srcOf(own.cartridge) } : {}), x, lamp: lamp && relative(lamp), names: names.map(pct),
    }, null, 2)} as const;\n`;
  const code = [
    HEAD,
    model,
    ...Object.entries(data).map(([key, value]) => `export const ${key} = ${literal(forScreen(value))} as const;\n`),
    ...(cursor ? [`/** 자를 타는 바늘. 첫 자리의 깊이에 그려 두었다. */\nexport const CURSOR = ${JSON.stringify(painted(shorten(cursor)))};\n`] : []),
  ].join('\n');
  return { [`${OUT}/${name}.ts`]: code, ...pictures };
});

const targets = { [`${OUT}/stage.ts`]: stage, ...Object.assign({}, ...Object.keys(FIGURES).map(outputs)) };
if (process.argv.includes('--check')) {
  const eol = (s) => s.replace(/\r\n/g, '\n');
  const stale = Object.entries(targets).filter(([f, body]) => !existsSync(path.join(ROOT, f)) || eol(readFileSync(path.join(ROOT, f), 'utf8')) !== eol(body)).map(([f]) => f);
  if (stale.length) {
    console.error(`[iso-figures] 생성 코드와 다른 파일: ${stale.join(', ')}`);
    process.exit(1);
  }
  console.log('[iso-figures] ok');
} else {
  for (const [f, body] of Object.entries(targets)) {
    mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
    writeFileSync(path.join(ROOT, f), body);
    console.log(`${f}  ${(body.length / 1024).toFixed(1)}KB`);
  }
}

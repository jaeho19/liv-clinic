#!/usr/bin/env node
/**
 * verify-public-assets.mjs — 같은 이름으로 내용이 바뀐 그림 · 영상을 막는다.
 *
 * public/images, public/videos, public/models 는 브라우저가 1년 동안 다시 묻지 않는다(netlify.toml, immutable).
 * 같은 이름으로 덮어쓰면 한 번이라도 본 방문자에게는 옛 그림이 1년까지 남는다.
 * 그래서 파일마다 내용의 지문을 public-assets.json 에 적어 두고, 이름은 같은데 지문이 다르면 빌드를 멈춘다.
 *
 *   npm run verify:assets   검사 (npm run build 앞에서 저절로 돈다)
 *   npm run assets:record   새로 넣은 파일을 목록에 적는다. 이미 적힌 이름의 내용이 바뀌었으면 거절한다.
 *
 * 그림을 바꿀 때는 새 이름으로 넣고(예: hero-1.jpg → hero-2.jpg) 코드의 주소를 고친 뒤 assets:record 를 돌린다.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDERS = ['images', 'videos', 'models'];
/** 글자로 된 파일은 이 PC(CRLF)와 Netlify(LF)의 줄바꿈이 다르다 — 줄바꿈을 맞춰 센다 */
const TEXT = /\.(svg|html?|md|txt|json|css|js)$/i;

function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(path.join(dir, e.name)) : [path.join(dir, e.name)]
  );
}

const sorted = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/** { 'images/a.jpg': 지문 } — public 기준 경로, 이름순 */
export function hashAssets(root) {
  const base = path.join(root, 'public');
  return sorted(
    FOLDERS.flatMap((f) => listFiles(path.join(base, f))).map((file) => {
      const name = path.relative(base, file).split(path.sep).join('/').normalize('NFC');
      const body = TEXT.test(name) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : readFileSync(file);
      return [name, createHash('sha256').update(body).digest('hex').slice(0, 16)];
    })
  );
}

const readList = (listFile) => (existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : {});

export function checkAssets(root, listFile, now = hashAssets(root)) {
  const known = readList(listFile);
  return {
    changed: Object.keys(now).filter((f) => known[f] && known[f] !== now[f]),
    added: Object.keys(now).filter((f) => !known[f]),
    removed: Object.keys(known).filter((f) => !now[f]),
  };
}

/** 새 파일을 목록에 더한다. 지운 파일의 기록은 남겨 같은 이름을 다시 쓰지 못하게 한다. */
export function recordAssets(root, listFile) {
  const now = hashAssets(root);
  const { changed, added } = checkAssets(root, listFile, now);
  if (changed.length > 0) throw new Error(`같은 이름으로 내용이 바뀐 파일이 있습니다: ${changed.join(', ')}`);
  writeFileSync(listFile, `${JSON.stringify(sorted(Object.entries({ ...readList(listFile), ...now })), null, 2)}\n`);
  return added;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const listFile = path.join(root, 'public-assets.json');
  const how =
    '방문자의 브라우저가 옛 파일을 1년 동안 들고 있습니다. 새 이름으로 넣고 코드의 주소를 고친 뒤 npm run assets:record 를 돌려 주세요.';
  if (process.argv.includes('--record')) {
    try {
      const added = recordAssets(root, listFile);
      console.log(`[public-assets] 새 파일 ${added.length}개를 적었습니다.${added.map((f) => `\n  + ${f}`).join('')}`);
    } catch (e) {
      console.error(`[public-assets] ${e.message}\n${how}`);
      process.exit(1);
    }
  } else {
    const { changed, added } = checkAssets(root, listFile);
    if (changed.length > 0) console.error(`[public-assets] 같은 이름으로 내용이 바뀐 파일:${changed.map((f) => `\n  ! ${f}`).join('')}\n${how}`);
    if (added.length > 0) console.error(`[public-assets] 목록에 없는 새 파일:${added.map((f) => `\n  + ${f}`).join('')}\nnpm run assets:record 로 적은 뒤 public-assets.json 을 함께 커밋해 주세요.`);
    if (changed.length + added.length > 0) process.exit(1);
    console.log('[public-assets] ok');
  }
}

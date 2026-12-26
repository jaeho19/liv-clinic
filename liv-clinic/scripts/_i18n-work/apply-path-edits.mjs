// 번역 JSON 을 경로로 고친다 — 바이트 보존.
// 사용: node scripts/_i18n-work/apply-path-edits.mjs <edits.json>
// edits.json: { "ja": { "set": { "a.b.0.c": "새 값" }, "delete": ["a.b.1", "a.d"] }, ... }
//   - set 은 이미 있는 값만 바꾼다. delete 는 키나 배열 칸을 쉼표·줄바꿈까지 함께 지운다.
//   - set 을 먼저 하고 delete 를 한다. 경로의 배열 번호는 모두 지우기 전 번호로 적는다.
// 메시지 파일은 혼합 EOL(\r\r\n, \r\n, \n, 고립 \r)이라 절대 재직렬화하지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const listPath = process.argv[2];
if (!listPath) throw new Error('usage: node apply-path-edits.mjs <edits.json>');
const edits = JSON.parse(fs.readFileSync(listPath, 'utf8'));
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'messages');

/** 값마다 원문 안의 시작과 끝을 적은 나무. items 는 [키, 항목 시작, 값] */
function parse(raw) {
  let i = 0;
  const ws = () => { while (' \t\r\n'.includes(raw[i]) && i < raw.length) i++; };
  const str = () => {
    const start = i++;
    while (raw[i] !== '"') i += raw[i] === '\\' ? 2 : 1;
    i++;
    return JSON.parse(raw.slice(start, i));
  };
  const value = () => {
    ws();
    const start = i;
    if (raw[i] === '"') { str(); return { start, end: i }; }
    if (raw[i] !== '{' && raw[i] !== '[') {
      while (!',}] \t\r\n'.includes(raw[i])) i++;
      return { start, end: i };
    }
    const isObject = raw[i++] === '{';
    const items = [];
    for (ws(); raw[i] !== '}' && raw[i] !== ']'; ws()) {
      if (raw[i] === ',') { i++; ws(); }
      const at = i;
      let key = String(items.length);
      if (isObject) { key = str(); ws(); i++; }
      items.push([key, at, value()]);
    }
    i++;
    return { start, end: i, items };
  };
  return value();
}

function find(tree, dotted) {
  let node = tree;
  let parent = null;
  let index = -1;
  for (const key of dotted.split('.')) {
    parent = node;
    index = (node.items ?? []).findIndex(([k]) => k === key);
    if (index < 0) throw new Error(`없는 경로: ${dotted} (${key})`);
    node = node.items[index][2];
  }
  return { node, parent, index };
}

for (const [lang, { set = {}, delete: remove = [] }] of Object.entries(edits)) {
  const file = path.join(root, `${lang}.json`);
  let raw = fs.readFileSync(file, 'utf8');

  // 뒤에서부터 바꾸면 앞쪽 자리가 밀리지 않는다
  const tree = parse(raw);
  const spans = Object.entries(set).map(([p, v]) => ({ ...find(tree, p).node, p, v }));
  spans.sort((a, b) => b.start - a.start);
  let same = 0;
  for (const { start, end, items, p, v } of spans) {
    if (items) throw new Error(`${lang} ${p}: 글이나 숫자가 아니다`);
    const next = JSON.stringify(v);
    if (raw.slice(start, end) === next) same++;
    raw = raw.slice(0, start) + next + raw.slice(end);
  }

  // 같은 배열에서 여러 칸을 지워도 번호가 어긋나지 않게 뒤 번호부터 지운다
  const order = remove.map((p) => ({ p, at: find(parse(raw), p).parent.items[find(parse(raw), p).index][1] }));
  order.sort((a, b) => b.at - a.at);
  for (const { p } of order) {
    const { parent, index } = find(parse(raw), p);
    const { items } = parent;
    if (items.length === 1) throw new Error(`${lang} ${p}: 지우면 묶음이 빈다`);
    const last = index === items.length - 1;
    const from = last ? items[index - 1][2].end : items[index][1];
    const to = last ? items[index][2].end : items[index + 1][1];
    raw = raw.slice(0, from) + raw.slice(to);
  }

  JSON.parse(raw); // 무결성
  fs.writeFileSync(file, raw, 'utf8');
  console.log(`${lang}.json: 바꿈 ${spans.length - same}(이미 같음 ${same}), 지움 ${remove.length}`);
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkAssets, hashAssets, recordAssets } from '../verify-public-assets.mjs';

function sandbox(run) {
  const dir = mkdtempSync(path.join(tmpdir(), 'liv-assets-'));
  const put = (f, s) => { mkdirSync(path.dirname(path.join(dir, 'public', f)), { recursive: true }); writeFileSync(path.join(dir, 'public', f), s); };
  try { run({ dir, put, list: path.join(dir, 'assets.json') }); } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('images 와 videos 의 파일을 모두 센다 (한글 이름 포함, 다른 폴더는 뺀다)', () =>
  sandbox(({ dir, put }) => {
    put('images/a.jpg', '1'); put('images/깊은/나.png', '2'); put('videos/v.webm', '3'); put('fonts/f.woff2', '4');
    assert.deepEqual(Object.keys(hashAssets(dir)), ['images/a.jpg', 'images/깊은/나.png', 'videos/v.webm']);
  }));

test('같은 이름으로 내용이 바뀌면 걸린다', () =>
  sandbox(({ dir, put, list }) => {
    put('images/a.jpg', '1'); put('videos/v.webm', '3');
    recordAssets(dir, list);
    assert.deepEqual(checkAssets(dir, list), { changed: [], added: [], removed: [] });
    put('images/a.jpg', '바뀜');
    assert.deepEqual(checkAssets(dir, list).changed, ['images/a.jpg']);
  }));

test('목록에 없는 새 파일도 걸린다 — 적어 두지 않으면 다음에 바뀐 것을 알 수 없다', () =>
  sandbox(({ dir, put, list }) => {
    put('images/a.jpg', '1'); recordAssets(dir, list);
    put('images/b.jpg', '2');
    assert.deepEqual(checkAssets(dir, list), { changed: [], added: ['images/b.jpg'], removed: [] });
  }));

test('기록 명령은 새 파일만 더하고, 바뀐 파일은 거절하며 목록을 고치지 않는다', () =>
  sandbox(({ dir, put, list }) => {
    put('images/a.jpg', '1'); recordAssets(dir, list);
    const before = readFileSync(list, 'utf8');
    put('images/a.jpg', '바뀜'); put('images/b.jpg', '2');
    assert.throws(() => recordAssets(dir, list), /images\/a\.jpg/);
    assert.equal(readFileSync(list, 'utf8'), before);
  }));

test('지운 파일의 기록은 남긴다 — 같은 이름을 다른 그림에 다시 쓰면 걸리게', () =>
  sandbox(({ dir, put, list }) => {
    put('images/a.jpg', '1'); put('images/b.jpg', '2'); recordAssets(dir, list);
    rmSync(path.join(dir, 'public/images/a.jpg'));
    assert.deepEqual(checkAssets(dir, list), { changed: [], added: [], removed: ['images/a.jpg'] });
    recordAssets(dir, list);
    put('images/a.jpg', '다른 그림');
    assert.deepEqual(checkAssets(dir, list).changed, ['images/a.jpg']);
  }));

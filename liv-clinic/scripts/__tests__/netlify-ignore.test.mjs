import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isUnusedBySite, shouldSkipBuild } from '../netlify-ignore.mjs';

const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../netlify-ignore.mjs');

test('사이트에 쓰지 않는 파일: 루트 docs · output · 루트의 .md 뿐', () => {
  for (const f of ['docs/01-plan/a.md', 'docs/x/y.html', 'output/a.xlsx', 'CLAUDE.md', '한글 문서.md']) assert.equal(isUnusedBySite(f), true, f);
  for (const f of [
    'liv-clinic/content/guides/ko/ulthera.md', // 칼럼과 가이드의 원본
    'liv-clinic/README.md',
    'liv-clinic/docs/a.md',
    'liv-clinic/src/app/page.tsx',
    'netlify.toml',
    'docs.md.ts',
    'documents/a.pdf',
  ]) assert.equal(isUnusedBySite(f), false, f);
});

test('쓰지 않는 파일만 바뀌었을 때만 건너뛴다', () => {
  assert.equal(shouldSkipBuild({ cached: 'a', current: 'b', files: ['docs/a.md', 'README.md'] }), true);
  assert.equal(shouldSkipBuild({ cached: 'a', current: 'b', files: ['docs/a.md', 'liv-clinic/content/guides/ko/a.md'] }), false);
});

test('지난 배포와 같은 커밋이면 반드시 빌드한다 — 휴진일은 환경변수만 바꾸고 다시 배포한다', () => {
  assert.equal(shouldSkipBuild({ cached: 'a', current: 'a', files: [] }), false);
});

test('비교할 수 없으면 빌드한다', () => {
  assert.equal(shouldSkipBuild({ cached: '', current: 'b', files: ['docs/a.md'] }), false);
  assert.equal(shouldSkipBuild({ cached: 'a', current: undefined, files: ['docs/a.md'] }), false);
  assert.equal(shouldSkipBuild({ cached: 'a', current: 'b', files: [] }), false);
  assert.equal(shouldSkipBuild({ cached: 'a', current: 'b', files: null }), false);
});

test('실제 깃 저장소에서: 종료 코드 0 = 건너뛰기, 1 = 빌드 (base 폴더에서 실행)', () => {
  const repo = mkdtempSync(path.join(tmpdir(), 'liv-ignore-'));
  try {
    const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { cwd: repo, encoding: 'utf8' }).trim();
    const put = (f, s) => { mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); writeFileSync(path.join(repo, f), s); };
    const commit = () => { git('add', '-A'); git('commit', '-qm', 'x'); return git('rev-parse', 'HEAD'); };
    const run = (cached, current) =>
      spawnSync(process.execPath, [SCRIPT], { cwd: path.join(repo, 'liv-clinic'), env: { ...process.env, CACHED_COMMIT_REF: cached, COMMIT_REF: current } }).status;
    git('init', '-q');
    put('liv-clinic/content/guides/ko/a.md', '본문은 충분히 길어서 이름 바꾸기로 잡힌다\n'.repeat(5));
    const c1 = commit();
    put('docs/한글 이름.md', '문서'); put('메모.md', '메모');
    const c2 = commit();
    put('liv-clinic/content/guides/ko/a.md', '고친 본문\n');
    const c3 = commit();
    put('docs/b.md', 'b');
    const c4 = commit();
    git('mv', 'liv-clinic/content/guides/ko/a.md', 'docs/a.md'); mkdirSync(path.join(repo, 'liv-clinic'), { recursive: true });
    const c5 = commit();
    assert.equal(run(c1, c2), 0, '문서만 바뀜');
    assert.equal(run(c2, c3), 1, '가이드 본문이 바뀜');
    assert.equal(run(c2, c4), 1, '여러 커밋 가운데 하나가 사이트를 바꿈');
    assert.equal(run(c4, c5), 1, '사이트 파일을 docs 로 옮김');
    assert.equal(run(c4, c4), 1, '같은 커밋');
    assert.equal(run('0'.repeat(40), c4), 1, '지난 커밋을 찾을 수 없음');
    assert.equal(run('', c4), 1, '지난 커밋 정보 없음');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

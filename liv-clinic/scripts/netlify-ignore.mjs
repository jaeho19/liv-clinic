#!/usr/bin/env node
/**
 * netlify-ignore.mjs — 사이트에 쓰지 않는 파일만 바뀐 커밋은 Netlify 빌드를 건너뛴다.
 *
 * liv-clinic/netlify.toml 의 [build] ignore 가 base 폴더(liv-clinic)에서 부른다.
 * 종료 코드 0 = 건너뛰기, 1 = 빌드. 조금이라도 확실하지 않으면 빌드한다.
 *
 *   - 건너뛰는 것은 리포 루트의 docs/ · output/ · *.md 뿐이다.
 *     liv-clinic/content/guides 의 *.md 는 칼럼과 가이드의 원본이라 반드시 빌드한다.
 *   - 지난 배포와 커밋이 같으면 빌드한다. 휴진일(CHAT_CLOSED_DATES)처럼 환경변수만 바꾸고 다시 배포할 때다.
 *     캐시를 지우고 배포할 때도 Netlify 가 두 값을 같게 준다.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 리포 루트 기준 경로가 사이트에 쓰이지 않는 파일인가 */
export function isUnusedBySite(file) {
  return /^(docs|output)\//.test(file) || /^[^/]+\.md$/.test(file);
}

export function shouldSkipBuild({ cached, current, files }) {
  if (!cached || !current || cached === current) return false;
  return Array.isArray(files) && files.length > 0 && files.every(isUnusedBySite);
}

/** 두 커밋 사이에 바뀐 파일(리포 루트 기준). 비교할 수 없으면 null */
function changedFiles(cached, current) {
  try {
    // --no-renames: 사이트 파일을 docs/ 로 옮긴 커밋이 "docs 파일 하나"로 보이지 않게. -z: 한글 이름을 그대로 받는다
    const out = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', cached, current], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { CACHED_COMMIT_REF: cached, COMMIT_REF: current } = process.env;
  const files = cached && current && cached !== current ? changedFiles(cached, current) : null;
  const skip = shouldSkipBuild({ cached, current, files });
  console.log(
    skip
      ? `[netlify-ignore] 문서만 바뀌어 빌드를 건너뜁니다(파일 ${files.length}개).`
      : `[netlify-ignore] 빌드합니다(${cached && cached === current ? '같은 커밋을 다시 배포' : files ? '사이트 파일이 바뀜' : '비교할 수 없음'}).`
  );
  process.exit(skip ? 0 : 1);
}

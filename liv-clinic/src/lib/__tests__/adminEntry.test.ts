/**
 * 관리자 로그인 단추는 있되, 공개 화면에 그 주소로 가는 링크는 없다.
 * 2026-12-28 링크를 없앴다가 드나들기 불편해 단추로 되살렸다. 다시 링크로 바꾸면 검색 로봇이 따라간다.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminLoginPath, openAdminLogin } from '../adminEntry';

const LAYOUT = path.resolve(__dirname, '../../components/layout');
const read = (file: string) => readFileSync(path.join(LAYOUT, file), 'utf8');

describe('관리자 로그인 단추', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('관리자 로그인 주소로 옮긴다', () => {
    const assign = vi.fn();
    vi.stubGlobal('window', { location: { assign } });
    openAdminLogin();
    expect(adminLoginPath()).toBe('/admin/login');
    expect(assign).toHaveBeenCalledWith('/admin/login');
  });

  it.each(['Header.tsx', 'MobileMenu.tsx'])('%s 에 단추가 있고 관리자 주소는 적혀 있지 않다', (file) => {
    const source = read(file);
    expect(source).toContain('onClick={openAdminLogin}');
    expect(source).not.toMatch(/\/admin\b/);
  });

  it('주소를 만드는 파일에도 경로가 통째로 적혀 있지 않다', () => {
    expect(readFileSync(path.resolve(__dirname, '../adminEntry.ts'), 'utf8')).not.toContain('/admin');
  });
});

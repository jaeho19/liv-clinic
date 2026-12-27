/**
 * 화면에 보이는 링크를 미리 받지 않는다.
 * 홈을 한 번 끝까지 내리면 PC 97건, 휴대폰 77건을 미리 받았다(2026-12-24 운영 측정). 요청 수가 곧 Netlify 비용이다.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import type { ComponentProps } from 'react';

const { seen } = vi.hoisted(() => ({ seen: [] as { href: unknown; prefetch: unknown }[] }));
vi.mock('next/link', () => ({
  default: ({ href, prefetch, children }: { href: string; prefetch?: unknown; children?: React.ReactNode }) => {
    seen.push({ href, prefetch });
    return <a href={href}>{children}</a>;
  },
}));

import { Link } from '../routing';

const renderLink = (props: Partial<ComponentProps<typeof Link>>) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="ko">
      <Link href="/lifting" {...props}>리프팅</Link>
    </NextIntlClientProvider>,
  );

describe('공용 Link', () => {
  beforeEach(() => { seen.length = 0; });

  it('기본은 미리 받지 않고 주소와 글자는 그대로다', () => {
    expect(renderLink({})).toBe('<a href="/ko/lifting">리프팅</a>');
    expect(seen).toEqual([{ href: '/ko/lifting', prefetch: false }]);
  });

  it('prefetch 를 직접 적은 링크는 그 값을 따른다', () => {
    renderLink({ prefetch: true });
    expect(seen[0].prefetch).toBe(true);
  });
});

describe('next/link 를 바로 쓰는 공개 화면', () => {
  const SRC = path.resolve(__dirname, '../..');
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__') && !f.startsWith('app/admin/') && !f.startsWith('components/admin/'))
    .map((f) => ({ file: f, source: readFileSync(path.join(SRC, f), 'utf8') }))
    .filter(({ source }) => /from 'next\/link'/.test(source));

  it('검사할 파일을 찾았다', () => {
    // 헤더의 관리자 링크를 없앤 뒤로(2026-12) next/link 를 바로 쓰는 공개 화면은 가이드와 not-found 다
    expect(files.map((f) => f.file)).toContain('components/guides/GuideCard.tsx');
  });

  it.each(files.map(({ file, source }) => [file, source] as const))('%s 의 모든 링크가 prefetch={false} 로 시작한다', (_file, source) => {
    const name = source.match(/import (\w+) from 'next\/link'/)![1];
    const openings = source.split(new RegExp(`<${name}\\b`)).slice(1);
    expect(openings.length).toBeGreaterThan(0);
    for (const rest of openings) {
      expect(rest.slice(0, 80)).toMatch(/^\s+prefetch=\{false\}/);
    }
  });
});

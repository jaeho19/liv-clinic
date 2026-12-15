import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const src = readFileSync(new URL('../page.tsx', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../layout.tsx', import.meta.url), 'utf8');

describe('의료진 페이지 — 접힌 목록이 서버 HTML 에 남는다', () => {
  it('조건부 렌더를 쓰지 않는다', () => {
    expect(src).not.toMatch(/\{isOpen && \(/);
    expect(src).toContain("from '@/components/ui/CollapsibleContent'");
  });
  it('목록 원본은 한 곳', () => {
    expect(src).toContain("from '@/lib/doctors/kimAcademic'");
    expect(src).not.toMatch(/const KIM_JOURNAL_PUBLICATIONS\s*[:=]/);
    expect(layout).toContain("from '@/lib/doctors/kimAcademic'");
    expect(layout).not.toMatch(/type: 'sci'/);
  });
  it('미디어·언론 보도는 항목이 있을 때만 그린다', () => {
    expect(src).toMatch(/mediaAppearances\.length > 0 && \(\s*<CollapsibleSection/);
  });
});

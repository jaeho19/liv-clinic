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
  it('구조화 데이터용 코드에 화면과 다른 약력을 따로 적어 두지 않는다', () => {
    // 2026-12-15 병원 확인: 학력은 고려대학교. 출처 없이 들어가 있던 다른 학교 이름과 경력은 지웠다.
    expect(layout).not.toMatch(/한양대학교|임상강사|APTOS International 인증의/);
    expect(layout).not.toMatch(/education: \[\s*'/);
  });
  it('미디어·언론 보도는 항목이 있을 때만 그린다', () => {
    expect(src).toMatch(/mediaAppearances\.length > 0 && \(\s*<CollapsibleSection/);
  });
});

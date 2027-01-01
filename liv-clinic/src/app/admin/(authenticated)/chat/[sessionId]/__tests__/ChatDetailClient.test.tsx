/**
 * 관리자 채팅 상세 머리말 — 손님 번호 · 메신저 저장 이름 · 상담 요지 (2027-01).
 * 환경은 `node`(jsdom 없음)라 처음 그려지는 모습(정적 마크업)을 검사한다. 실시간 구독 · 복사 단추의 동작은 그려지지 않는다.
 */
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps, ReactNode } from 'react';

vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children?: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock('@/lib/supabase-browser', () => ({ createClient: vi.fn() }));
vi.mock('@/lib/analytics-events', () => ({ trackChatClose: vi.fn() }));

import ChatDetailClient from '../ChatDetailClient';

// 손님 번호: a1b2c3d4 → 5316
const SESSION: ComponentProps<typeof ChatDetailClient>['session'] = {
  id: 'a1b2c3d4-0000-0000-0000-000000000000',
  visitor_locale: 'en',
  visitor_name: 'Emma',
  visitor_email: null,
  visitor_messenger_channel: 'wechat',
  visitor_messenger_handle: 'emma_0328',
  status: 'open',
  created_at: '2026-12-18T07:21:00Z',
  assigned_label: null,
  resolved_at: null,
};

const render = (over: Partial<ComponentProps<typeof ChatDetailClient>> = {}) =>
  renderToStaticMarkup(<ChatDetailClient session={SESSION} initialMessages={[]} {...over} />);

describe('관리자 채팅 상세 머리말', () => {
  it('손님 번호가 보이고, 예전 8자리 코드는 보이지 않는다', () => {
    const html = render();
    expect(html).toContain('손님 번호 5316');
    expect(html).not.toContain('A1B2C3D4');
  });

  it('메신저 저장 이름과 복사 단추', () => {
    const html = render({ nickname: '1218 Emma 5316 울쎄라' });
    expect(html).toContain('메신저 저장 이름: ');
    expect(html).toMatch(/1218 Emma 5316 울쎄라<\/span><button type="button"[^>]*>복사<\/button>/);
    // 이름을 넘기지 않으면 줄이 없다
    expect(render()).not.toContain('메신저 저장 이름');
  });

  it('상담 요지 — AI가 답하며 적은 줄을 시간 순으로, 펼친 채로', () => {
    const html = render({
      aiNotes: [
        { at: '2026-12-18T07:22:00Z', note: '울쎄라 300샷 가격을 물어 이벤트가를 안내' },
        { at: '2026-12-18T07:25:00Z', note: '1월 15일 오후 방문 희망, 위챗 아이디를 남김' },
      ],
    });
    expect(html).toContain('<details class="text-xs text-gray-600 mt-1" open="">');
    expect(html).toContain('상담 요지 2줄');
    expect(html.indexOf('울쎄라 300샷 가격을 물어')).toBeLessThan(html.indexOf('1월 15일 오후 방문 희망'));
    // 요지가 없으면(직원만 답한 대화) 칸이 없다
    expect(render()).not.toContain('상담 요지');
  });
});

/**
 * 스크롤 등장 효과는 서버가 보내는 HTML 에서 내용을 숨기지 않는다(2026-12-31).
 *
 * 예전에는 처음부터 투명(opacity 0)으로 내려보내 브라우저가 스크립트를 다 받을 때까지 첫 화면의 제목과 글이 비어 있었다.
 * 느린 4G 기준 가격 안내의 첫 화면 글이 6.9초에 보였고, 한국어 페이지 12종(가격 안내, 상담 예약, 병원 소개, 이벤트 등)이 같았다.
 * 진짜 framer-motion 으로 그려 본다 — 숨김 스타일은 framer-motion 이 넣기 때문이다.
 */
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import AnimateOnScroll, { StaggerChildren, StaggerItem } from '../AnimateOnScroll';

const ANIMATIONS = [
  'fadeInUp',
  'fadeInLeft',
  'fadeInRight',
  'scaleIn',
  'stagger',
  'fadeInUpSmooth',
  'fadeInUpLarge',
  'fadeInDownSmooth',
  'fadeInScale',
  'fadeInBlur',
  'slideInLeft',
  'slideInRight',
  'flipInX',
  'flipInY',
  'zoomInUp',
  'bounceIn',
  'textReveal',
] as const;

/** 숨김에 쓰이는 인라인 스타일: 투명, 옮김, 흐림, 잘라내기 */
const HIDING_STYLE = /opacity:\s*0(?![.\d])|transform:|filter:|clip-path:/;

describe('스크롤 등장 효과 — 서버 HTML', () => {
  it.each(ANIMATIONS)('%s: 내용을 숨기지 않는다', (animation) => {
    const html = renderToString(
      <AnimateOnScroll animation={animation}>
        <h1>시술 가격 안내</h1>
      </AnimateOnScroll>,
    );
    expect(html).toContain('시술 가격 안내');
    expect(html).not.toMatch(HIDING_STYLE);
  });

  it('늦추기와 길이를 줘도 숨기지 않는다', () => {
    const html = renderToString(
      <AnimateOnScroll delay={0.3} duration={1.2}>
        <p>본문</p>
      </AnimateOnScroll>,
    );
    expect(html).not.toMatch(HIDING_STYLE);
  });

  it('차례로 등장하는 묶음과 그 항목도 숨기지 않는다', () => {
    const html = renderToString(
      <StaggerChildren>
        <StaggerItem>항목 default</StaggerItem>
        <StaggerItem variant="scale">항목 scale</StaggerItem>
        <StaggerItem variant="smooth">항목 smooth</StaggerItem>
      </StaggerChildren>,
    );
    for (const variant of ['default', 'scale', 'smooth']) expect(html).toContain(`항목 ${variant}`);
    expect(html).not.toMatch(HIDING_STYLE);
  });

  it('className 은 그대로 붙는다', () => {
    const html = renderToString(<AnimateOnScroll className="max-w-4xl mx-auto">본문</AnimateOnScroll>);
    expect(html).toContain('class="max-w-4xl mx-auto"');
  });
});

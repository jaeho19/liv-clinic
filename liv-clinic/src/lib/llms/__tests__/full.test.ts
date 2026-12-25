import { describe, expect, it } from 'vitest';
import { GET } from '@/app/llms-full.txt/route';
import { TREATMENT_PAGES, treatmentPath } from '@/lib/treatmentPages';
import { claimIssues } from '@/lib/chat/ai/guards';
import { buildLlmsFull, isPlainFact } from '../full';

const text = buildLlmsFull();

describe('llms-full.txt', () => {
  it('한국어와 영어로 시술 16개를 모두 싣고 원래 페이지를 가리킨다', () => {
    for (const locale of ['ko', 'en']) {
      for (const page of TREATMENT_PAGES) expect(text).toContain(`https://liv-clinic.net/${locale}${treatmentPath(page)}`);
    }
  });

  it('진료시간 · 위치 · 상담 방법 · 진단은 상담에서 한다는 말이 있다', () => {
    for (const fact of ['평일 10:00~19:00', '신사역 4번 출구', 'Mon–Fri 10:00–19:00', 'Sinsa Station', 'https://liv-clinic.net/ko/contact', 'https://liv-clinic.net/en/contact', '전문의 상담이 필요합니다', 'in-person consultation']) {
      expect(text).toContain(fact);
    }
  });

  it('효과 보장 · 최상급 · 할인 문구와 금액이 없다', () => {
    // 「반영구 화장」은 시술 대상의 이름이라 빼고 본다
    const lines = text.replaceAll('반영구', '').split('\n');
    expect(lines.filter((l) => claimIssues(l).length > 0)).toEqual([]);
    expect(lines.filter((l) => /즉각적(?!으로 나타나지 않)|영구|할인|프로모션|이벤트|discount|promotion|(?<!semi-)permanent/i.test(l))).toEqual([]);
    expect(lines.filter((l) => /\d[\d,]*\s*(?:만\s?)?원|KRW|₩/.test(l))).toEqual([]);
  });

  it('광고 문구가 든 문장은 고쳐 쓰지 않고 통째로 뺀다', () => {
    expect(isPlainFact('울쎄라피 프라임은 초음파 시각화 기술을 사용하는 장비입니다.')).toBe(true);
    expect(isPlainFact('즉각적인 리프팅 효과를 제공합니다.')).toBe(false);
    expect(isPlainFact('다양한 패키지 할인이 있습니다.')).toBe(false);
    expect(isPlainFact('영구적인 제모 효과를 제공합니다.')).toBe(false);
    expect(isPlainFact('10회 정도 치료하면 최적의 결과를 기대할 수 있습니다.')).toBe(false);
    // 「안전하게」는 부작용이 없다는 말로 읽힐 수 있다
    expect(isPlainFact('어두운 피부에서도 안전하게 사용 가능합니다.')).toBe(false);
    expect(isPlainFact('It can be safely removed.')).toBe(false);
  });

  it('효과를 낮춰 말하거나 시술 이름일 뿐인 말은 빼지 않는다', () => {
    expect(isPlainFact('온다의 효과는 즉각적으로 나타나지 않습니다.')).toBe(true);
    expect(isPlainFact('ONDA does not produce immediate results.')).toBe(true);
    expect(isPlainFact('반영구 화장을 제거합니다.')).toBe(true);
    expect(isPlainFact('상담 시 털 색상을 확인하고 최적의 방법을 안내해드립니다.')).toBe(true);
  });

  it('글자 파일로 내보내고, 같은 글이 검색 결과에 두 번 잡히지 않게 한다', async () => {
    const res = GET();
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(res.headers.get('x-robots-tag')).toBe('noindex');
    expect(await res.text()).toBe(text);
  });
});

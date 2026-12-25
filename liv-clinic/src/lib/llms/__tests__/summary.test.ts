import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from '@/i18n/routing';
import { CLINIC_FACTS_KO } from '@/lib/clinicFactsKo';
import { TREATMENT_PAGES, treatmentPath } from '@/lib/treatmentPages';
import { KOREAN_SUMMARY, TREATMENT_LINKS, koreanSummaryLines, syncBlock, treatmentLinkLines, type LlmsMessages } from '../summary';

const root = path.join(__dirname, '../../../..');
const messages = Object.fromEntries(
  LOCALES.map((l) => [l, JSON.parse(readFileSync(path.join(root, 'src/messages', `${l}.json`), 'utf8'))]),
) as Record<string, LlmsMessages>;
const LLMS = readFileSync(path.join(root, 'public/llms.txt'), 'utf8');
const urls = (text: string) => [...text.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1]);

describe('llms.txt 의 한국어 요약', () => {
  const text = koreanSummaryLines(messages.ko).join('\n');

  it('진료시간 · 위치 · 상담 신청 방법이 들어 있다', () => {
    for (const fact of ['신사역 4번 출구', '평일 10:00~19:00', '토요일 10:00~16:00', '일요일과 공휴일', '02-797-2773', 'https://liv-clinic.net/ko/contact', '김수영 대표원장']) {
      expect(text).toContain(fact);
    }
  });

  it('「병원 기본 정보」와 같은 말을 쓴다 — 한쪽만 바뀌면 여기서 걸린다', () => {
    const rows = Object.fromEntries(CLINIC_FACTS_KO.sections.flatMap((s) => s.rows ?? []));
    for (const key of ['주소', '가까운 역', '주차', '답변', '변경과 취소', '상담 언어']) expect(text).toContain(rows[key]);
  });
});

describe('llms.txt 의 시술 링크', () => {
  const text = treatmentLinkLines(messages).join('\n');

  it('11개 언어마다 시술 페이지 16개를 모두 싣는다', () => {
    const listed = urls(text);
    for (const locale of LOCALES) {
      for (const page of TREATMENT_PAGES) expect(listed).toContain(`https://liv-clinic.net/${locale}${treatmentPath(page)}`);
    }
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('현지 이름에 영어 이름이 없으면 함께 적는다', () => {
    expect(text).toContain('[超声刀 (Ultherapy Prime)](https://liv-clinic.net/zh/lifting/ulthera)');
    expect(text).toContain('[Ultherapy Prime](https://liv-clinic.net/en/lifting/ulthera)');
    expect(text).toContain('[HILO WAVE](https://liv-clinic.net/en/antiaging/hilowave)');
  });

  it('따로 정리한 구역이 없는 6개 언어는 첫 화면 · 가격 · 상담 링크도 싣는다', () => {
    const listed = urls(text);
    for (const locale of ['vi', 'th', 'ru', 'fr', 'mn', 'ar']) {
      for (const p of ['', '/pricing', '/contact']) expect(listed).toContain(`https://liv-clinic.net/${locale}${p}`);
    }
  });
});

describe('public/llms.txt', () => {
  it('자동 생성 구역이 최신이다 — 다르면 npm run build:guides', () => {
    const synced = syncBlock(syncBlock(LLMS, KOREAN_SUMMARY, koreanSummaryLines(messages.ko)), TREATMENT_LINKS, treatmentLinkLines(messages));
    expect(synced).toBe(LLMS);
    expect(LLMS).toContain('## 한국어 요약');
  });

  it('같은 주소를 두 번 싣지 않는다', () => {
    const listed = urls(LLMS);
    expect(listed.filter((u, i) => listed.indexOf(u) !== i)).toEqual([]);
  });

  it('자세한 판(llms-full.txt)을 가리킨다', () => {
    expect(LLMS).toContain('https://liv-clinic.net/llms-full.txt');
  });
});

describe('syncBlock', () => {
  const file = ['# LIV', '<!-- treatments:start — 자동 -->', '옛 내용', '<!-- treatments:end -->', '끝'].join('\r\n');

  it('표식 사이만 바꾸고 파일의 줄바꿈을 따른다', () => {
    expect(syncBlock(file, 'treatments', ['가', '나'])).toBe(
      ['# LIV', '<!-- treatments:start — 자동 -->', '', '가', '나', '', '<!-- treatments:end -->', '끝'].join('\r\n'),
    );
  });

  it('표식이 없으면 그대로 둔다', () => {
    expect(syncBlock('# LIV\n', 'treatments', ['가'])).toBe('# LIV\n');
  });
});

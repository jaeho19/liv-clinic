import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { checkAdCopy } from '@/lib/consultPrep/adGuard';
import { PREP_LANGS } from '@/lib/consultPrep/types';
import { FACE_ZONE_TREATMENTS } from '@/lib/data/faceZones.generated';
import { FACE_MAP_COPY, FACE_MAP_LOCALES, faceMapCopyFor } from '../copy';
import { HEADING_FONT_CHARS } from '@/lib/headingFontChars';
import { FACE_ZONES } from '../zones';

// 표 검사 스크립트는 첫 줄이 #! 라 여기서 import 할 수 없다. 목록만 읽는다
const script = fs.readFileSync(path.join(process.cwd(), 'scripts/compile-concern-rules.mjs'), 'utf8');
const FACE_ZONE_IDS = [...script.match(/FACE_ZONE_IDS = \[([^\]]+)\]/)![1].matchAll(/'(\w+)'/g)].map(([, id]) => id);

describe('얼굴 지도 글', () => {
  it('부위 이름이 표 검사 스크립트와 같고 모든 부위에 시술이 1~3개 있다', () => {
    expect(FACE_ZONES.map((zone) => zone.id)).toEqual(FACE_ZONE_IDS);
    for (const zones of Object.values(FACE_ZONE_TREATMENTS)) {
      expect(zones.map((entry) => entry.zoneId)).toEqual(FACE_ZONE_IDS);
      for (const { treatments } of zones) expect(treatments.length).toBeGreaterThan(0);
    }
  });
  it('시술 링크의 페이지가 실제로 있다', () => {
    for (const { treatments } of FACE_ZONE_TREATMENTS.ko!) {
      for (const { href } of treatments) {
        const dir = path.join(process.cwd(), 'src/app/[locale]', href);
        const parent = path.dirname(dir);
        const found = fs.existsSync(path.join(dir, 'page.tsx')) || fs.readdirSync(parent).some((name) => name.startsWith('['));
        expect(found, href).toBe(true);
      }
    }
  });
  it('의료광고 금지 표현이 없다', () => {
    for (const copy of Object.values(FACE_MAP_COPY)) {
      const texts = [copy.badge, copy.badgeNote, ...Object.values(copy.studio ?? {}), ...copy.title, copy.lead, copy.credit, ...(copy.steps ?? []), copy.turn, copy.turnHelp, ...Object.values(copy.zones).map((zone) => zone.ask)].filter((text): text is string => Boolean(text));
      for (const text of texts) expect(checkAdCopy(text).hits, text).toEqual([]);
    }
    const reasons = Object.values(FACE_ZONE_TREATMENTS).flatMap((zones) => zones.flatMap((entry) => entry.treatments.map((treatment) => treatment.reason)));
    for (const reason of reasons) expect(checkAdCopy(reason).hits, reason).toEqual([]);
  });
  it('쓰는 언어에는 글이 있고 나머지는 예전 첫 화면을 쓴다', () => {
    for (const locale of FACE_MAP_LOCALES) {
      expect(faceMapCopyFor(locale), locale).not.toBeNull();
      expect(FACE_ZONE_TREATMENTS[locale], locale).toHaveLength(FACE_ZONES.length);
    }
    expect(faceMapCopyFor('없는 언어')).toBeNull();
  });
  it('지금은 한국어만 얼굴 지도를 쓴다', () => {
    // 다른 언어를 더하기 전에 copyTranslations.ts 의 첫 문장과 안내문을 새 한국어 글에 맞춰 다시 옮긴다
    expect([...FACE_MAP_LOCALES]).toEqual(['ko']);
  });
  // 2026-12-31 결정: 이름은 페이스 스튜디오, 설명은 얼굴 변화 시뮬레이션. 원내 프로그램에 없는 AI 분석, 비율 측정은 적지 않는다
  it('한국어 글은 프로그램의 이름과 하는 일을 적고, 없는 기능은 적지 않는다', () => {
    const copy = FACE_MAP_COPY.ko!;
    expect([copy.badge, copy.badgeNote]).toEqual(['페이스 스튜디오', '얼굴 변화 시뮬레이션']);
    expect([copy.studio!.title, copy.studio!.subtitle]).toEqual([copy.badge, copy.badgeNote]);
    expect(JSON.stringify(copy)).not.toMatch(/AI|GNM|Google|비율|수술/);
    expect(copy.studio!.note).toContain('실제 시술 결과와 다를 수 있습니다');
  });
  it('외국어 글에 한글이 남아 있지 않고, 이름이 들어갈 자리가 있다', () => {
    for (const [locale, copy] of Object.entries(FACE_MAP_COPY)) {
      expect(copy.next, locale).toContain('{name}');
      expect(copy.selected, locale).toContain('{name}');
      if (locale === 'ko') continue;
      expect(JSON.stringify([copy, FACE_ZONE_TREATMENTS[locale as 'en']]), locale).not.toMatch(/[가-힣]/);
    }
  });
  it('상담 준비 링크는 그 카드가 있는 언어에만 있다', () => {
    const withLink = Object.entries(FACE_MAP_COPY).filter(([, copy]) => copy.prepLink).map(([locale]) => locale);
    expect(withLink.sort()).toEqual([...PREP_LANGS].sort());
  });
  it('제목 글꼴에 제목의 모든 글자가 들어 있다', () => {
    const copy = FACE_MAP_COPY.ko!;
    const used = [...copy.title, copy.studio!.title, ...Object.values(copy.zones).map((zone) => zone.name)].join('');
    expect([...used].filter((c) => !HEADING_FONT_CHARS.includes(c))).toEqual([]);
  });
});
